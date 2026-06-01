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
