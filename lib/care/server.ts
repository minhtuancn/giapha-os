import "server-only";

import { randomBytes } from "node:crypto";
import { getDb } from "@/lib/db";
import { dayInVietnam } from "@/lib/events/day";
import { tell } from "@/lib/notifications/tell";
import { type CareJob, type CareReport, type CareStatus, type FamilyStep, MOST_REPORTS, type NewJob, type Service, SERVICES, stepFrom, type Worker, type WorkerStep } from "./values";

type Scoped = ReturnType<typeof getDb>;
export const CARE_PAGE = "/dashboard/graves/care";
/** A finished link still shows what was done, for this long. */
const SHOWN_AFTER_MS = 30 * 86_400_000;

const toWorker = (row: any): Worker => ({ id: row.id, name: row.name, phone: row.phone, note: row.note, bankBin: row.bank_bin, bankAccount: row.bank_account, bankHolder: row.bank_holder });
const toReport = (row: any): CareReport => ({ id: row.id, note: row.note, photos: Array.isArray(row.photos) ? row.photos : [], at: new Date(row.created_at).toISOString() });
const servicesOf = (value: unknown): Service[] => SERVICES.filter((service) => Array.isArray(value) && value.includes(service));

async function reportsOf(db: Scoped, jobIds: string[]): Promise<Map<string, CareReport[]>> {
  const found = new Map<string, CareReport[]>();
  if (!jobIds.length) return found;
  const { data } = await db.from("care_reports").select("*").in("job_id", jobIds).order("created_at").execute();
  for (const row of data ?? []) found.set(row.job_id, [...(found.get(row.job_id) ?? []), toReport(row)]);
  return found;
}

/** The work a family has given out, the newest first. What it costs, whom to call and the link of the worker only for `deciding`. */
export async function careOf(familyId: string, deciding: boolean, graveId?: string): Promise<{ jobs: CareJob[]; workers: Worker[] }> {
  const db = getDb(familyId);
  let asked = db.from("care_jobs").select("*").order("created_at", { ascending: false }).limit(200);
  if (graveId) asked = asked.eq("grave_id", graveId);
  const [{ data: rows, error }, { data: workers }] = await Promise.all([asked.execute(), db.from("care_workers").select("*").order("name").execute()]);
  if (error) throw new Error("Failed to read care jobs");
  const jobs = (rows ?? []) as any[];
  const graveIds = [...new Set(jobs.map((job) => job.grave_id))];
  const { data: graves } = graveIds.length ? await db.from("grave_records").select("id, person_id").in("id", graveIds).execute() : { data: [] };
  const personIds = (graves ?? []).map((grave: any) => grave.person_id);
  const { data: persons } = personIds.length ? await db.from("persons").select("id, full_name").in("id", personIds).execute() : { data: [] };
  const names = new Map((persons ?? []).map((person: any) => [person.id, person.full_name as string]));
  const graveNames = new Map((graves ?? []).map((grave: any) => [grave.id, names.get(grave.person_id) ?? ""]));
  const workerNames = new Map((workers ?? []).map((worker: any) => [worker.id, worker.name as string]));
  const reports = await reportsOf(db, jobs.map((job) => job.id));
  return {
    workers: deciding ? (workers ?? []).filter((worker: any) => !worker.retired).map(toWorker) : [],
    jobs: jobs.map((job) => ({
      id: job.id,
      graveId: job.grave_id,
      graveName: graveNames.get(job.grave_id) ?? "",
      workerId: job.worker_id,
      workerName: workerNames.get(job.worker_id) ?? "",
      services: servicesOf(job.services),
      note: job.note,
      dueOn: job.due_on,
      status: job.status as CareStatus,
      answer: job.answer,
      reports: reports.get(job.id) ?? [],
      ...(deciding && { price: job.price, paidOn: job.paid_on, token: job.token }),
    })),
  };
}

export async function saveWorker(familyId: string, id: string | null, worker: Omit<Worker, "id">): Promise<boolean> {
  const db = getDb(familyId);
  const row = { name: worker.name, phone: worker.phone, note: worker.note, bank_bin: worker.bankBin, bank_account: worker.bankAccount, bank_holder: worker.bankHolder };
  if (!id) return !(await db.from("care_workers").insert({ ...row, family_id: familyId }).execute()).error;
  const { data, error } = await db.from("care_workers").update(row).eq("id", id).select("id").execute();
  return !error && (data ?? []).length === 1;
}

/** No longer offered for new work; what was done keeps its name. */
export async function retireWorker(familyId: string, id: string): Promise<boolean> {
  const { data, error } = await getDb(familyId).from("care_workers").update({ retired: true }).eq("id", id).select("id").execute();
  return !error && (data ?? []).length === 1;
}

export async function giveJob(familyId: string, userId: string, job: NewJob): Promise<boolean> {
  const db = getDb(familyId);
  const [{ data: grave }, { data: worker }] = await Promise.all([
    db.from("grave_records").select("id").eq("id", job.graveId).maybeSingle(),
    db.from("care_workers").select("id").eq("id", job.workerId).eq("retired", false).maybeSingle(),
  ]);
  if (!grave || !worker) return false;
  const { error } = await db
    .from("care_jobs")
    .insert({ family_id: familyId, grave_id: grave.id, worker_id: worker.id, services: job.services, note: job.note, price: job.price, due_on: job.dueOn, token: randomBytes(24).toString("base64url"), created_by: userId })
    .execute();
  return !error;
}

/** Moves the work on only from where it was read, so two who press at once do it once. */
async function move(db: Scoped, job: { id: string; status: CareStatus }, step: WorkerStep | FamilyStep, more: Record<string, unknown> = {}): Promise<boolean> {
  const status = stepFrom(step, job.status);
  if (!status) return false;
  const { data, error } = await db.from("care_jobs").update({ status, updated_at: new Date().toISOString(), ...more }).eq("id", job.id).eq("status", job.status).select("id").execute();
  return !error && (data ?? []).length === 1;
}

/** The family is content, wants it done again, or calls it off. Finished work is noted at the grave. */
export async function decideJob(familyId: string, id: string, step: FamilyStep): Promise<boolean> {
  const db = getDb(familyId);
  const { data: job } = await db.from("care_jobs").select("*").eq("id", id).maybeSingle();
  if (!job || !(await move(db, job, step))) return false;
  if (step !== "confirm") return true;
  const [{ data: worker }, { data: reports }] = await Promise.all([
    db.from("care_workers").select("name").eq("id", job.worker_id).maybeSingle(),
    db.from("care_reports").select("created_at").eq("job_id", id).order("created_at", { ascending: false }).limit(1).execute(),
  ]);
  const at = reports?.[0]?.created_at ? new Date(reports[0].created_at) : new Date();
  const { error } = await db.from("grave_events").insert({ grave_id: job.grave_id, event_type: "cleaning", event_date: dayInVietnam(at), conducted_by: worker?.name ?? null, notes: job.note.slice(0, 500) || null }).execute();
  if (error) console.error("[care] could not note the care at the grave:", error);
  return true;
}

/** The family paid the worker itself, or takes that note back. */
export async function markPaid(familyId: string, id: string, paid: boolean): Promise<boolean> {
  const { count, error } = await getDb(familyId)
    .from("care_jobs").update({ paid_on: paid ? dayInVietnam(new Date()) : null }).eq("id", id).in("status", ["reported", "done"]).execute();
  return !error && count === 1;
}

/** What the one who holds the link may know: where the grave is and what to do. Nothing of the family but its name. */
export interface WorkerView {
  status: CareStatus;
  family: string;
  worker: string;
  grave: { name: string; years: string; cemetery: string; address: string; row: number | null; column: number | null; lat: number | null; lng: number | null };
  services: Service[];
  note: string;
  price: number;
  dueOn: string | null;
  paidOn: string | null;
  answer: string;
  reports: CareReport[];
}

async function byToken(token: string) {
  if (!/^[\w-]{32}$/.test(token)) return null;
  const { data: job } = await getDb().from("care_jobs").select("*").eq("token", token).maybeSingle();
  if (!job) return null;
  const over = job.status === "done" || job.status === "cancelled" || job.status === "declined";
  return over && Date.now() - new Date(job.updated_at).getTime() > SHOWN_AFTER_MS ? null : (job as any);
}

export async function openJob(token: string): Promise<WorkerView | null> {
  const job = await byToken(token);
  if (!job) return null;
  const db = getDb(job.family_id);
  const [{ data: grave }, { data: worker }, { data: family }, reports] = await Promise.all([
    db.from("grave_records").select("*").eq("id", job.grave_id).maybeSingle(),
    db.from("care_workers").select("name").eq("id", job.worker_id).maybeSingle(),
    getDb().from("families").select("name, deleted_at").eq("id", job.family_id).maybeSingle(),
    reportsOf(db, [job.id]),
  ]);
  if (!grave || !family || family.deleted_at) return null;
  const [{ data: person }, { data: cemetery }] = await Promise.all([
    db.from("persons").select("full_name, birth_year, death_year").eq("id", grave.person_id).maybeSingle(),
    grave.cemetery_id ? db.from("cemeteries").select("name, address, gps_lat, gps_lng").eq("id", grave.cemetery_id).maybeSingle() : { data: null },
  ]);
  const own = grave.gps_lat != null && grave.gps_lng != null;
  return {
    status: job.status,
    family: family.name,
    worker: worker?.name ?? "",
    grave: {
      name: person?.full_name ?? "",
      years: person?.birth_year || person?.death_year ? `${person.birth_year ?? "?"} – ${person.death_year ?? "?"}` : "",
      cemetery: cemetery?.name ?? grave.cemetery_name ?? "",
      address: cemetery?.address || grave.cemetery_address || "",
      row: grave.plot_row,
      column: grave.plot_column,
      lat: own ? grave.gps_lat : (cemetery?.gps_lat ?? null),
      lng: own ? grave.gps_lng : (cemetery?.gps_lng ?? null),
    },
    services: servicesOf(job.services),
    note: job.note,
    price: job.price,
    dueOn: job.due_on,
    paidOn: job.paid_on,
    answer: job.answer,
    reports: reports.get(job.id) ?? [],
  };
}

/** Whether a step can be taken now, asked before any photo is stored. */
export async function mayStep(token: string, step: WorkerStep): Promise<string | null> {
  const job = await byToken(token);
  if (!job || !stepFrom(step, job.status)) return null;
  if (step === "report") {
    const { data } = await getDb(job.family_id).from("care_reports").select("id").eq("job_id", job.id).execute();
    if ((data ?? []).length >= MOST_REPORTS) return null;
  }
  return job.id;
}

export async function answerJob(token: string, step: WorkerStep, note: string, photos: string[] = []): Promise<boolean> {
  const job = await byToken(token);
  if (!job) return false;
  const db = getDb(job.family_id);
  if (!(await move(db, job, step, step === "report" ? {} : { answer: note }))) return false;
  if (step === "report") {
    const { error } = await db.from("care_reports").insert({ job_id: job.id, note, photos }).execute();
    if (error) {
      await db.from("care_jobs").update({ status: job.status }).eq("id", job.id).execute();
      return false;
    }
  }
  if (job.created_by) {
    const view = await openJob(token);
    await tell([job.created_by], { kind: `care_${step === "report" ? "reported" : step === "accept" ? "accepted" : "declined"}` as const, params: { name: view?.worker ?? "", place: view?.grave.name ?? "", note }, link: `${CARE_PAGE}#${job.id}` });
  }
  return true;
}
