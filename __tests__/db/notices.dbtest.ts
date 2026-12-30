/** @jest-environment node */
import { randomUUID } from "crypto";
import { forget, memoriesOf, remember } from "@/lib/assistant/memory";
import { usageOf } from "@/lib/assistant/usage";
import { getDb } from "@/lib/db";
import { solarToLunar } from "@/lib/calendar/lunar";
import { dayInVietnam } from "@/lib/events/day";
import { tellComingDays } from "@/lib/notifications/days";
import { tell } from "@/lib/notifications/tell";

const [family, other, reader, quiet, stranger, person] = Array.from({ length: 6 }, () => randomUUID());
const people = [reader, quiet, stranger];
const db = getDb();
const rowsOf = async (id: string) => ((await db.from("notifications").select("*").eq("user_id", id).execute()).data ?? []) as Array<Record<string, unknown>>;
const news = { kind: "reaction", params: { name: "Bà Tư" }, link: "/dashboard" } as const;

beforeAll(async () => {
  const [year, month, day] = dayInVietnam(Date.now() + 7 * 86_400_000).split("-").map(Number);
  const lunar = solarToLunar({ year, month, day });
  for (const [table, rows] of [
    ["auth_users", people.map((id) => ({ id, email: `${id}@example.com`, password_hash: "x" }))],
    ["profiles", people.map((id) => ({ id, role: "member", is_active: true }))],
    ["families", [family, other].map((id) => ({ id, name: `Họ ${id.slice(0, 4)}`, slug: id, status: "active", created_by: reader }))],
    ["family_members", [[family, reader], [family, quiet], [other, stranger]].map(([family_id, user_id]) => ({ family_id, user_id, role: "member" }))],
    ["persons", [{ id: person, family_id: family, full_name: "Người Sắp Sinh Nhật", gender: "male", birth_day: day, birth_month: month, birth_year: year - 40 }]],
    // Kept by the lunar calendar alone.
    ["custom_events", [{ person_id: person, name: "Rằm của họ", lunar_day: lunar.day, lunar_month: lunar.month, created_by: reader }]],
    ["user_preferences", [{ user_id: quiet, muted_notices: ["posts", "days"] }]],
  ] as const) {
    const { error } = await db.from(table).insert(rows as never).execute();
    if (error) throw new Error(`${table}: ${error}`);
  }
});
afterAll(async () => {
  await db.from("ai_usage_events").delete().eq("family_id", family).execute();
  await db.from("notifications").delete().in("user_id", people).execute();
  await db.from("custom_events").delete().eq("person_id", person).execute();
  await db.from("persons").delete().eq("id", person).execute();
  await db.from("family_members").delete().in("family_id", [family, other]).execute();
  await db.from("families").delete().in("id", [family, other]).execute();
  await db.from("user_preferences").delete().eq("user_id", quiet).execute();
  await db.from("profiles").delete().in("id", people).execute();
  await db.from("auth_users").delete().in("id", people).execute();
});

it("tells everyone but those who do not want that kind, in words and in parts", async () => {
  expect(await tell([reader, reader, quiet], news)).toBe(1);
  expect(await rowsOf(reader)).toMatchObject([{ type: "reaction", params: { name: "Bà Tư" }, link: "/dashboard", is_read: false }]);
  expect((await rowsOf(reader))[0].title).toContain("Bà Tư");
  expect(await rowsOf(quiet)).toEqual([]);
  expect(await tell([quiet], { kind: "group_joined", params: { name: "A", group: "B" }, link: "/" })).toBe(1);
});

it("tells the members of a family about a coming day, once", async () => {
  await tellComingDays();
  await tellComingDays();
  const told = (await rowsOf(reader)).filter(({ type }) => type === "event_day");
  expect(told.map(({ params }) => (params as { what: string }).what).sort()).toEqual(["birthday", "custom_event"]);
  expect(told.filter(({ params }) => (params as { what: string }).what === "birthday")).toMatchObject([{ params: { what: "birthday", name: "Người Sắp Sinh Nhật", days: 7 }, link: `/dashboard/members/${person}` }]);
  expect((await rowsOf(quiet)).filter(({ type }) => type === "event_day")).toEqual([]);
  expect((await rowsOf(stranger)).filter(({ link }) => String(link).includes(person))).toEqual([]);
});

it("remembers for one person in one family", async () => {
  const mine = getDb(family);
  expect(await remember(mine, family, reader, "  Gọi tôi là   Bác Ba ")).toBe("kept");
  expect(await remember(mine, family, reader, "Gọi tôi là Bác Ba")).toBe("known");
  const [memory] = await memoriesOf(mine, reader);
  expect(memory.content).toBe("Gọi tôi là Bác Ba");
  expect(await memoriesOf(mine, quiet)).toEqual([]);
  expect(await memoriesOf(getDb(other), reader)).toEqual([]);
  await forget(mine, quiet, memory.id);
  expect(await memoriesOf(mine, reader)).toHaveLength(1);
  await forget(mine, reader, memory.id);
  expect(await memoriesOf(mine, reader)).toEqual([]);
});

it("counts questions by day, family, user and model", async () => {
  const before = await usageOf();
  await db.from("ai_usage_events").insert([{ user_id: reader, family_id: family, model: `m-${family}`, tokens_used: 5, request_type: "assistant" }, { user_id: reader, family_id: family, model: `m-${family}`, tokens_used: 7, request_type: "assistant_own" }]).execute();
  const after = await usageOf();
  expect(after.days).toHaveLength(30);
  expect(after.days.at(-1)).toEqual({ day: dayInVietnam(Date.now()), questions: before.days.at(-1)!.questions + 2 });
  expect([after.total.questions - before.total.questions, after.total.tokens - before.total.tokens, after.total.own - before.total.own]).toEqual([2, 12, 1]);
  expect(after.models).toContainEqual({ name: `m-${family}`, questions: 2, tokens: 12 });
});
