/** @jest-environment node */
import { randomUUID } from "crypto";
import { getDb } from "@/lib/db";
import { bringIn, findElsewhere, passOn, samePeople } from "@/lib/family/kin";

jest.mock("server-only", () => ({}), { virtual: true });

const [user, other] = [randomUUID(), randomUUID()];
const [fathers, husbands, foreign, readOnly] = [randomUUID(), randomUUID(), randomUUID(), randomUUID()];
const [daughter, namesake, hidden, readable] = [randomUUID(), randomUUID(), randomUUID(), randomUUID()];
const auth = { valid: true, userId: user, userRole: "admin", profileRole: "member", familyId: husbands, familyIds: [fathers, husbands, readOnly] };
const must = async (query: PromiseLike<{ error?: unknown }>) => {
  const { error } = await query;
  if (error) throw new Error(JSON.stringify(error));
};
const person = async (id: string) => (await getDb().from("persons").select("*").eq("id", id).single()).data as Record<string, any>;

beforeAll(async () => {
  const db = getDb();
  await must(db.from("profiles").insert([user, other].map((id) => ({ id, is_active: true, full_name: "K", role: "member" }))).execute());
  await must(db.from("families").insert([[fathers, "Họ Cha"], [husbands, "Họ Chồng"], [foreign, "Họ Lạ"], [readOnly, "Họ Chỉ Xem"]].map(([id, name]) => ({ id, name, slug: `kin-${id}`, created_by: other }))).execute());
  await must(db.from("family_members").insert([{ family_id: fathers, user_id: user, role: "editor" }, { family_id: husbands, user_id: user, role: "admin" }, { family_id: readOnly, user_id: user, role: "member" }]).execute());
  await must(
    db.from("persons").insert([
      { id: daughter, family_id: fathers, full_name: "Đoàn Thị Kin", gender: "female", birth_year: 1950, generation: 7, lunar_birth_day: 3, national_id: "012345", note: "Riêng", achievements: ["Huân chương"] },
      { id: namesake, family_id: husbands, full_name: "Đoàn thị Kin", gender: "female", generation: 4 },
      { id: hidden, family_id: foreign, full_name: "Đoàn Thị Kin", gender: "female" },
      { id: readable, family_id: readOnly, full_name: "Đoàn Thị Kin", gender: "female" },
    ]).execute(),
  );
});
afterAll(async () => {
  const db = getDb();
  const ids = [fathers, husbands, foreign, readOnly];
  for (const table of ["audit_log", "persons", "family_members"]) await db.from(table).delete().in("family_id", ids).execute();
  await db.from("families").delete().in("id", ids).execute();
  await db.from("profiles").delete().in("id", [user, other]).execute();
});

it("finds people only in families the caller may edit, and shows who may be the same", async () => {
  const found = await findElsewhere(auth, "doan thi KIN");
  expect(found).toMatchObject([{ id: daughter, family: "Họ Cha", here: null, namesakes: [{ id: namesake }] }]);
  expect(JSON.stringify(found)).not.toMatch(/012345|Riêng/);
  expect(await findElsewhere({ ...auth, userId: other, familyIds: [] }, "Kin")).toEqual([]);
  for (const id of [hidden, readable, randomUUID()]) expect(await bringIn(auth, id, null)).toEqual({ ok: false, error: "gone" });
  expect(await bringIn({ ...auth, userRole: "member" }, daughter, null)).toEqual({ ok: false, error: "forbidden" });
  expect(await bringIn(auth, daughter, hidden)).toEqual({ ok: false, error: "gone" });
});

it("adds the person once, with the facts but without what belongs to the other tree", async () => {
  const added = await bringIn(auth, daughter, null);
  if (!added.ok) throw new Error(added.error);
  const copy = await person(added.person.id);
  expect(copy).toMatchObject({ family_id: husbands, full_name: "Đoàn Thị Kin", birth_year: 1950, lunar_birth_day: 3, achievements: ["Huân chương"], generation: null, national_id: null, note: null });
  expect(await bringIn(auth, daughter, null)).toEqual({ ok: true, person: added.person, added: false });
  expect((await findElsewhere(auth, "Kin"))[0]).toMatchObject({ here: { id: added.person.id }, namesakes: [] });
  expect((await samePeople([fathers, husbands]))(added.person.id)).toEqual([daughter]);
  // Who sees one of the two families learns nothing of the link.
  expect((await samePeople([husbands]))(added.person.id)).toEqual([]);

  // Corrected here, corrected there; the generation is a matter of each tree.
  await getDb().from("persons").update({ birth_year: 1951, generation: 5 }).eq("id", copy.id).execute();
  await passOn(auth, copy, await person(copy.id));
  expect(await person(daughter)).toMatchObject({ birth_year: 1951, generation: 7, note: "Riêng" });
  // Not by someone who may only edit one of them.
  const before = await person(copy.id);
  await getDb().from("persons").update({ birth_year: 1960 }).eq("id", copy.id).execute();
  await passOn({ ...auth, userId: other }, before, await person(copy.id));
  expect(await person(daughter)).toMatchObject({ birth_year: 1951 });
});

it("links with a record that is already there, but never two of them", async () => {
  await getDb().from("family_links").delete().eq("source_person_id", daughter).execute();
  expect(await bringIn(auth, daughter, namesake)).toMatchObject({ ok: true, added: false, person: { id: namesake } });
  expect(await person(namesake)).toMatchObject({ birth_year: null, generation: 4 });
  const sister = randomUUID();
  await must(getDb().from("persons").insert({ id: sister, family_id: fathers, full_name: "Đoàn Thị Kin", gender: "female" }).execute());
  expect(await bringIn(auth, sister, namesake)).toEqual({ ok: false, error: "taken" });
});
