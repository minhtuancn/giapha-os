/** @jest-environment node */
import { randomUUID } from "crypto";
import { getDb } from "@/lib/db";
import { mergePeople } from "@/lib/persons/merge";

const [family, user, other, father, keep, drop, wife, child, twin, linked, elder, elderTwice, spouse] = Array.from({ length: 13 }, () => randomUUID());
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
      [elder, "Lê Văn Cả", "male", {}],
      [elderTwice, "Lê Văn Cả", "male", { death_year: 1990, death_month: 4, is_deceased: true }],
      [spouse, "Phạm Thị Vợ", "female", { is_in_law: true }],
    ].map(([id, full_name, gender, extra]) => ({ id, full_name, gender, family_id: family, ...(extra as object) }))],
    ["relationships", [
      { person_a: father, person_b: keep, type: "biological_child", family_id: family },
      { person_a: father, person_b: drop, type: "biological_child", family_id: family },
      { person_a: drop, person_b: wife, type: "marriage", family_id: family },
      { person_a: drop, person_b: child, type: "biological_child", family_id: family },
      { person_a: keep, person_b: twin, type: "biological_child", family_id: family },
      { person_a: elderTwice, person_b: spouse, type: "divorced", marriage_order: 1, family_id: family },
      { person_a: elderTwice, person_b: spouse, type: "marriage", marriage_order: 2, family_id: family },
    ]],
    ["tuvi_charts", [elder, elderTwice].map((member_id) => ({ member_id, family_id: family, chart_data: {}, chart_hash: member_id }))],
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
  const told = (links as Array<{ type: string; person_a: string; person_b: string }>).filter(({ person_b }) => person_b !== spouse).map(({ type, person_a, person_b }) => `${type} ${person_a} ${person_b}`).sort();
  expect(told).toEqual([`biological_child ${father} ${keep}`, `biological_child ${keep} ${twin}`, `biological_child ${keep} ${child}`, `marriage ${keep} ${wife}`].sort());
  expect((await db.from("grave_records").select("person_id").eq("family_id", family).execute()).data).toEqual([{ person_id: keep }]);
  expect((await db.from("person_details_private").select("person_id, phone_number").eq("person_id", keep).maybeSingle()).data).toMatchObject({ phone_number: "0900000000" });
  expect((await db.from("custom_events").select("person_id").eq("family_id", family).execute()).data).toEqual([{ person_id: keep }]);
  const { data: history } = await getDb(family).from("audit_log").select("action, field_changed, person_name").eq("family_id", family).execute();
  expect(history).toEqual(expect.arrayContaining([expect.objectContaining({ action: "delete", field_changed: "merged_into", person_name: "Nguyễn Thi Hằng" })]));
});

it("keeps a date, a chart and both marriages of the other, and the kept one's own chart", async () => {
  const merged = await mergePeople(auth, family, elder, elderTwice);
  expect(merged).toMatchObject({ person: { id: elder, death_year: 1990, death_month: 4, is_deceased: true } });
  const { data: links } = await db.from("relationships").select("type, person_a, marriage_order").eq("person_b", spouse).execute();
  expect((links as Array<{ type: string; person_a: string; marriage_order: number }>).map(({ type, person_a, marriage_order }) => `${type} ${person_a === elder} ${marriage_order}`).sort()).toEqual(["divorced true 1", "marriage true 2"]);
  expect((await db.from("tuvi_charts").select("member_id, chart_hash").eq("family_id", family).execute()).data).toEqual([expect.objectContaining({ member_id: elder, chart_hash: elder })]);
});

it("refuses what would lose an account or make someone their own ancestor", async () => {
  expect(await mergePeople(auth, family, keep, linked)).toEqual({ error: "LINKED" });
  expect(await mergePeople(auth, family, keep, twin)).toEqual({ error: "LINE" });
  expect(await mergePeople(auth, family, keep, keep)).toEqual({ error: "SAME" });
  expect(await mergePeople(auth, randomUUID(), keep, child)).toEqual({ error: "NOT_FOUND" });
  expect((await db.from("persons").select("id").in("id", [linked, twin]).execute()).data).toHaveLength(2);
});
