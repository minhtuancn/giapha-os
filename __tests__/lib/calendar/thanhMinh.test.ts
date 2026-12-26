import { nextThanhMinh, thanhMinh } from "@/lib/calendar/thanhMinh";

describe("Thanh Minh", () => {
  it.each([
    [2023, 5],
    [2024, 4],
    [2025, 4],
    [2026, 5],
    [2027, 5],
  ])("of %i starts on %i April", (year, day) => {
    expect(thanhMinh(year)).toEqual(new Date(year, 3, day));
  });

  it("is today or later", () => {
    expect(nextThanhMinh(new Date(2026, 3, 5, 20))).toEqual(new Date(2026, 3, 5));
    expect(nextThanhMinh(new Date(2026, 3, 6))).toEqual(new Date(2027, 3, 5));
  });
});
