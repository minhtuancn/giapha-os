/** @jest-environment node */
jest.mock("@/lib/db/prisma-client", () => ({ prisma: {} }));
jest.mock("next/cache", () => ({ unstable_cache: (load: unknown) => load }));
import { byProvince, type PlaceVisits } from "@/lib/graves/country";
import { provinceOf } from "@/lib/places/vietnam";

const place = (over: Partial<PlaceVisits>): PlaceVisits => ({ cemeteryAddress: null, graveAddress: null, lat: null, lng: null, total: 1, recent: 0, ...over });

it.each([
  ["Xã Hồng Phong, Tỉnh Ninh Bình", "Tỉnh Ninh Bình"],
  ["Nghĩa Hưng, Nam Định", "Tỉnh Ninh Bình"],
  ["Thôn 3, tinh ninh binh, Việt Nam", "Tỉnh Ninh Bình"],
  ["Quận 1, TP. Hồ Chí Minh", "Thành phố Hồ Chí Minh"],
  ["Xã Ninh Bình", null],
  ["sau vườn nhà", null],
  ["", null],
])("tells the province of %p", (address, province) => {
  expect(provinceOf(address)).toBe(province);
});

it("adds up visits by province and tells nothing finer", () => {
  const visits = byProvince([
    place({ cemeteryAddress: "Xã Hồng Phong, Tỉnh Ninh Bình", lat: 20.0699793, lng: 106.1865977, total: 4, recent: 2 }),
    place({ graveAddress: "Nghĩa Hưng, Nam Định", total: 3, recent: 1 }),
    // Only coordinates, in the middle of Hà Nội.
    place({ lat: 21.0285, lng: 105.8542, total: 2 }),
    // In the sea, and nowhere.
    place({ lat: 15, lng: 115, total: 5 }),
    place({ total: 6, recent: 6 }),
  ]);
  expect(visits).toMatchObject({ total: 20, recent: 9, unknown: 11 });
  expect(visits.provinces.map(({ name, total, recent }) => [name, total, recent])).toEqual([["Tỉnh Ninh Bình", 7, 3], ["Thành phố Hà Nội", 2, 0]]);
  expect(Object.keys(visits.provinces[0]).sort()).toEqual(["lat", "lng", "name", "recent", "total"]);
  expect(visits.provinces[0].lat).not.toBeCloseTo(20.07, 2);
});
