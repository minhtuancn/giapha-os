/** @jest-environment node */
import { occasionOf } from "@/lib/graves/occasion";
import { laidNow, laidTogether, OCCASIONS, readRespects, WORDS_EACH } from "@/lib/graves/visit";
import en from "@/messages/en.json";
import vi from "@/messages/vi.json";
import zh from "@/messages/zh.json";

const NOW = Date.parse("2026-12-30T05:00:00Z");
const ago = (hours: number) => new Date(NOW - hours * 3_600_000);

it("takes only what can be brought", () => {
  expect(readRespects({ kind: "flower", offering: "lotus" })).toEqual({ kind: "flower", offering: "lotus", message: "" });
  expect(readRespects({ kind: "flower", offering: "__proto__" })?.offering).toBe("chrysanthemum");
  expect(readRespects({ kind: "money" })).toBeNull();
  expect(readRespects({ kind: "condolence", message: "  " })).toBeNull();
  expect(readRespects({ kind: "condolence", message: "a".repeat(900) })?.message).toHaveLength(500);
});

it("shows the newest flowers while they are fresh, and candles for a day", () => {
  expect(laidNow([{ kind: "flower", offering: "rose", created_at: ago(50) }, { kind: "flower", offering: "lily", created_at: ago(2) }, { kind: "candle", created_at: ago(30) }], NOW)).toEqual({ flower: "lily", fruit: false, tea: false, candle: false });
  expect(laidNow([{ kind: "flower", offering: "rose", created_at: ago(24 * 8) }], NOW)).toBeNull();
  expect(laidNow([{ kind: "incense", created_at: ago(1) }], NOW)).toBeNull();
});

it("puts together what was brought to each of two in one tomb", () => {
  const none = { flower: null, fruit: false, tea: false, candle: false };
  expect(laidTogether([null, { ...none, flower: "rose" }])?.flower).toBe("rose");
  expect(laidTogether([{ ...none, tea: true }, { ...none, flower: "lily", fruit: true }])).toEqual({ flower: "lily", fruit: true, tea: true, candle: false });
  expect(laidTogether([null, undefined])).toBeNull();
});

it.each([
  ["mourning", { anniversaryIn: 1, diedOn: new Date(2026, 5, 1), martyr: false }, new Date(2026, 6, 1)],
  ["anniversary", { anniversaryIn: 2, diedOn: null, martyr: true }, new Date(2026, 6, 1)],
  ["newYear", { anniversaryIn: 90, diedOn: null, martyr: true }, new Date(2026, 1, 17)],
  ["martyr", { anniversaryIn: null, diedOn: null, martyr: true }, new Date(2026, 6, 27)],
  ["thanhMinh", { anniversaryIn: null, diedOn: new Date(1980, 0, 1), martyr: false }, new Date(2026, 3, 5)],
  ["usual", { anniversaryIn: 30, diedOn: null, martyr: false }, new Date(2026, 6, 1)],
])("finds that a visitor comes for: %s", (occasion, facts, today) => {
  expect(occasionOf(facts, today)).toBe(occasion);
});

it("suggests words to the deceased for every occasion, in every language", () => {
  for (const messages of [vi, en, zh]) {
    for (const occasion of OCCASIONS) {
      const words = Object.values(messages.visitWords[occasion]);
      expect(words).toHaveLength(WORDS_EACH);
      for (const sentence of words) expect(sentence).toContain("{who}");
    }
  }
});
