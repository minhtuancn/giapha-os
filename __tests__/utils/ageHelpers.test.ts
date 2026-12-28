import { calcTuoiMu, calcTuoiHienTai, calcSoNamMat, formatAgeCard, formatAgeDetail } from "@/utils/ageHelpers";
import { useTranslations as translatorFor } from "next-intl";

const t = translatorFor("age");

describe("ageHelpers", () => {
  describe("calcTuoiMu", () => {
    it("returns death_year - birth_year + 1", () => {
      expect(calcTuoiMu(1920, 1985)).toBe(66);
    });
    it("returns null if either year is null", () => {
      expect(calcTuoiMu(null, 1985)).toBeNull();
      expect(calcTuoiMu(1920, null)).toBeNull();
    });
  });
  describe("calcTuoiHienTai", () => {
    it("returns currentYear - birth_year + 1", () => {
      const currentYear = new Date().getFullYear();
      expect(calcTuoiHienTai(1980)).toBe(currentYear - 1980 + 1);
    });
    it("returns null if birth_year is null", () => {
      expect(calcTuoiHienTai(null)).toBeNull();
    });
  });
  describe("calcSoNamMat", () => {
    it("returns currentYear - death_year", () => {
      const currentYear = new Date().getFullYear();
      expect(calcSoNamMat(1985)).toBe(currentYear - 1985);
    });
    it("returns null if death_year is null", () => {
      expect(calcSoNamMat(null)).toBeNull();
    });
  });
  describe("formatAgeCard", () => {
    it("formats deceased with tuổi mụ", () => {
      const p = { birth_year: 1920, death_year: 1985, is_deceased: true };
      const r = formatAgeCard(p, t);
      expect(r).toContain("1920");
      expect(r).toContain("1985");
      expect(r).toContain("HT 66");
    });
    it("formats living with current age", () => {
      const p = { birth_year: 1980, death_year: null, is_deceased: false };
      const r = formatAgeCard(p, t);
      expect(r).toContain("1980");
      expect(r).toContain("tuổi");
      expect(r).not.toContain("HT");
    });
    it("does not call anyone 130 years old: the death was not recorded", () => {
      const p = { birth_year: new Date().getFullYear() - 130, death_year: null, is_deceased: false };
      expect(formatAgeCard(p, t)).toContain("chưa ghi năm mất");
      expect(formatAgeDetail(p, t).tuoiHienTai).toBeUndefined();
    });
    it("returns Chưa rõ when no birth year", () => {
      expect(formatAgeCard({ birth_year: null, death_year: null, is_deceased: false }, t)).toBe("Chưa rõ");
    });
  });
});
