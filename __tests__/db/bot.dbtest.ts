/** @jest-environment node */
import { randomUUID } from "crypto";
import { type Bot, botAnswer, readCommand } from "@/lib/bot/answer";
import { disconnectBot, saveBot, viewBot } from "@/lib/bot/settings";
import { getDb } from "@/lib/db";
import { answer } from "@/lib/assistant/chat";
import { getBotInfo, setWebhook } from "@/utils/bot/telegram";

jest.mock("@/utils/bot/telegram", () => ({
  getBotInfo: jest.fn(async () => ({ ok: true, username: "ho_thu_bot" })),
  setWebhook: jest.fn(async () => ({ ok: true })),
  deleteWebhook: jest.fn(async () => {}),
}));
jest.mock("@/lib/assistant/chat", () => ({ ...jest.requireActual("@/lib/assistant/chat"), answer: jest.fn(async () => ({ reply: "Dạ, có ạ.", source: "local", proposals: [], left: 1 })) }));

const [mine, other, branch, otherBranch] = [randomUUID(), randomUUID(), randomUUID(), randomUUID()];
const GROUP = "-1001234567890";
const TOKEN = `123456789:${"A".repeat(35)}`;
const input = { token: TOKEN, chatId: GROUP, aiEnabled: true, prompt: "Xưng con." };
let user: string;
const must = async (query: Promise<{ error?: unknown }>) => {
  const { error } = await query;
  if (error) throw new Error(JSON.stringify(error));
};
const bot = async () => (await getDb().from("branch_bots").select("*").eq("branch_id", branch).maybeSingle()).data as unknown as Bot & { bot_token: string };

beforeAll(async () => {
  process.env.JWT_SECRET ??= "x".repeat(64);
  const db = getDb();
  user = ((await db.from("profiles").select("id").order("created_at").limit(1).execute()).data as Array<{ id: string }>)[0].id;
  for (const id of [mine, other]) await must(db.from("families").insert({ id, name: "Họ thử", slug: `bot-${id}`, created_by: user }).execute());
  await must(db.from("branches").insert([{ id: branch, family_id: mine, name: "Chi trưởng" }, { id: otherBranch, family_id: other, name: "Chi khác" }]).execute());
  // A lunar day a week from now, whatever today is.
  const { Solar } = await import("lunar-javascript");
  const soon = new Date(Date.now() + 7 * 86_400_000);
  const lunar = Solar.fromDate(soon).getLunar();
  const died = { is_deceased: true, death_year: 1990, lunar_death_year: 1990, lunar_death_month: Math.abs(lunar.getMonth()), lunar_death_day: Math.min(lunar.getDay(), 29), death_month: 1, death_day: 1 };
  await must(db.from("persons").insert([
    { family_id: mine, full_name: "Phạm Văn Gốc", gender: "male", generation: 1, birth_year: 1920, ...died },
    { family_id: other, full_name: "Phạm Văn Lạ", gender: "male", generation: 1, ...died },
  ]).execute());
  await must(db.from("family_events").insert([
    { family_id: mine, title: "Giỗ tổ họ nhà", event_date: soon.toISOString().slice(0, 10), event_type: "other" },
    { family_id: other, title: "Họp họ khác", event_date: soon.toISOString().slice(0, 10), event_type: "other" },
  ]).execute());
});
afterAll(async () => {
  const db = getDb();
  await db.from("bot_conversations").delete().eq("telegram_chat_id", GROUP).execute();
  await db.from("branch_bots").delete().in("branch_id", [branch, otherBranch]).execute();
  for (const table of ["family_events", "persons", "branches"]) await db.from(table).delete().in("family_id", [mine, other]).execute();
  await db.from("families").delete().in("id", [mine, other]).execute();
});

it("keeps the group and hides the token", async () => {
  expect(await saveBot(getDb(mine), branch, user, { ...input, token: undefined })).toBe("no_token");
  expect(await saveBot(getDb(mine), branch, user, { ...input, chatId: "@nhom" })).toBe("bad_chat");
  expect(await saveBot(getDb(mine), branch, user, input)).toBeNull();
  // The second time only what was typed changes.
  expect(await saveBot(getDb(mine), branch, user, { ...input, token: undefined, prompt: "Xưng cháu." })).toBeNull();
  expect(getBotInfo).toHaveBeenLastCalledWith(TOKEN);
  expect(await viewBot(getDb(mine), branch)).toEqual({ connected: true, username: "ho_thu_bot", hint: "....AAAA", chatId: GROUP, aiEnabled: true, prompt: "Xưng cháu." });
  expect((await bot()).bot_token).toMatch(/^enc:/);
  expect(jest.mocked(setWebhook).mock.calls[0][1]).toContain(`/api/telegram/webhook/${branch}`);
});

it("cannot be set for a branch of another family", async () => {
  expect(await saveBot(getDb(mine), otherBranch, user, input)).toBe("failed");
  expect(await viewBot(getDb(other), otherBranch)).toMatchObject({ connected: false });
});

it("answers from its own family only", async () => {
  const say = async (text: string) => botAnswer(await bot(), GROUP, text);
  expect(await say("/giapha@ho_thu_bot pham van")).toMatch(/Tìm thấy 1 người[\s\S]*Phạm Văn Gốc, đời 1, sinh 1920, mất 1990/);
  expect(await say("/giapha Lạ")).toContain("Không có ai");
  // By the lunar day: the solar date of death is months away or not at all near.
  expect(await say("/lichgio")).toContain("Phạm Văn Gốc");
  expect(await say("/lichgio")).not.toContain("Phạm Văn Lạ");
  expect(await say("/sukien")).toContain("Giỗ tổ họ nhà");
  expect(await say("/sukien")).not.toContain("Họp họ khác");
});

it("tells another group nothing but its number", async () => {
  for (const text of ["/giapha Gốc", "/lichgio", "/sukien", "/hoi Ai là tổ?", "Xin chào"]) expect(await botAnswer(await bot(), "42", text)).toBeNull();
  const id = await botAnswer(await bot(), "42", "/id");
  expect(id).toContain("42");
  expect(id).not.toContain(GROUP);
  expect(await botAnswer(await bot(), "42", "/id", "en")).toMatch(/not allowed to answer here/);
  expect(await botAnswer(await bot(), "42", "/id", "zh-hans")).toMatch(/群组/);
  expect(answer).not.toHaveBeenCalled();
});

it("asks the assistant of the family, who may not change anything", async () => {
  expect(await botAnswer(await bot(), GROUP, "/hoi Ai là tổ?")).toBe("Dạ, có ạ.");
  expect(answer).toHaveBeenLastCalledWith(expect.objectContaining({ familyId: mine, canEdit: false, inGroup: true, message: "Ai là tổ?", extra: "Xưng cháu.", history: [] }));
  await botAnswer(await bot(), GROUP, "Còn ai nữa?");
  expect(jest.mocked(answer).mock.calls.at(-1)![0].history.map(({ content }) => content)).toEqual(["Ai là tổ?", "Dạ, có ạ."]);
  const quiet = { ...(await bot()), ai_enabled: false };
  expect(await botAnswer(quiet, GROUP, "Mai họp nhé")).toBeNull();
  expect(await botAnswer(quiet, GROUP, "/hoi Ai?")).toContain("chưa được bật");
});

it("forgets the token when disconnected", async () => {
  await disconnectBot(getDb(mine), branch);
  expect(await viewBot(getDb(mine), branch)).toMatchObject({ connected: false, hint: null, chatId: GROUP });
});

it("reads commands", () => {
  expect(readCommand("/giapha@Bot  An Bình")).toEqual(["giapha", "An Bình"]);
  expect(readCommand("/id")).toEqual(["id", ""]);
  expect(readCommand("Cụ tổ là ai?")).toEqual(["hoi", "Cụ tổ là ai?"]);
});
