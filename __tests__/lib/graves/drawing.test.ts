import { bearing, boxCorners, carried, changeBetween, type Drawing, isInside, isNothing, metresBetween, pathLength, placeAround, placeAt, readChange, readShapes, seenFrom, type Shape, withChange } from "@/lib/graves/drawing";
import { findPlaces } from "@/lib/graves/found";
import type { CemeterySummary, GraveSummary } from "@/lib/graves/overview";
import type { Corner } from "@/lib/graves/plan";

const HERE: Corner = [20.1, 106.4];
const square = (side: number, at = HERE) => boxCorners({ at, facing: 0, width: side, length: side });
const area = (id: string, width = 10): Shape => ({ id, kind: "area", label: "", at: HERE, facing: 90, width, length: 8 });

describe("measuring on the ground", () => {
  it.each([0, 45, 90, 180, 300])("keeps the sides of a box that faces %i degrees", (facing) => {
    const box = { at: HERE, facing, width: 12, length: 8 };
    const [frontLeft, frontRight, backRight] = boxCorners(box);
    expect(metresBetween(frontLeft, frontRight)).toBeCloseTo(12, 2);
    expect(metresBetween(frontRight, backRight)).toBeCloseTo(8, 2);
    expect(bearing(HERE, placeAt(box, 0, 100))).toBe(facing);
    const [x, z] = seenFrom(box, placeAt(box, 3, -5));
    expect([x, z].map((value) => Math.round(value * 100) / 100)).toEqual([3, -5]);
  });

  it("puts the right hand of a visitor who looks at a tomb facing south in the east", () => {
    expect(placeAt({ at: HERE, facing: 180 }, 5, 0)[1]).toBeGreaterThan(HERE[1]);
  });

  it("carries what stands in an area along when that is moved and turned", () => {
    const from = { at: HERE, facing: 180, width: 20, length: 20 };
    const to = { ...from, at: placeAt(from, 50, 0), facing: 270 };
    const tomb = carried({ at: placeAt(from, 4, -6), facing: 180 }, from, to);
    expect(tomb.facing).toBe(270);
    expect(seenFrom(to, tomb.at).map(Math.round)).toEqual([4, -6]);
  });

  it("adds up a path", () => {
    expect(pathLength([HERE, placeAt({ at: HERE, facing: 0 }, 0, 30), placeAt({ at: HERE, facing: 90 }, 0, 0)])).toBeCloseTo(60, 1);
  });
});

it("finds the smallest place around a point", () => {
  const places = [{ id: "big", boundary: square(100) }, { id: "small", boundary: square(20) }, { id: "none", boundary: [] }];
  expect(isInside(HERE, [])).toBe(false);
  expect(placeAround(HERE, places)?.id).toBe("small");
  expect(placeAround(placeAt({ at: HERE, facing: 0 }, 30, 0), places)?.id).toBe("big");
  expect(placeAround([10, 106], places)).toBeNull();
});

it("reads only shapes that make sense", () => {
  expect(readShapes("x")).toEqual([]);
  expect(readShapes([null, { id: "../x", kind: "area", at: HERE }, { id: "abcd", kind: "tower", at: HERE }, { id: "abcd", kind: "path", points: [HERE] }, { id: "abcd", kind: "gate", at: [95, 0] }])).toEqual([]);
  expect(readShapes([{ id: "abcd", kind: "single", at: HERE, width: 900, length: "x", facing: -90, label: `  Cụ   ${"a".repeat(99)}`, extra: 1 }])).toEqual([
    { id: "abcd", kind: "single", at: HERE, width: 8, length: 3.4, facing: 270, label: `Cụ ${"a".repeat(77)}` },
  ]);
});

it("puts a change on what others drew in the meantime", () => {
  const before: Drawing = { boundary: square(50), shapes: [area("aaaa"), area("bbbb")] };
  const change = changeBetween(before, { boundary: before.boundary, shapes: [area("aaaa", 20), area("cccc")] });
  expect(change).toEqual({ boundary: null, shapes: [area("aaaa", 20), area("cccc")], removed: ["bbbb"] });
  const now: Drawing = { boundary: square(60), shapes: [...before.shapes, area("dddd")] };
  expect(withChange(now, readChange(change))).toEqual({ boundary: now.boundary, shapes: [area("aaaa", 20), area("dddd"), area("cccc")] });
  expect(isNothing(changeBetween(before, before))).toBe(true);
  expect(isNothing(readChange(null))).toBe(true);
});

it("tells which graves lie in a cemetery their record does not name", () => {
  const grave = (id: string, more: Partial<GraveSummary>) => ({ id, name: id, cemetery: null, cemeteryId: null, lat: HERE[0], lng: HERE[1], ...more }) as GraveSummary;
  const far = placeAt({ at: HERE, facing: 0 }, 40, 0);
  const own = { id: "own", name: "Khu nhà", boundary: square(20), lat: HERE[0], lng: HERE[1], siteId: null } as unknown as CemeterySummary;
  const site = { id: "site", name: "Đồng Sen", boundary: square(100) };
  const graves = [grave("in", { cemetery: "Đồng cũ" }), grave("done", { cemeteryId: "own" }), grave("beside", { lat: far[0], lng: far[1] }), grave("nowhere", { lat: null })];
  expect(findPlaces(graves, [own], [site])).toEqual([
    { into: "link", id: "site", name: "Đồng Sen", area: { id: "own", name: "Khu nhà" }, graves: [] },
    { into: "cemetery", id: "own", name: "Khu nhà", area: null, graves: [{ id: "in", name: "in", written: "Đồng cũ" }] },
    { into: "site", id: "site", name: "Đồng Sen", area: null, graves: [{ id: "beside", name: "beside", written: null }] },
  ]);
  // Once the family has its area there, the grave belongs to that area.
  expect(findPlaces([graves[2]], [{ ...own, siteId: "site" }], [site])).toMatchObject([{ into: "cemetery", id: "own" }]);
});
