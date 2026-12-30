import { nextAncestorDay } from "@/lib/family/ancestorDay";

describe("the day of the founder", () => {
  it("is counted in the lunar calendar", () => {
    // The first day of the lunar year 2026 was 17 February.
    expect(nextAncestorDay(1, 12, new Date(2026, 1, 17))).toEqual({ daysUntil: 11, label: "12/01 ÂL" });
    expect(nextAncestorDay(1, 12, new Date(2026, 1, 28))?.daysUntil).toBe(0);
    expect(nextAncestorDay(1, 12, new Date(2026, 2, 1))?.daysUntil).toBeGreaterThan(300);
  });
});
