import {
  solarToLunar,
  lunarToSolar,
  getAnniversarySolarDate,
  formatLunarDisplay,
} from "@/lib/calendar/lunar";

describe("solarToLunar", () => {
  it("converts 2004-04-25 to lunar 3/7/2004 Giáp Thân", () => {
    const result = solarToLunar({ year: 2004, month: 4, day: 25 });
    expect(result.year).toBe(2004);
    expect(result.month).toBe(3);
    expect(result.day).toBe(7);
    expect(result.isLeapMonth).toBe(false);
    expect(result.ganZhiYear).toBe("Giáp Thân");
  });

  it("converts 2000-01-01 to lunar 11/25/1999 Kỷ Mão", () => {
    const result = solarToLunar({ year: 2000, month: 1, day: 1 });
    expect(result.year).toBe(1999);
    expect(result.month).toBe(11);
    expect(result.day).toBe(25);
    expect(result.isLeapMonth).toBe(false);
    expect(result.ganZhiYear).toBe("Kỷ Mão");
  });

  it("returns ganZhiMonth and ganZhiDay as non-empty strings", () => {
    const result = solarToLunar({ year: 2004, month: 4, day: 25 });
    expect(result.ganZhiMonth.length).toBeGreaterThan(3);
    expect(result.ganZhiDay.length).toBeGreaterThan(3);
  });

  it("detects leap month when input falls on a leap month", () => {
    // Lunar 2004 has a leap 2nd month.
    // Solar 2004-03-22 = Lunar leap 2/1/2004
    const result = solarToLunar({ year: 2004, month: 3, day: 22 });
    expect(result.isLeapMonth).toBe(true);
    expect(result.month).toBe(2);
  });
});

describe("lunarToSolar", () => {
  it("converts lunar 3/15/2004 to solar 2004-05-03", () => {
    const result = lunarToSolar({ year: 2004, month: 3, day: 15, isLeapMonth: false });
    expect(result.year).toBe(2004);
    expect(result.month).toBe(5);
    expect(result.day).toBe(3);
  });

  it("converts lunar 11/25/1999 back to solar 2000-01-01", () => {
    const result = lunarToSolar({ year: 1999, month: 11, day: 25, isLeapMonth: false });
    expect(result.year).toBe(2000);
    expect(result.month).toBe(1);
    expect(result.day).toBe(1);
  });

  it("round-trips for a leap month date", () => {
    const result = lunarToSolar({ year: 2004, month: 2, day: 1, isLeapMonth: true });
    expect(result.year).toBe(2004);
    expect(result.month).toBe(3);
    expect(result.day).toBe(21);
  });
});

describe("getAnniversarySolarDate", () => {
  it("returns a solar date in the target year for lunar 3/15", () => {
    const result = getAnniversarySolarDate(3, 15, 2026);
    expect(result.year).toBe(2026);
    expect(result.month).toBeGreaterThanOrEqual(4);
    expect(result.month).toBeLessThanOrEqual(5);
  });

  it("returns a solar date in the target year for lunar 11/25", () => {
    const result = getAnniversarySolarDate(11, 25, 2026);
    expect(result.year).toBe(2026);
  });

  it("does not throw for edge-case lunar month 12/30", () => {
    expect(() => getAnniversarySolarDate(12, 29, 2026)).not.toThrow();
  });
});

describe("formatLunarDisplay", () => {
  it("formats a LunarDate as a Vietnamese string", () => {
    const lunar = solarToLunar({ year: 2004, month: 4, day: 25 });
    const result = formatLunarDisplay(lunar);
    expect(result).toContain("07/3");
    expect(result).toContain("âm lịch");
    expect(result).toContain("Giáp Thân");
  });

  it("includes 'nhuận' label for leap months", () => {
    const leapLunar = solarToLunar({ year: 2004, month: 3, day: 22 });
    const result = formatLunarDisplay(leapLunar);
    expect(result).toContain("nhuận");
  });
});

describe("regression: leap-month representation (bug 14/05/1993 → tháng -3)", () => {
  it("never returns a negative month from solarToLunar", () => {
    // 1993-05-14 falls on the leap 3rd lunar month — used to surface as -3.
    const result = solarToLunar({ year: 1993, month: 5, day: 14 });
    expect(result.month).toBeGreaterThan(0);
    expect(result.isLeapMonth).toBe(true);
    expect(result.day).toBe(23);
  });

  it("round-trips the leap month date back to the original solar date", () => {
    const lunar = solarToLunar({ year: 1993, month: 5, day: 14 });
    const solar = lunarToSolar({ year: lunar.year, month: lunar.month, day: lunar.day, isLeapMonth: lunar.isLeapMonth });
    expect(solar).toEqual({ year: 1993, month: 5, day: 14 });
  });

  it("handles lunar year boundary (before Tết) — 2024-02-09 = 30 Chạp Quý Mão", () => {
    // 2024 Tết falls on Feb 10; the day before is 30/12 lunar year 2023.
    const result = solarToLunar({ year: 2024, month: 2, day: 9 });
    expect(result.year).toBe(2023);
    expect(result.month).toBe(12);
    expect(result.day).toBe(30);
  });

  it("handles Tết day itself — 2024-02-10 = 1/1 Giáp Thìn", () => {
    const result = solarToLunar({ year: 2024, month: 2, day: 10 });
    expect(result.year).toBe(2024);
    expect(result.month).toBe(1);
    expect(result.day).toBe(1);
    expect(result.ganZhiYear).toBe("Giáp Thìn");
  });

  it("handles the day after Tết — 2024-02-11 = 2/1 Giáp Thìn", () => {
    const result = solarToLunar({ year: 2024, month: 2, day: 11 });
    expect(result.year).toBe(2024);
    expect(result.month).toBe(1);
    expect(result.day).toBe(2);
  });

  it("handles a solar leap year date (2024-02-29)", () => {
    const result = solarToLunar({ year: 2024, month: 2, day: 29 });
    expect(result.year).toBe(2024);
    expect(result.month).toBeGreaterThan(0);
    const back = lunarToSolar({ year: result.year, month: result.month, day: result.day, isLeapMonth: result.isLeapMonth });
    expect(back).toEqual({ year: 2024, month: 2, day: 29 });
  });

  it("formatLunarDisplay shows 'Tháng 3 nhuận' style without negatives", () => {
    const result = solarToLunar({ year: 1993, month: 5, day: 14 });
    const display = formatLunarDisplay(result);
    expect(display).toContain("nhuận");
    expect(display).not.toContain("-3");
    expect(display).not.toContain("-3");
  });
});
