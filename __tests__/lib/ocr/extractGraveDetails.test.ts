import { extractGraveDetails } from "@/lib/ocr/extractGraveDetails";

test("extracts name, birth/death dates and grave location from Vietnamese marker text", () => {
  expect(extractGraveDetails(`
    HỌ TÊN: Nguyễn Văn An
    Sinh: 12/03/1940
    Mất: 20/11/2020
    Nghĩa trang: Nhân Dân
    Khu A - Mộ số 18
  `)).toEqual({
    fullName: "Nguyễn Văn An",
    birthDate: "12/03/1940",
    deathDate: "20/11/2020",
    cemetery: "Nhân Dân",
    section: "A",
    plot: "18",
  });
});

test("returns only recognized fields for incomplete OCR text", () => {
  expect(extractGraveDetails("Nguyễn Thị Bình\nMất năm 1992")).toEqual({
    fullName: "Nguyễn Thị Bình",
    deathDate: "1992",
  });
});

test("extracts delimiter labels and preserves hyphenated OCR dates", () => {
  expect(extractGraveDetails(`
    sInH : 12-03-1940
    mẤt   : 20-11-2020
    kHu : A
    MỘ SỐ : 18
  `)).toEqual({
    birthDate: "12-03-1940",
    deathDate: "20-11-2020",
    section: "A",
    plot: "18",
  });
});

test.each(["REST IN PEACE", "---"])(
  "rejects invalid fallback name line %s",
  (invalidLine) => {
    expect(extractGraveDetails(`${invalidLine}\nMất: 1992`)).toEqual({
      deathDate: "1992",
    });
  }
);
