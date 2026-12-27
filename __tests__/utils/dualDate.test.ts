import { completeDualDate, EMPTY_DUAL_DATE, withLunar, withSolar } from "@/utils/dualDate";

describe("dual dates", () => {
  it("fills the lunar date once the solar one is complete", () => {
    const partial = withSolar(EMPTY_DUAL_DATE, { day: 10, month: 2 });
    expect(partial.lunarDay).toBe("");
    // Tết Giáp Thìn
    expect(withSolar(partial, { year: 2024 })).toMatchObject({ lunarDay: 1, lunarMonth: 1, lunarYear: 2024, lunarIsLeap: false });
  });

  it("fills the solar date from the lunar one, leap months included", () => {
    const leap = { lunarDay: 1, lunarMonth: 2, lunarYear: 2023 };
    expect(withLunar(EMPTY_DUAL_DATE, { ...leap, lunarIsLeap: false })).toMatchObject({ day: 20, month: 2, year: 2023 });
    expect(withLunar(EMPTY_DUAL_DATE, { ...leap, lunarIsLeap: true })).toMatchObject({ day: 22, month: 3, year: 2023 });
  });

  it("completes a stored date from whichever calendar it has", () => {
    expect(completeDualDate({ day: 10, month: 2, year: 2024 })).toMatchObject({ lunarDay: 1, lunarMonth: 1 });
    expect(completeDualDate({ lunarDay: 1, lunarMonth: 1, lunarYear: 2024 })).toMatchObject({ day: 10, month: 2, year: 2024 });
    expect(completeDualDate({ year: 1895, lunarDay: 3, lunarMonth: 8 })).toMatchObject({ year: 1895, day: "", lunarDay: 3, lunarMonth: 8 });
  });
});
