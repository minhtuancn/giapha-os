/** @jest-environment node */
import { randomUUID } from "crypto";
import { answerJob, careOf, decideJob, giveJob, markPaid, mayStep, openJob, retireWorker, saveWorker } from "@/lib/care/server";
import { getDb } from "@/lib/db";

const [family, other, user, person, stranger, grave, foreign] = Array.from({ length: 7 }, () => randomUUID());
const db = getDb();
const worker = { name: "Bác Tư", phone: "0912345678", note: "", bankBin: "970436", bankAccount: "0123456789", bankHolder: "" };

beforeAll(async () => {
  for (const [table, rows] of [
    ["auth_users", [{ id: user, email: `${user}@example.com`, password_hash: "x" }]],
    ["profiles", [{ id: user, role: "member", is_active: true }]],
    ["families", [family, other].map((id) => ({ id, name: "Họ", slug: id, status: "active", created_by: user }))],
    ["persons", [[family, person, "Cụ Tổ"], [other, stranger, "Người Khác"]].map(([family_id, id, full_name]) => ({ family_id, id, full_name, gender: "male", is_deceased: true }))],
    ["grave_records", [{ id: grave, family_id: family, person_id: person, cemetery_name: "Nghĩa trang làng" }, { id: foreign, family_id: other, person_id: stranger }]],
  ] as const) {
    const { error } = await db.from(table).insert(rows as never).execute();
    if (error) throw new Error(`${table}: ${error}`);
  }
});
afterAll(async () => {
  await db.from("families").delete().in("id", [family, other]).execute();
  await db.from("profiles").delete().eq("id", user).execute();
  await db.from("auth_users").delete().eq("id", user).execute();
});

const work = (workerId: string, graveId = grave) => ({ graveId, workerId, services: ["clean" as const], note: "", dueOn: "2026-12-31", price: 200000 });

it("goes from the family to the worker and back, once each step", async () => {
  expect(await saveWorker(family, null, worker)).toBe(true);
  const { workers } = await careOf(family, true);
  expect(await giveJob(family, user, work(workers[0].id))).toBe(true);
  const [{ id, token, dueOn }] = (await careOf(family, true)).jobs;
  expect(dueOn).toBe("2026-12-31");

  const view = await openJob(token!);
  expect(view).toMatchObject({ status: "offered", worker: "Bác Tư", grave: { name: "Cụ Tổ", cemetery: "Nghĩa trang làng" } });
  expect(JSON.stringify(view)).not.toMatch(/0912345678|0123456789/);
  expect(await openJob("x".repeat(32))).toBeNull();

  const answers = await Promise.all([1, 2, 3, 4].map(() => answerJob(token!, "accept", "Vâng")));
  expect(answers.filter(Boolean)).toHaveLength(1);
  expect(await markPaid(family, id, true)).toBe(false);
  expect(await answerJob(token!, "report", "Xong rồi", ["/a.jpg"])).toBe(true);
  expect(await decideJob(other, id, "confirm")).toBe(false);
  expect(await markPaid(other, id, true)).toBe(false);

  const confirmed = await Promise.all([1, 2, 3].map(() => decideJob(family, id, "confirm")));
  expect(confirmed.filter(Boolean)).toHaveLength(1);
  const { data: events } = await getDb(family).from("grave_events").select("*").eq("grave_id", grave).execute();
  expect(events).toMatchObject([{ event_type: "cleaning", conducted_by: "Bác Tư" }]);
  expect(await markPaid(family, id, true)).toBe(true);
  expect(await mayStep(token!, "report")).toBeNull();
  const { data: told } = await db.from("notifications").select("type").eq("user_id", user).execute();
  expect((told ?? []).map(({ type }: { type: string }) => type).sort()).toEqual(["care_accepted", "care_reported"]);

  await db.from("care_jobs").update({ updated_at: new Date(Date.now() - 31 * 86_400_000).toISOString() }).eq("id", id).execute();
  expect(await openJob(token!)).toBeNull();
});

it("shows readers no money, no phone and no link, and other families nothing", async () => {
  const seen = await careOf(family, false);
  expect(seen.workers).toEqual([]);
  expect(seen.jobs).toHaveLength(1);
  for (const secret of ["price", "token", "paidOn"]) expect(seen.jobs[0]).not.toHaveProperty(secret);
  expect(await careOf(other, true)).toEqual({ jobs: [], workers: [] });
});

it("keeps graves and workers of families apart", async () => {
  const [{ id }] = (await careOf(family, true)).workers;
  expect(await giveJob(family, user, work(id, foreign))).toBe(false);
  expect(await giveJob(other, user, work(id, foreign))).toBe(false);
  expect(await saveWorker(other, id, { ...worker, bankAccount: "999999" })).toBe(false);
  expect(await retireWorker(other, id)).toBe(false);
  expect(await retireWorker(family, id)).toBe(true);
  expect(await giveJob(family, user, work(id))).toBe(false);
  // Work done before can still be paid.
  expect((await careOf(family, true)).workers.find((one) => one.id === id)).toMatchObject({ retired: true, bankAccount: worker.bankAccount });
});
