/** @jest-environment node */
import { getDb } from "@/lib/db";
import { feedPage } from "@/lib/feed/page";
import { anythingSince } from "@/lib/feed/activity";
import { familyOverview } from "@/lib/dashboard/overview";
import { onThisDay } from "@/lib/dashboard/onThisDay";
import { dayInVietnam } from "@/lib/events/day";
import { isOccasion, repliesFor } from "@/lib/events/replies";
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
    for (const table of ["posts", "grave_records", "persons", "family_members", "audit_log", "family_events"]) await getDb().from(table).delete().eq("family_id", id).execute();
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

const eventsAtOnce = (count: number) => insert("family_events", Array.from({ length: count }, (_, index) => ({ family_id: FAMILY, title: `Việc ${index}`, event_type: "gathering", event_date: "2026-07-01", created_at: new Date(NOON - 4 * DAY).toISOString() })));

it("loses nothing that was done at the same moment, and opens it in its own family", async () => {
  await eventsAtOnce(5);
  const reader = await getReader(USER);
  const titles: string[] = [];
  let before: string | null = null;
  do {
    const page = await feedPage(reader, { before, limit: 2 });
    for (const item of page.items) if (item.kind === "activity" && item.what === "event") {
      titles.push(item.title!);
      expect(item.href).toMatch(/^\/dashboard\/family-events\/[0-9a-f-]{36}$/);
    }
    before = page.nextBefore;
  } while (before);
  expect(titles.sort()).toEqual([0, 1, 2, 3, 4].map((index) => `Việc ${index}`));
});

it("notices an edit, a grave and a new member, but only in the own family", async () => {
  const reader = await getReader(USER);
  const news = (days: number) => anythingSince(reader, [FAMILY], new Date(NOON + days * DAY).toISOString());
  const { data } = await getDb().from("persons").select("id").eq("family_id", FAMILY).limit(1).execute();
  const personId = (data as Array<{ id: string }>)[0].id;
  const moment = (days: number) => new Date(NOON + days * DAY).toISOString();
  expect(await news(1)).toBe(false);
  await insert("family_members", { family_id: OTHER, user_id: USER, role: "member", created_at: moment(9) });
  expect(await news(1)).toBe(false);
  await insert("audit_log", { action: "update", person_id: personId, family_id: FAMILY, changed_at: moment(2) });
  expect(await news(1)).toBe(true);
  expect(await news(3)).toBe(false);
  await insert("grave_records", { person_id: personId, family_id: FAMILY, created_at: moment(4) });
  expect(await news(3)).toBe(true);
  expect(await news(5)).toBe(false);
  await insert("family_members", { family_id: FAMILY, user_id: "f0000000-0000-4000-8000-000000000002", role: "member", created_at: moment(6) });
  expect(await news(5)).toBe(true);
});

it("keeps pinned posts at the top once, whatever their age", async () => {
  const reader = await getReader(USER);
  await getDb().from("posts").update({ pinned_at: new Date(NOON).toISOString() }).eq("family_id", FAMILY).eq("content", "Bài 6").execute();
  const first = await feedPage(reader, { limit: 40 });
  expect(first.items[0]).toMatchObject({ content: "Bài 6", pinned: true });
  expect(first.items.filter((item) => item.kind === "post" && item.content === "Bài 6")).toHaveLength(1);
  // Someone who searches is not shown what they did not ask for.
  expect((await feedPage(reader, { search: "Bài 3" })).items).toHaveLength(1);
});

it("counts who comes on one date, without those who have left", async () => {
  const reader = await getReader(USER);
  const today = dayInVietnam(new Date());
  const occasion = { subject: "founder", occursOn: today };
  const reply = (user_id: string, guests: number, occurs_on = today) => ({ family_id: FAMILY, user_id, subject: "founder", occurs_on, is_coming: true, guests });
  await insert("event_replies", [reply(USER, 4), reply("f0000000-0000-4000-8000-000000000009", 9), reply(USER, 2, "2020-01-01")]);
  const summary = [...(await repliesFor(reader, FAMILY, [occasion])).values()][0];
  expect(summary).toMatchObject({ coming: 4, mine: { isComing: true, guests: 4 } });
  expect([...(await repliesFor(reader, OTHER, [occasion])).values()][0].people).toEqual([]);
});

it("answers only to days of the own family", async () => {
  const today = dayInVietnam(new Date());
  const idOf = async (family: string) => ((await getDb().from("persons").select("id").eq("family_id", family).limit(1).execute()).data as Array<{ id: string }>)[0].id;
  expect(await isOccasion(FAMILY, { subject: `person:${await idOf(FAMILY)}`, occursOn: today })).toBe(true);
  expect(await isOccasion(FAMILY, { subject: `person:${await idOf(OTHER)}`, occursOn: today })).toBe(false);
  // An event is planned as early as one likes, and answered to on its own date only.
  await insert("family_events", { family_id: FAMILY, title: "Đại hội dòng họ", event_type: "reunion", event_date: "2099-05-01T00:00:00Z" });
  const { data: far } = await getDb().from("family_events").select("id").eq("family_id", FAMILY).eq("title", "Đại hội dòng họ").single();
  const subject = `event:${(far as { id: string }).id}`;
  expect(await isOccasion(FAMILY, { subject, occursOn: "2099-05-01" })).toBe(true);
  expect(await isOccasion(FAMILY, { subject, occursOn: "2099-05-02" })).toBe(false);
  expect(await isOccasion(FAMILY, { subject: "founder", occursOn: "2099-05-01" })).toBe(false);
  expect(await isOccasion(FAMILY, { subject: "founder", occursOn: "2020-01-01" })).toBe(false);
  expect(await isOccasion(FAMILY, { subject: "founder", occursOn: "2026-02-31" })).toBe(false);
  expect(await isOccasion(FAMILY, { subject: "anything", occursOn: today })).toBe(false);
});

it("remembers this day of earlier years", async () => {
  const now = new Date("2026-08-20T18:00:00Z"); // The 21st in Vietnam.
  const person = (full_name: string, day: number, is_deceased: boolean) => ({ full_name, gender: "male", family_id: FAMILY, birth_year: 1920, birth_month: 8, birth_day: day, is_deceased });
  await insert("persons", [person("Cụ sinh hôm nay", 21, true), person("Người còn sống", 21, false), person("Cụ sinh hôm qua", 20, true)]);
  await insert("family_events", { family_id: FAMILY, title: "Họp họ năm ngoái", event_type: "reunion", event_date: "2025-08-21T00:00:00Z" });
  expect((await onThisDay({ id: FAMILY, slug: "x" }, now)).map(({ kind, title, years }) => [kind, title, years])).toEqual([["event", "Họp họ năm ngoái", 1], ["birth", "Cụ sinh hôm nay", 106]]);
  expect(await onThisDay({ id: OTHER, slug: "x" }, now)).toEqual([]);
});

it("counts the days from the date in Vietnam, not from that of the server", async () => {
  // One in the morning of 11 October in Vietnam; still the 10th in UTC.
  jest.useFakeTimers({ now: new Date("2026-10-10T18:00:00Z"), doNotFake: ["nextTick", "setImmediate", "setTimeout", "clearTimeout", "setInterval", "clearInterval", "queueMicrotask"] });
  try {
    const event = (title: string, event_date: string) => ({ family_id: FAMILY, title, event_type: "reunion", event_date });
    await insert("family_events", [event("Hôm qua", "2026-10-10T00:00:00Z"), event("Hôm nay", "2026-10-11T00:00:00Z")]);
    await insert("persons", { full_name: "Sinh nhật hôm nay", gender: "male", family_id: FAMILY, birth_year: 1990, birth_month: 10, birth_day: 11, is_deceased: false });
    const { events } = await familyOverview({ id: FAMILY }, "Giỗ tổ");
    const days = Object.fromEntries(events.map(({ name, daysUntil }) => [name, daysUntil]));
    expect(days).toMatchObject({ "Hôm nay": 0, "Sinh nhật hôm nay": 0 });
    expect(days).not.toHaveProperty("Hôm qua");
  } finally {
    jest.useRealTimers();
  }
});
