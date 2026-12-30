/** @jest-environment node */
import { randomUUID } from "crypto";
import { getDb } from "@/lib/db";
import { corrections, updateMany } from "@/lib/persons/updateMany";

const [family, other, user, root, child, stranger, branch] = Array.from({ length: 7 }, () => randomUUID());
const db = getDb();
const auth = { valid: true, userId: user, familyId: family, userRole: "editor", familyIds: [family] } as never;

beforeAll(async () => {
  for (const [table, rows] of [
    ["auth_users", [{ id: user, email: `${user}@example.com`, password_hash: "x" }]],
    ["profiles", [{ id: user, role: "member", is_active: true }]],
    ["families", [family, other].map((id) => ({ id, name: "Họ", slug: id, status: "active", created_by: user }))],
    ["persons", [[family, root, "Cụ Tổ"], [family, child, "Con"], [other, stranger, "Người Khác"]].map(([family_id, id, full_name]) => ({ family_id, id, full_name, gender: "male" }))],
    ["relationships", [{ person_a: root, person_b: child, type: "biological_child", family_id: family }]],
    ["branches", [{ id: branch, family_id: family, name: "Chi Một", root_person_id: root }]],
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

const read = async () => (await db.from("persons").select("id, religion, branch_id").in("id", [root, child, stranger]).execute()).data as Array<{ id: string; religion: string | null; branch_id: string | null }>;
const of = async (id: string) => (await read()).find((row) => row.id === id)!;

it("corrects many, notes each, leaves alone what changed meanwhile and other families, and can be put back", async () => {
  const rows = corrections.parse([root, child, stranger].map((id) => ({ id, fields: { religion: "catholic", branch_id: branch }, before: { religion: null, branch_id: null } })));
  await db.from("persons").update({ religion: "buddhist" }).eq("id", child).execute();
  expect(await updateMany(auth, family, rows)).toEqual({ saved: [root], changed: [child, stranger], failed: [] });
  expect(await of(root)).toMatchObject({ religion: "catholic", branch_id: branch });
  expect(await of(child)).toMatchObject({ religion: "buddhist", branch_id: null });
  expect(await of(stranger)).toMatchObject({ religion: null, branch_id: null });
  const { data: history } = await getDb(family).from("audit_log").select("field_changed").eq("person_id", root).execute();
  expect((history as Array<{ field_changed: string }>).map(({ field_changed }) => field_changed).sort()).toEqual(["branch_id", "religion"]);

  expect(await updateMany(auth, family, [{ id: root, fields: { religion: null, branch_id: null }, before: { religion: "catholic", branch_id: branch } }])).toMatchObject({ saved: [root] });
  expect(await of(root)).toMatchObject({ religion: null, branch_id: null });
});

it("lets only one of two editors who save at once through", async () => {
  await db.from("persons").update({ religion: null }).eq("id", root).execute();
  const save = (religion: string) => updateMany(auth, family, [{ id: root, fields: { religion }, before: { religion: null } }]);
  const outcomes = await Promise.all(["catholic", "buddhist", "protestant", "islam"].map(save));
  expect(outcomes.flatMap((outcome) => ("saved" in outcome ? outcome.saved : []))).toEqual([root]);
  expect(outcomes.flatMap((outcome) => ("changed" in outcome ? outcome.changed : []))).toHaveLength(3);
});

it("takes no branch of another family and no private field", async () => {
  const foreign = randomUUID();
  await db.from("branches").insert({ id: foreign, family_id: other, name: "Chi Lạ" }).execute();
  expect(await updateMany(auth, family, [{ id: root, fields: { branch_id: foreign }, before: { branch_id: null } }])).toEqual({ error: "branch" });
  expect(corrections.safeParse([{ id: root, fields: { religion: "catholic" }, before: {} }]).success).toBe(false);
  expect(corrections.safeParse([{ id: root, fields: { national_id: "1" }, before: {} }]).success).toBe(false);
  expect(corrections.safeParse([{ id: root, fields: { family_id: other }, before: {} }]).success).toBe(false);
});
