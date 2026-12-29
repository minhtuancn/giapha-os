/** @jest-environment node */
const saved = new Map<string, Record<string, unknown>>();
jest.mock("@/lib/db", () => ({
  getDb: (family: string) => ({
    from: () => ({
      select: () => ({ maybeSingle: async () => ({ data: saved.get(family) ?? null, error: null }) }),
      upsert: (row: Record<string, unknown>) => ({ execute: async () => (saved.set(family, { ...saved.get(family), ...row }), { error: null }) }),
    }),
  }),
}));
const asked: Array<{ url: string; body: Record<string, string> }> = [];
const answer = async (url: string | URL, init?: RequestInit) => {
  asked.push({ url: String(url), body: JSON.parse(String(init?.body)) });
  return Response.json({ ok: true });
};
jest.mock("@/utils/publicFetch", () => ({ publicFetch: (url: string, init: RequestInit) => answer(url, init) }));
import { saveChannel, sendToFamily, testChannel, viewChannels } from "@/lib/notifications/channels";

const TOKEN = "123456:abcdefghijklmnopqrstuvwxyz";
const HOOK = "https://hooks.example/secret-path";
const realFetch = global.fetch;
beforeEach(() => {
  saved.clear();
  asked.length = 0;
  process.env.JWT_SECRET = "x".repeat(64);
  global.fetch = answer as typeof fetch;
});
afterAll(() => {
  global.fetch = realFetch;
});

it("sends what happens in a family to its own groups only", async () => {
  await saveChannel("a", "telegram", { enabled: true, secret: TOKEN, chatId: "-100" });
  await saveChannel("b", "zalo", { enabled: true, secret: HOOK });

  expect(await sendToFamily("a", ["Giỗ tổ", "<Nhà thờ> họ"])).toEqual([{ platform: "telegram", ok: true }]);
  expect(asked).toEqual([
    { url: `https://api.telegram.org/bot${TOKEN}/sendMessage`, body: { chat_id: "-100", text: "<b>Giỗ tổ</b>\n&lt;Nhà thờ&gt; họ", parse_mode: "HTML" } },
  ]);
  asked.length = 0;
  await sendToFamily("b", ["Họp họ", "Chủ nhật"]);
  expect(asked).toEqual([{ url: HOOK, body: { text: "Họp họ\nChủ nhật" } }]);
  asked.length = 0;
  expect(await sendToFamily("c", ["Không ai nhận"])).toEqual([]);
  expect(asked).toEqual([]);
});

it("does not write twice to a chat, nor to a group that is switched off", async () => {
  await saveChannel("a", "telegram", { enabled: true, secret: TOKEN, chatId: "-100" });
  expect(await sendToFamily("a", ["x"], new Set(["-100"]))).toEqual([]);
  await saveChannel("a", "telegram", { enabled: false, chatId: "-100" });
  expect(await sendToFamily("a", ["x"])).toEqual([]);
  // Trying it out is still possible.
  expect((await testChannel("a", "telegram")).ok).toBe(true);
});

it("stores no readable secret, shows its end, keeps it and removes it", async () => {
  await saveChannel("a", "telegram", { enabled: true, secret: TOKEN, chatId: "-100" });
  expect(JSON.stringify(saved.get("a"))).not.toContain("abcdef");
  expect((await viewChannels("a")).telegram).toEqual({ enabled: true, hint: "....wxyz", chatId: "-100" });
  expect(await saveChannel("a", "telegram", { enabled: true, chatId: "-200" })).toBeNull();
  expect((await viewChannels("a")).telegram).toEqual({ enabled: true, hint: "....wxyz", chatId: "-200" });
  expect(await saveChannel("a", "telegram", { enabled: false, secret: null, chatId: "" })).toBeNull();
  expect((await viewChannels("a")).telegram).toEqual({ enabled: false, hint: null, chatId: "" });
});

it.each([
  ["telegram", { enabled: true, secret: "abc", chatId: "-1" }, "bad_token"],
  ["telegram", { enabled: true, secret: `${TOKEN}/../x`, chatId: "-1" }, "bad_token"],
  ["telegram", { enabled: true, secret: TOKEN, chatId: "nhóm" }, "bad_chat"],
  ["telegram", { enabled: true, secret: TOKEN, chatId: "" }, "incomplete"],
  ["zalo", { enabled: true, secret: "http://hooks.example" }, "bad_address"],
  ["zalo", { enabled: true }, "incomplete"],
] as const)("refuses for %s %j", async (channel, input, problem) => {
  expect(await saveChannel("a", channel, input)).toBe(problem);
  expect(saved.size).toBe(0);
});

it("says that a group cannot be reached without telling its address", async () => {
  await saveChannel("a", "telegram", { enabled: true, secret: TOKEN, chatId: "-100" });
  global.fetch = (async (url: string) => Promise.reject(new TypeError(`fetch failed: ${url}`))) as typeof fetch;
  expect(await sendToFamily("a", ["x"])).toEqual([{ platform: "telegram", ok: false, error: "Connection failed" }]);
});
