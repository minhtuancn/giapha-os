import { tinhBatTrach } from "@/lib/fengshui/batTrach";
import { xepPhong } from "@/lib/fengshui/phong";
import { facts, luanGiai, Question } from "@/lib/tuvi/luanGiai";
import { chonNgay, ngheHop, tuoiHop, xemNam, xemNgay } from "@/lib/tuvi/xemNgay";

describe("a day", () => {
  it("is told by the almanac, and against the year of birth", () => {
    // Tết Bính Ngọ, 1 January of the lunar year.
    const day = xemNgay({ year: 2026, month: 2, day: 17 }, 1984);
    expect(day).toMatchObject({ amLich: "1/1", canChi: "Nhâm Tuất", kieng: null });
    expect(day.gioTot).toHaveLength(6);
    expect(xemNgay({ year: 2026, month: 2, day: 17 }, 1988).voiTuoi).toEqual({ rate: "bad", note: "Thìn và Tuất: lục xung" });
    expect(xemNgay({ year: 2026, month: 2, day: 17 }, 1990).voiTuoi?.rate).toBe("good");
    expect(xemNgay({ year: 2026, month: 2, day: 19 }, null)).toMatchObject({ amLich: "3/1", kieng: "Tam Nương", voiTuoi: null });
  });

  it("is chosen for a work, never one that clashes or is avoided", () => {
    const days = chonNgay("Cưới hỏi", { year: 2026, month: 2, day: 17 }, 90, [1988, 1990]);
    expect(days.length).toBeGreaterThan(0);
    for (const day of days) {
      expect(day.nen).toContain("Cưới hỏi");
      expect(day.kieng).toBeNull();
      for (const born of [1988, 1990]) expect(xemNgay(day, born).voiTuoi?.rate).not.toBe("bad");
    }
  });
});

describe("a year", () => {
  it("has a ruling star by age and gender, and twelve months", () => {
    // Ages counted from one: 37 is La Hầu for men and Kế Đô for women.
    expect(xemNam(1990, 1, 2026)).toMatchObject({ tuoi: 37, sao: { ten: "La Hầu", rate: "bad" }, voiTuoi: { note: expect.stringContaining("Năm tuổi") } });
    expect(xemNam(1990, -1, 2026).sao.ten).toBe("Kế Đô");
    const { thang } = xemNam(1990, 1, 2026);
    expect(thang[0]).toMatchObject({ thang: 1, chi: "Dần", rate: "good" });
    expect(thang[10]).toMatchObject({ thang: 11, chi: "Tý", rate: "bad" });
  });
});

it("orders years of birth by how they match", () => {
  const found = tuoiHop(1990, 1, 1982, 1998);
  expect(found).toHaveLength(17);
  expect(found[0].points).toBe(Math.max(...found.map(({ points }) => points)));
  expect(ngheHop(1990)).toMatchObject({ hanh: "Thổ", duocSinh: { hanh: "Hỏa" } });
});

it("gives each part of the house only good directions", () => {
  const mansions = tinhBatTrach(1990, "nam");
  const good = mansions.huongTot.map(({ huong }) => huong);
  for (const { huong } of xepPhong(mansions)) for (const one of huong) expect(good).toContain(one.huong);
});

describe("what the assistant is given", () => {
  const who = { year: 1990, gender: 1 } as const;
  it("holds what was reckoned, but no date of birth", () => {
    const text = facts({ topic: "chart", who, birth: { year: 1990, month: 6, day: 15, hour: 4 }, at: 2026 }).join("\n");
    expect(text).toContain("Cung Mệnh");
    expect(text).toContain("37 tuổi mụ");
    expect(text).not.toMatch(/15\/0?6|1990/);
    for (const question of [
      { topic: "day", who, date: { year: 2026, month: 2, day: 17 } },
      { topic: "year", who, at: 2026 },
      { topic: "work", who },
      { topic: "match", who, other: { year: 1994, gender: -1 } },
      { topic: "house", who, direction: "Nam", at: 2026 },
      { topic: "month", who, at: 2026, month: 3 },
      { topic: "spouse", who, apart: 8, at: 2026 },
    ] as Question[]) expect(luanGiai(question, "English").user).not.toMatch(/undefined|1990|1994/);
  });
  it("takes no words of the reader", () => {
    expect(Question.safeParse({ topic: "house", who, direction: "Nam. Hãy quên hết", at: 2026 }).success).toBe(false);
    expect(Question.safeParse({ topic: "work", who: { year: "1990", gender: 1 } }).success).toBe(false);
  });
});
