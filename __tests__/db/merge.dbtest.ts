/** @jest-environment node */
import { randomUUID } from "crypto";
import { getDb } from "@/lib/db";
import { mergePeople } from "@/lib/persons/merge";

const [family, user, other, father, keep, drop, wife, child, twin, linked] = Array.from({ length: 10 }, () => randomUUID());
const db = getDb();
const auth = { valid: true, userId: user, familyId: family, userRole: "editor", familyIds: [family] } as never;

beforeAll(async () => {
  for (const [table, rows] of [
    ["auth_users", [user, other].map((id) => ({ id, email: `${id}@example.com`, password_hash: "x" }))],
    ["families", [{ id: family, name: "Họ Gộp", slug: family, status: "active", created_by: user }]],
    ["profiles", [{ id: user, role: "member", is_active: true }]],
    ["persons", [
      [father, "Nguyễn Văn Cha", "male", {}],
      [keep, "Nguyễn Thị Hằng", "female", { generation: 2, birth_year: 1960 }],
      [drop, "Nguyễn Thi Hằng", "female", { address: "Thôn 7, xã Hồng Phong", birth_year: 1961, other_names: "Bà Hai" }],
      [wife, "Trần Văn Rể", "male", { is_in_law: true }],
      [child, "Trần Thị Con", "female", {}],
      [twin, "Nguyễn Thị Hằng", "female", {}],
      [linked, "Nguyễn Thị Hằng", "female", {}],
    ].map(([id, full_name, gender, extra]) => ({ id, full_name, gender, family_id: family, ...(extra as object) }))],
    ["relationships", [
      { person_a: father, person_b: keep, type: "biological_child", family_id: family },
      { person_a: father, person_b: drop, type: "biological_child", family_id: family },
      { person_a: drop, person_b: wife, type: "marriage", family_id: family },
      { person_a: drop, person_b: child, type: "biological_child", family_id: family },
      { person_a: keep, person_b: twin, type: "biological_child", family_id: family },
    ]],
    ["grave_records", [{ person_id: drop, family_id: family, cemetery_name: "Nghĩa trang thôn 7" }]],
    ["person_details_private", [{ person_id: drop, phone_number: "0900000000" }]],
    ["custom_events", [{ person_id: drop, family_id: family, name: "Ngày nhớ", event_date: new Date("2020-01-01") }]],
  ] as const) {
    const { error } = await db.from(table).insert(rows as never).execute();
    if (error) throw new Error(`${table}: ${error}`);
  }
  await db.from("profiles").insert({ id: other, role: "member", is_active: true, linked_person_id: linked } as never).execute();
});
afterAll(async () => {
  await db.from("profiles").delete().in("id", [user, other]).execute();
  await db.from("families").delete().eq("id", family).execute();
  await db.from("auth_users").delete().in("id", [user, other]).execute();
});

it("makes two records one: what was missing, links, grave, details and days move, and the other goes", async () => {
  const merged = await mergePeople(auth, family, keep, drop);
  expect(merged).toMatchObject({ person: { id: keep, address: "Thôn 7, xã Hồng Phong", birth_year: 1960, generation: 2, other_names: "Bà Hai, Nguyễn Thi Hằng" } });
  expect((await db.from("persons").select("id").eq("id", drop).execute()).data).toEqual([]);
  const { data: links } = await db.from("relationships").select("type, person_a, person_b").eq("family_id", family).execute();
  const told = (links as Array<{ type: string; person_a: string; person_b: string }>).map(({ type, person_a, person_b }) => `${type} ${person_a} ${person_b}`).sort();
  expect(told).toEqual([`biological_child ${father} ${keep}`, `biological_child ${keep} ${twin}`, `biological_child ${keep} ${child}`, `marriage ${keep} ${wife}`].sort());
  expect((await db.from("grave_records").select("person_id").eq("family_id", family).execute()).data).toEqual([{ person_id: keep }]);
  expect((await db.from("person_details_private").select("person_id, phone_number").eq("person_id", keep).maybeSingle()).data).toMatchObject({ phone_number: "0900000000" });
  expect((await db.from("custom_events").select("person_id").eq("family_id", family).execute()).data).toEqual([{ person_id: keep }]);
  const { data: history } = await getDb(family).from("audit_log").select("action, field_changed, person_name").eq("family_id", family).execute();
  expect(history).toEqual(expect.arrayContaining([expect.objectContaining({ action: "delete", field_changed: "merged_into", person_name: "Nguyễn Thi Hằng" })]));
});

it("refuses what would lose an account or make someone their own ancestor", async () => {
  expect(await mergePeople(auth, family, keep, linked)).toEqual({ error: "LINKED" });
  expect(await mergePeople(auth, family, keep, twin)).toEqual({ error: "LINE" });
  expect(await mergePeople(auth, family, keep, keep)).toEqual({ error: "SAME" });
  expect(await mergePeople(auth, randomUUID(), keep, child)).toEqual({ error: "NOT_FOUND" });
  expect((await db.from("persons").select("id").in("id", [linked, twin]).execute()).data).toHaveLength(2);
});
