import {
  normalizeName,
  levenshtein,
  vietnameseMetaphone,
  nameSimilarity,
  calculateSimilarity,
  findDuplicates,
  type PersonLite,
} from "@/utils/fuzzyMatch";

describe("utils/fuzzyMatch", () => {
  describe("normalizeName", () => {
    it("strips diacritics and lowercases", () => {
      expect(normalizeName("Nguyễn Văn A")).toBe("nguyen van a");
      expect(normalizeName("TRẦN THỊ B")).toBe("tran thi b");
    });
    it("removes punctuation and extra spaces", () => {
      expect(normalizeName("  Nguyễn  Văn A  ")).toBe("nguyen van a");
      expect(normalizeName("Nguyễn-Vân_A")).toBe("nguyen van a");
    });
  });

  describe("levenshtein", () => {
    it("returns correct distance", () => {
      expect(levenshtein("abc", "abc")).toBe(0);
      expect(levenshtein("abc", "abd")).toBe(1);
      expect(levenshtein("abc", "abcd")).toBe(1);
      expect(levenshtein("kitten", "sitting")).toBe(3);
      expect(levenshtein("", "abc")).toBe(3);
    });
  });

  describe("vietnameseMetaphone", () => {
    it("maps d/đ, gi/g, nh/n, ng/ng, ph/f, th/t, tr/c", () => {
      expect(vietnameseMetaphone("Đặng")).toBe("dang");
      expect(vietnameseMetaphone("Dang")).toBe("dang");
      expect(vietnameseMetaphone("Giang")).toBe("gang");
      expect(vietnameseMetaphone("Nhan")).toBe("nan");
      expect(vietnameseMetaphone("Phan")).toBe("fan");
      expect(vietnameseMetaphone("Thang")).toBe("tang");
      expect(vietnameseMetaphone("Trang")).toBe("cang");
    });
    it("collapses repeated chars", () => {
      expect(vietnameseMetaphone("nguyennn")).toBe("nguyen");
    });
  });

  describe("nameSimilarity", () => {
    it("identical names = 1.0", () => {
      expect(nameSimilarity("Nguyễn Văn A", "nguyen van a").score).toBe(1);
    });
    it("phonetic match boosts score", () => {
      const exact = nameSimilarity("Dang", "Dang");
      const phonetic = nameSimilarity("Dang", "Đặng");
      expect(phonetic.score).toBeGreaterThanOrEqual(exact.score);
    });
    it("different names lower score", () => {
      expect(nameSimilarity("Nguyễn A", "Trần B").score).toBeLessThan(0.4);
    });
  });

  describe("calculateSimilarity", () => {
    const base: PersonLite = { id: "1", full_name: "Nguyễn Văn A", birth_year: 1980, gender: "male" };

    it("same person = 1.0", () => {
      const res = calculateSimilarity(base, { ...base, id: "2" });
      expect(res.score).toBe(1);
    });

    it("same name, same year, same gender → high", () => {
      const res = calculateSimilarity(base, { ...base, id: "2", full_name: "Nguyễn Văn A" });
      expect(res.score).toBeGreaterThanOrEqual(0.9);
    });

    it("same name, different year → lower", () => {
      const res = calculateSimilarity(base, { ...base, id: "2", birth_year: 2000 });
      expect(res.score).toBeLessThan(0.8);
    });

    it("same name, different gender → lower", () => {
      const res = calculateSimilarity(base, { ...base, id: "2", gender: "female" });
      expect(res.score).toBeLessThan(0.9);
    });

    it("phonetic match with near year", () => {
      const a: PersonLite = { id: "1", full_name: "Đặng Văn A", birth_year: 1980, gender: "male" };
      const b: PersonLite = { id: "2", full_name: "Dang Van A", birth_year: 1981, gender: "male" };
      const res = calculateSimilarity(a, b);
      expect(res.score).toBeGreaterThanOrEqual(0.85);
    });
  });

  describe("findDuplicates", () => {
    const persons: PersonLite[] = [
      { id: "1", full_name: "Nguyễn Văn A", birth_year: 1980, gender: "male" },
      { id: "2", full_name: "Nguyễn Văn A", birth_year: 1980, gender: "male" }, // exact dup
      { id: "3", full_name: "Đặng Văn B", birth_year: 1990, gender: "male" },
      { id: "4", full_name: "Dang Van B", birth_year: 1991, gender: "male" }, // phonetic near (year diff 1)
      { id: "5", full_name: "Trần Thị C", birth_year: 1970, gender: "female" },
    ];

    it("returns pairs above threshold, excluding identical", () => {
      const dups = findDuplicates(persons, 0.85);
      expect(dups.length).toBeGreaterThanOrEqual(1);
      // Should find the phonetic pair 3-4
      const phoneticPair = dups.find((d) => (d.a.id === "3" && d.b.id === "4") || (d.a.id === "4" && d.b.id === "3"));
      expect(phoneticPair).toBeDefined();
    });

    it("does not return score 1.0 pairs", () => {
      const dups = findDuplicates(persons, 0.85);
      const exact = dups.find((d) => d.score === 1.0);
      expect(exact).toBeUndefined();
    });

    it("sorts by score descending", () => {
      const dups = findDuplicates(persons, 0.8);
      for (let i = 1; i < dups.length; i++) {
        expect(dups[i - 1].score).toBeGreaterThanOrEqual(dups[i].score);
      }
    });
  });
});