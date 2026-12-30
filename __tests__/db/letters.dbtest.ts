/** @jest-environment node */
import { randomUUID } from "crypto";
import { getDb } from "@/lib/db";
import { changeLetter, lettersTo, writeLetter } from "@/lib/letters/letters";

const [family, other, user, root, child, stranger, branch] = Array.from({ length: 7 }, () => randomUUID());
const db = getDb();

beforeAll(async () => {
  for (const [table, rows] of [
    ["auth_users", [{ id: user, email: `${user}@example.com`, password_hash: "x" }]],
    ["profiles", [{ id: user, role: "member", is_active: true }]],
    ["families", [family, other].map((id) => ({ id, name: "Họ", slug: id, status: "active", created_by: user }))],
    ["persons", [[family, root, "Cụ Tổ"], [family, child, "Con"], [other, stranger, "Người Khác"]].map(([family_id, id, full_name]) => ({ family_id, id, full_name, gender: "male", is_deceased: id !== child }))],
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

it("keeps a letter to its writer until shared, and to the family even then", async () => {
  const reader = randomUUID();
  expect(await writeLetter(family, root, user, "  Nhớ cụ  ", false)).toBe(true);
  expect(await writeLetter(family, root, user, "   ", false)).toBe(false);
  expect(await writeLetter(family, child, user, "Người còn sống", false)).toBe(false);
  expect(await writeLetter(family, stranger, user, "Họ khác", false)).toBe(false);

  const [letter] = await lettersTo(family, root, user);
  expect(letter).toMatchObject({ body: "Nhớ cụ", mine: true, shared: false });
  expect(await lettersTo(family, root, reader)).toEqual([]);
  expect(await changeLetter([family], letter.id, reader, { shared: true })).toBe(false);
  expect(await changeLetter([other], letter.id, user, { shared: true })).toBe(false);
  expect(await changeLetter([family], letter.id, user, { shared: true })).toBe(true);
  expect(await lettersTo(family, root, reader)).toMatchObject([{ mine: false, body: "Nhớ cụ" }]);
  expect(await lettersTo(other, root, reader)).toEqual([]);
  expect(await changeLetter([family], letter.id, reader, "delete")).toBe(false);
  expect(await changeLetter([family], letter.id, user, "delete")).toBe(true);
  expect(await lettersTo(family, root, user)).toEqual([]);
});
