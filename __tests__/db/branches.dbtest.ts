/** @jest-environment node */
import { randomUUID } from "crypto";
import { setBranch } from "@/lib/branches/members";
import { readBranches } from "@/lib/branches/server";
import { getDb } from "@/lib/db";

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

it("puts a line into its branch, notes it, and leaves other families alone", async () => {
  const before = await readBranches(getDb(family));
  expect(before.branches).toMatchObject([{ id: branch, members: 0, toAdd: [root, child] }]);
  expect(await setBranch(auth, branch, [...before.branches[0].toAdd, stranger])).toBe(2);
  expect(await setBranch(auth, branch, [root])).toBe(0);
  expect((await readBranches(getDb(family))).branches[0]).toMatchObject({ members: 2, toAdd: [] });
  expect((await db.from("persons").select("branch_id").eq("id", stranger).single()).data).toEqual({ branch_id: null });
  expect((await getDb(family).from("audit_log").select("field_changed").eq("person_id", child).execute()).data).toEqual([{ field_changed: "branch_id" }]);
  expect(await setBranch(auth, null, [child])).toBe(1);
  expect((await readBranches(getDb(family))).branches[0]).toMatchObject({ members: 1, toAdd: [child] });
});
