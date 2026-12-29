jest.mock("server-only", () => ({}));

import { CEMETERY_KINDS } from "@/lib/graves/overview";
import data from "@/data/places/cemeteries.json";
import { searchCemeteries } from "@/lib/places/cemeteries";
import { communeName } from "@/lib/places/vietnam";

describe("the list of cemeteries", () => {
  it("holds only places in Vietnam, of a known kind and in a commune in force", () => {
    expect(data.cemeteries.length).toBeGreaterThan(800);
    for (const [name, kind, lat, lng, commune] of data.cemeteries as [string, string, number, number, number, number][]) {
      expect(name.length).toBeGreaterThan(4);
      expect(CEMETERY_KINDS).toContain(kind);
      expect(lat).toBeGreaterThan(8);
      expect(lat).toBeLessThan(23.5);
      expect(lng).toBeGreaterThan(102);
      expect(lng).toBeLessThan(117.5);
      expect(communeName(commune)).toBeTruthy();
    }
  });

  it("finds a cemetery by its name, with or without accents", () => {
    for (const q of ["Nghĩa trang liệt sĩ Trường Sơn", "nghia trang liet si truong son"]) {
      const [first] = searchCemeteries({ q }).cemeteries;
      expect(first.name).toMatch(/Trường Sơn/);
      expect(first.address).toMatch(/Quảng Trị$/);
    }
  });

  it("lists the nearest ones to a hometown, by its former name too", () => {
    const { near, cemeteries } = searchCemeteries({ q: "xã Nghĩa Hồng, Nghĩa Hưng, Nam Định" });
    expect(near).toBe("Xã Hồng Phong, Tỉnh Ninh Bình");
    expect(cemeteries[0]).toMatchObject({ kind: "martyrs", approximate: true, address: near });
    const km = cemeteries.map((place) => place.km!);
    expect(km).toEqual(km.toSorted((a, b) => a - b));
  });

  it("lists the nearest ones to coordinates, of one kind", () => {
    const { cemeteries } = searchCemeteries({ at: { lat: 21.0285, lng: 105.8542 }, kind: "martyrs", limit: 5 });
    expect(cemeteries).toHaveLength(5);
    expect(cemeteries.every(({ kind }) => kind === "martyrs")).toBe(true);
    expect(cemeteries[0].km!).toBeLessThan(15);
  });

  it.each(["Nghĩa trang Nghĩa Phong", "nghia trang quan lac", "Nghĩa trang Thành An", "thánh địa mồ côi hồng phong", "Nghĩa trang Giáp Nghĩa"])("knows where %s lies", (q) => {
    const [first] = searchCemeteries({ q }).cemeteries;
    expect(first).toMatchObject({ address: "Xã Hồng Phong, Tỉnh Ninh Bình", approximate: false });
    expect(first.kind).toBe(/mồ côi/.test(q) ? "unclaimed" : "public");
  });

  it("finds nothing for nonsense", () => {
    expect(searchCemeteries({ q: "qwxzyk" })).toEqual({ near: null, at: null, cemeteries: [] });
  });
});
