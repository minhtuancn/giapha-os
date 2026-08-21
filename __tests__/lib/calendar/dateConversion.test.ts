/**
 * Regression tests for utils/dateConversion.ts (leap-month representation).
 * Bug: 14/05/1993 returned lunar month -3; the fix separates the month value
 * (always positive) from the isLeapMonth flag.
 */
import { solarToLunar, lunarToSolar } from "@/utils/dateConversion";

describe("utils/dateConversion — leap month (bug 14/05/1993)", () => {
  it("returns a positive month with isLeapMonth=true for 1993-05-14", () => {
    const result = solarToLunar(1993, 5, 14)!;
    expect(result.month).toBe(3);
    expect(result.isLeapMonth).toBe(true);
    expect(result.day).toBe(23);
  });

  it("round-trips 1993-05-14 ↔ lunar 23/3 nhuận 1993", () => {
    const lunar = solarToLunar(1993, 5, 14)!;
    const solar = lunarToSolar(lunar.year, lunar.month, lunar.day, lunar.isLeapMonth);
    expect(solar).toEqual({ year: 1993, month: 5, day: 14 });
  });

  it("treats a normal month as non-leap", () => {
    const result = solarToLunar(2024, 4, 25)!;
    expect(result.isLeapMonth).toBe(false);
    expect(result.month).toBeGreaterThan(0);
  });

  it("never surfaces a negative month value", () => {
    for (const [y, m, d] of [
      [1993, 5, 14],
      [2004, 3, 22],
      [2024, 2, 9],
      [2024, 2, 10],
      [2024, 2, 29],
    ] as const) {
      const result = solarToLunar(y, m, d)!;
      expect(result.month).toBeGreaterThan(0);
    }
  });
});
