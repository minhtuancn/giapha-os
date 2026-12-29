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

test("reads stones as they are really cut: titles, capitals, dates in words", () => {
  expect(extractGraveDetails("PHẦN MỘ\nCỤ ÔNG NGUYỄN VĂN ĐỨC\nSinh năm 1920\nMất ngày 12 tháng 3 năm 1988\nHưởng thọ 68 tuổi")).toEqual({ fullName: "Nguyễn Văn Đức", birthDate: "1920", deathDate: "12/3/1988" });
  expect(extractGraveDetails("TỔ QUỐC GHI CÔNG\nLIỆT SỸ\nTrần Đình Hải\nSinh 1948 - Hy sinh 5.6.1972\nQuê quán: Nam Định")).toEqual({ fullName: "Trần Đình Hải", birthDate: "1948", deathDate: "5-6-1972" });
  expect(extractGraveDetails("Bà PHẠM THỊ LỤA\n1931 – 2004")).toEqual({ fullName: "Phạm Thị Lụa", birthDate: "1931", deathDate: "2004" });
});

test("does not take other words on a stone for a name", () => {
  expect(extractGraveDetails("Hương Hồn\nCon cháu lập mộ\nĐời đời nhớ ơn")).toEqual({ fullName: "Hương Hồn" });
  expect(extractGraveDetails("con cháu nội ngoại\nVĩnh biệt\nQuê Quán Nam Định")).toEqual({});
});
