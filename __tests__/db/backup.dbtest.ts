/** @jest-environment node */
import { listFiles } from "@/lib/backup/client";
import { compareBackup } from "@/lib/backup/compare";
import { readBackup } from "@/lib/backup/export";
import { BackupError, parseBackup, restoreBackup } from "@/lib/backup/restore";
import { getDb } from "@/lib/db";
import { getStorage } from "@/lib/storage";
import { randomUUID } from "crypto";

const FAMILY = "b0000000-0000-4000-8000-0000000000b1";
const OTHER = "b0000000-0000-4000-8000-0000000000b2";
const USER = randomUUID();
const db = getDb(FAMILY);
const [PARENT, CHILD, BRANCH, GRAVE, EVENT] = Array.from({ length: 5 }, () => randomUUID());
const photo = getStorage().getPublicUrl("grave-photos", `grave-photos/${GRAVE}/a.jpg`);

const insert = async (table: string, row: object) => {
  const { error } = await db.from(table).insert(row).execute();
  if (error) throw new Error(`${table}: ${error}`);
};
const rows = async (table: string, scope = FAMILY) => (await getDb(scope).from(table).select("*").execute()).data as any[];
const restore = (payload: unknown) => db.transaction((tx) => restoreBackup(tx, parseBackup(payload), USER));

beforeAll(async () => {
  for (const [id, slug] of [[FAMILY, "backup-a"], [OTHER, "backup-b"]]) {
    await getDb().from("families").delete().eq("id", id).execute();
    await getDb().from("families").insert({ id, name: slug, slug, created_by: USER, status: "active" }).execute();
  }
  await insert("persons", { id: PARENT, full_name: "Ông Tổ", gender: "male", is_deceased: true, lunar_death_year: 1950, work_history: [{ company: "X" }], achievements: ["A"] });
  await insert("branches", { id: BRANCH, name: "Chi Trưởng", root_person_id: PARENT });
  await insert("persons", { id: CHILD, full_name: "Con Cả", gender: "female", branch_id: BRANCH });
  await insert("person_details_private", { person_id: CHILD, phone_number: "0900123456" });
  await insert("relationships", { person_a: PARENT, person_b: CHILD, type: "biological_child" });
  await insert("grave_records", { id: GRAVE, person_id: PARENT, grave_status: "has_grave", gps_lat: 20.25, is_prepared: false, grave_size: "2x3" });
  await insert("grave_photos", { grave_id: GRAVE, storage_path: photo });
  await insert("grave_events", { grave_id: GRAVE, event_type: "cleaning", event_date: "2026-04-05" });
  const [helper, job] = [randomUUID(), randomUUID()];
  await insert("care_workers", { id: helper, name: "Bác Tư", phone: "0912345678", bank_account: "0123456789" });
  await insert("care_jobs", { id: job, grave_id: GRAVE, worker_id: helper, services: ["clean"], due_on: "2026-12-31", paid_on: "2026-12-30", status: "done", token: randomUUID() });
  await insert("care_reports", { job_id: job, note: "Xong", photos: [photo] });
  await insert("family_events", { id: EVENT, title: "Giỗ tổ", event_type: "gio_ho", event_date: "2026-04-10", branch_id: BRANCH });
  await insert("family_event_attendees", { event_id: EVENT, person_id: CHILD });
  await insert("custom_events", { name: "Mừng thọ", person_id: PARENT });
  await insert("stories", { person_id: PARENT, content: "Chuyện xưa" });
});

const TABLES = [
  "persons", "branches", "relationships", "person_details_private", "grave_records", "grave_photos", "grave_events",
  "family_events", "family_event_attendees", "custom_events", "stories", "care_workers", "care_jobs", "care_reports",
];
const strip = (list: any[]) =>
  list.map(({ id: _i, created_at: _c, updated_at: _u, ...row }) => JSON.stringify(row)).sort();
const snapshot = async () => Object.fromEntries(await Promise.all(TABLES.map(async (table) => [table, strip(await rows(table))])));

it("brings back everything after the family was emptied", async () => {
  const before = await snapshot();
  const backup = JSON.parse(JSON.stringify(await readBackup(db, { privateDetails: true })));
  expect(backup.grave_photos[0].storage_path).toBe(`storage://grave-photos/grave-photos/${GRAVE}/a.jpg`);
  expect(listFiles(backup)).toContain(backup.care_reports[0].photos[0]);
  for (const table of ["family_events", "branches", "persons", "care_workers"]) {
    for (const { id } of await rows(table)) await db.from(table).delete().eq("id", id).execute();
  }
  await restore(backup);
  expect(await snapshot()).toEqual(before);
  // Again, over the existing rows.
  await restore(backup);
  expect(await snapshot()).toEqual(before);
});

it("reads CSV, where every cell is text", async () => {
  const backup = await readBackup(db, { privateDetails: true });
  const text = (value: unknown) => (value === null ? "" : typeof value === "object" ? JSON.stringify(value) : String(value));
  const csv = Object.fromEntries(
    Object.entries(backup).filter(([, list]) => Array.isArray(list))
      .map(([key, list]) => [key, (list as object[]).map((row) => Object.fromEntries(Object.entries(row).map(([c, v]) => [c, text(v)])))]),
  );
  const before = await snapshot();
  await restore(csv);
  expect(await snapshot()).toEqual(before);
});

it("leaves alone what an older file does not have", async () => {
  const { persons, relationships } = await readBackup(db, { privateDetails: false });
  await restore({ persons, relationships });
  expect(await rows("grave_photos")).toHaveLength(1);
  expect(await rows("family_events")).toHaveLength(1);
  expect((await rows("persons")).find(({ id }) => id === CHILD).branch_id).toBe(BRANCH);
});

it("exports one branch of the tree without the rest", async () => {
  const backup = await readBackup(db, { rootId: CHILD, privateDetails: false });
  expect(backup.persons.map(({ id }) => id)).toEqual([CHILD]);
  expect(backup.graves).toEqual([]);
  expect(backup.persons[0].phone_number).toBeUndefined();
  // Phones and bank accounts are for the backup of an administrator only.
  expect(backup.care_workers).toBeUndefined();
});

it("cannot take over a row of another family, and changes nothing when it fails", async () => {
  const stranger = randomUUID();
  await getDb(OTHER).from("persons").insert({ id: stranger, full_name: "Người Khác", gender: "male" }).execute();
  const backup = await readBackup(db, { privateDetails: true });
  const before = await snapshot();
  await expect(restore({ ...backup, persons: [...backup.persons, { id: stranger, full_name: "Bị Chiếm", gender: "male" }] })).rejects.toThrow();
  expect((await rows("persons", OTHER))[0].full_name).toBe("Người Khác");
  expect(await snapshot()).toEqual(before);
});

it.each([
  ["structure", {}],
  ["empty", { persons: [], relationships: [] }],
  ["personId", { persons: [{ id: "x", full_name: "A", gender: "male" }], relationships: [] }],
  ["personDeathBeforeBirth", { persons: [{ id: PARENT, full_name: "A", gender: "male", birth_year: 1900, death_year: 1800 }], relationships: [] }],
  ["relationshipPeople", { persons: [{ id: PARENT, full_name: "A", gender: "male" }], relationships: [{ type: "marriage", person_a: PARENT, person_b: CHILD }] }],
])("refuses a file with a wrong %s", (key, payload) => {
  try {
    parseBackup(payload);
    throw new Error("accepted");
  } catch (error) {
    expect((error as BackupError).key).toBe(key);
  }
});

it("says what a file would change before it changes anything", async () => {
  const file = JSON.parse(JSON.stringify(await readBackup(db, { privateDetails: true })));
  expect(await compareBackup(db, parseBackup(file))).toMatchObject({ added: [], removed: [], changed: [] });
  // What is private about someone is written back too, and a picture has one address in the file and another here.
  await db.from("persons").update({ avatar_url: getStorage().getPublicUrl("avatars", "avatars/a.jpg") }).eq("id", file.persons[0].id).execute();
  const own = JSON.parse(JSON.stringify(await readBackup(db, { privateDetails: true })));
  expect(own.persons.find(({ avatar_url }: { avatar_url: string | null }) => avatar_url)?.avatar_url).toMatch(/^storage:/);
  expect((await compareBackup(db, parseBackup(own))).changed).toEqual([]);
  const phone = own.persons.find(({ phone_number }: { phone_number: string | null }) => phone_number);
  phone.phone_number = "0911222333";
  expect((await compareBackup(db, parseBackup(own))).changed).toEqual([phone.full_name]);
  await db.from("persons").update({ avatar_url: null }).eq("id", file.persons[0].id).execute();

  const before = await rows("persons");
  const [first, ...others] = file.persons;
  const gone = others.at(-1);
  file.persons = [{ ...first, full_name: "Tên Mới" }, ...others.slice(0, -1), { id: randomUUID(), full_name: "Người Thêm", gender: "male" }];
  file.relationships = [];
  delete file.stories;
  delete file.graves;
  const { lists, ...people } = await compareBackup(db, parseBackup(file));
  expect(people).toEqual({ added: ["Người Thêm"], removed: [gone.full_name], changed: ["Tên Mới"] });
  expect(lists.find(({ key }) => key === "persons")).toEqual({ key: "persons", now: before.length, file: before.length });
  expect(lists.find(({ key }) => key === "graves")).toMatchObject({ file: null });
  expect(await rows("persons")).toEqual(before);
});
