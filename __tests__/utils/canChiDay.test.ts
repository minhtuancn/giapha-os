import { getCanChiDay, getHoangDaoDay } from "@/utils/canChi";

describe("day can chi", () => {
  it.each([
    [2026, 12, 26, "Giáp Tuất"],
    [2026, 12, 27, "Ất Hợi"],
    [2000, 1, 1, "Mậu Ngọ"],
    [1900, 1, 1, "Giáp Tuất"],
  ])("%i-%i-%i is %s", (y, m, d, expected) => {
    expect(getCanChiDay(new Date(y, m - 1, d))).toBe(expected);
    expect(getCanChiDay(new Date(y, m - 1, d, 23, 0))).toBe(expected);
  });

  it("follows the lunar month for hoàng đạo", () => {
    // Month 11 (Tý): Tý, Sửu, Mão, Ngọ, Thân, Dậu are lucky.
    expect(getHoangDaoDay(new Date(2000, 0, 1))).toBe(true);
    expect(getHoangDaoDay(new Date(2026, 11, 26))).toBe(false);
  });
});
