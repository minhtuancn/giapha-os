jest.mock("server-only", () => ({}));

import { communeOf, detailOf } from "@/lib/places/address";
import { provinces, searchPlaces, wardCount, wardsOf } from "@/lib/places/vietnam";

const first = (text: string) => searchPlaces(text).places[0];

describe("the list of provinces and communes", () => {
  it("holds the 34 provinces and 3,321 communes in force", () => {
    expect(provinces).toHaveLength(34);
    expect(wardCount).toBe(3321);
    expect(provinces.reduce((sum, { id }) => sum + wardsOf(id).length, 0)).toBe(3321);
    expect(wardsOf(37)).toHaveLength(129);
  });

  it("follows the resolutions of 2026", () => {
    const names = provinces.map(({ name }) => name);
    expect(names.filter((name) => name.startsWith("Thành phố"))).toHaveLength(9);
    expect(names).toEqual(expect.arrayContaining(["Thành phố Đồng Nai", "Thành phố Quảng Ninh", "Thành phố Bắc Ninh"]));
    expect(wardsOf(75).find(({ name }) => name.endsWith("Long Thành"))).toMatchObject({ name: "Phường Long Thành", type: "phuong" });
    expect(wardsOf(24).filter(({ type }) => type === "phuong")).toHaveLength(45);
  });
});

describe("searching for a place", () => {
  it("finds a commune with and without accents, in the province named", () => {
    expect(first("Giao Thủy, Ninh Bình").label).toBe("Xã Giao Thủy, Tỉnh Ninh Bình");
    expect(searchPlaces("giao thuy ninh binh").places.map(({ label }) => label)).toContain("Xã Giao Thủy, Tỉnh Ninh Bình");
    expect(first("phường ba đình").label).toBe("Phường Ba Đình, Thành phố Hà Nội");
  });

  it("names the province before places that mention it", () => {
    expect(first("Ninh Bình")).toEqual({ label: "Tỉnh Ninh Bình", before: null, partial: false });
  });

  it("leads from a name used before 2025 to the one in use", () => {
    expect(first("Nam Định")).toEqual({ label: "Tỉnh Ninh Bình", before: "Nam Định", partial: false });
    const { places } = searchPlaces("Cống Vị, Ba Đình, Hà Nội");
    expect(places[0].before).toBe("Phường Cống Vị, Quận Ba Đình, Hà Nội");
    expect(places.map(({ label }) => label)).toContain("Phường Giảng Võ, Thành phố Hà Nội");
    expect(places[0].partial).toBe(true);
  });

  it("finds a commune by the kind it had before it became a phường", () => {
    expect(searchPlaces("xã Long Thành, Đồng Nai").places.map(({ label }) => label)).toContain("Phường Long Thành, Thành phố Đồng Nai");
  });

  it("keeps the hamlet or house number in front", () => {
    expect(searchPlaces("Thôn Đông, xã Giao Thủy, Ninh Bình", 1)).toMatchObject({ keep: "Thôn Đông", places: [{ label: "Xã Giao Thủy, Tỉnh Ninh Bình" }] });
    expect(searchPlaces("Xóm 5 xã Giao Thủy").keep).toBe("Xóm 5");
  });

  it("answers nothing for a letter, for nonsense and for a very long text", () => {
    expect(searchPlaces("a").places).toEqual([]);
    expect(searchPlaces("zzzz qqqq")).toEqual({ keep: "zzzz qqqq", places: [] });
    expect(searchPlaces("x, ".repeat(5000)).places).toEqual([]);
  });
});

describe("an address in one line", () => {
  it("is taken apart at its commune", () => {
    expect(detailOf("Số 5, Thôn Đông, Xã Giao Thủy, Tỉnh Ninh Bình")).toBe("Số 5, Thôn Đông");
    expect(detailOf("Tỉnh Ninh Bình")).toBe("");
    expect(communeOf("Số 5, xã Giao Thủy, huyện Giao Thủy, Nam Định")).toBe("xã Giao Thủy, huyện Giao Thủy, Nam Định");
    expect(communeOf("Bắc Ninh")).toBe("Bắc Ninh");
  });
});
