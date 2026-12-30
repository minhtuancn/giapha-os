import { bankName, isAccount } from "@/lib/pay/vietqr";

/** What a family can ask of somebody who looks after graves. */
export const SERVICES = ["clean", "weed", "incense", "flowers", "offerings", "paint", "repair", "photos"] as const;
export type Service = (typeof SERVICES)[number];

/** offered: the link was made; reported: photos came, the family has to look; done: the family is content. */
export type CareStatus = "offered" | "accepted" | "declined" | "reported" | "done" | "cancelled";
export const STILL_OPEN: CareStatus[] = ["offered", "accepted", "reported"];

export interface Worker {
  id: string;
  name: string;
  phone: string;
  note: string;
  bankBin: string;
  bankAccount: string;
  bankHolder: string;
  /** No longer asked, but still to be paid or called about earlier work. */
  retired?: boolean;
}
export interface CareReport {
  id: string;
  note: string;
  photos: string[];
  at: string;
}
export interface CareJob {
  id: string;
  graveId: string;
  graveName: string;
  workerId: string;
  workerName: string;
  services: Service[];
  note: string;
  dueOn: string | null;
  status: CareStatus;
  answer: string;
  reports: CareReport[];
  /** Left out for those who may not decide. */
  price?: number;
  paidOn?: string | null;
  token?: string;
}

export const MOST_PRICE = 100_000_000;
export const MOST_PHOTOS = 6;
export const MOST_REPORTS = 10;

const text = (value: unknown, longest: number) => (typeof value === "string" ? value.trim().slice(0, longest) : "");
export const isDay = (value: unknown): value is string => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && new Date(`${value}T00:00:00Z`).toISOString().startsWith(value);

/** A worker as entered, or what is wrong. A bank account is taken whole or not at all. */
export function readWorker(input: Partial<Record<keyof Worker, unknown>>): Omit<Worker, "id"> | "name" | "bank" {
  const worker = {
    name: text(input.name, 80),
    phone: text(input.phone, 20).replace(/[^\d+]/g, ""),
    note: text(input.note, 300),
    bankBin: text(input.bankBin, 6),
    bankAccount: text(input.bankAccount, 30).replace(/[\s.-]/g, ""),
    bankHolder: text(input.bankHolder, 80),
  };
  if (!worker.name) return "name";
  if (!worker.bankBin && !worker.bankAccount) return { ...worker, bankHolder: "" };
  return bankName(worker.bankBin) && isAccount(worker.bankAccount) ? worker : "bank";
}

export interface NewJob {
  graveId: string;
  workerId: string;
  services: Service[];
  note: string;
  dueOn: string | null;
  price: number;
}
/** Work as asked for, or null when it says nothing to do. */
export function readJob(input: Partial<Record<keyof NewJob, unknown>>): NewJob | null {
  const services = SERVICES.filter((service) => Array.isArray(input.services) && input.services.includes(service));
  const price = Math.round(Number(input.price) || 0);
  const note = text(input.note, 1000);
  if (!services.length && !note) return null;
  if (price < 0 || price > MOST_PRICE) return null;
  return { graveId: String(input.graveId ?? ""), workerId: String(input.workerId ?? ""), services, note, dueOn: isDay(input.dueOn) ? input.dueOn : null, price };
}

/** What each side may do, and where the work stands afterwards. */
const WORKER_STEPS = { accept: [["offered"], "accepted"], decline: [["offered", "accepted"], "declined"], report: [["offered", "accepted", "reported"], "reported"] } as const;
const FAMILY_STEPS = { confirm: [["offered", "accepted", "reported"], "done"], redo: [["reported"], "accepted"], cancel: [["offered", "accepted"], "cancelled"] } as const;
export type WorkerStep = keyof typeof WORKER_STEPS;
export type FamilyStep = keyof typeof FAMILY_STEPS;
export const isWorkerStep = (value: unknown): value is WorkerStep => typeof value === "string" && Object.hasOwn(WORKER_STEPS, value);
export const isFamilyStep = (value: unknown): value is FamilyStep => typeof value === "string" && Object.hasOwn(FAMILY_STEPS, value);

export function stepFrom(step: WorkerStep | FamilyStep, status: CareStatus): CareStatus | null {
  const [from, to] = { ...WORKER_STEPS, ...FAMILY_STEPS }[step];
  return (from as readonly CareStatus[]).includes(status) ? to : null;
}
