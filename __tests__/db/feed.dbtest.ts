/** @jest-environment node */
import { getDb } from "@/lib/db";
import { feedPage } from "@/lib/feed/page";
import { getReader } from "@/lib/feed/reader";

// Reading the whole feed page by page, against a real database.

const FAMILY = "f0000000-0000-4000-8000-0000000000f1";
const OTHER = "f0000000-0000-4000-8000-0000000000f2";
const USER = "f0000000-0000-4000-8000-000000000001";
const DAY = 86_400_000;
const NOON = Date.parse("2026-06-15T05:00:00Z");

async function insert(table: string, rows: object | object[]) {
  const { error } = await getDb().from(table).insert(rows).execute();
  if (error) throw new Error(`${table}: ${error}`);
}
const clear = async () => {
  for (const id of [FAMILY, OTHER]) {
    for (const table of ["posts", "persons", "family_members"]) await getDb().from(table).delete().eq("family_id", id).execute();
    await getDb().from("families").delete().eq("id", id).execute();
  }
};

beforeAll(async () => {
  await clear();
  for (const [id, name] of [[FAMILY, "Họ Một"], [OTHER, "Họ Hai"]]) await insert("families", { id, name, slug: `feed-${id.slice(-2)}`, created_by: USER });
  await insert("family_members", { family_id: FAMILY, user_id: USER, role: "member", created_at: new Date(NOON - 30 * DAY).toISOString() });
  // More people in one day than are read at once, as after an import, then a few on the days before.
  const added = (count: number, days: number) => Array.from({ length: count }, (_, index) => ({ full_name: `Người ${days}-${index}`, gender: "male", family_id: FAMILY, created_at: new Date(NOON - days * DAY - index).toISOString() }));
  await insert("persons", [...added(950, 1), ...added(3, 2), ...added(2, 5)]);
  await insert("persons", { full_name: "Người họ khác", gender: "male", family_id: OTHER, created_at: new Date(NOON).toISOString() });
  await insert("posts", [0, 3, 6].map((days) => ({ family_id: FAMILY, author_id: USER, content: `Bài ${days}`, created_at: new Date(NOON - days * DAY).toISOString() })));
});
afterAll(clear);

it.each([1, 2, 15])("tells everything once, in order, %i at a time", async (limit) => {
  const reader = await getReader(USER);
  const told: string[] = [];
  let before: string | null = null;
  for (let page = 0; page < 30; page++) {
    const { items, nextBefore } = await feedPage(reader, { before, limit });
    for (const item of items) told.push(item.kind === "post" ? item.content : `${item.what} ${item.count}`);
    before = nextBefore;
    if (!before) break;
  }
  expect(before).toBeNull();
  expect(told).toEqual(["Bài 0", "added 950", "added 3", "Bài 3", "added 2", "Bài 6", "joined 1"]);
});
