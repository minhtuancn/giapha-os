import { boxCorners, isInside, placeAt } from "@/lib/graves/drawing";
import { boundaryArea, type Corner } from "@/lib/graves/plan";
import { type MapElement, questionAt, readOpenMap } from "@/lib/places/open-map";

const MIDDLE: Corner = [20.25, 105.96];
const around = (width: number, length: number, facing = 0, at = MIDDLE) => boxCorners({ at, facing, width, length });
const ring = (corners: Corner[]) => [...corners, corners[0]].map(([lat, lon]) => ({ lat, lon }));
const line = (...points: Corner[]) => points.map(([lat, lon]) => ({ lat, lon }));
const by = (x: number, z: number) => placeAt({ at: MIDDLE, facing: 0 }, x, z);
const way = (id: number, tags: Record<string, string>, geometry: MapElement["geometry"]): MapElement => ({ type: "way", id, tags, geometry });

const cemetery = way(111, { landuse: "cemetery", name: "Nghĩa trang làng Đông" }, ring(around(100, 80)));

describe("a cemetery on the open map", () => {
  it("is taken with the paths, gates and buildings inside", () => {
    const outside = by(90, 0);
    const found = readOpenMap(
      [
        cemetery,
        way(1001, { highway: "footway", name: "Lối chính" }, line(by(0, -60), by(0, -30), by(0, 30))),
        way(1002, { highway: "residential" }, line(by(60, -100), by(60, 100))),
        way(1003, { building: "yes", name: "Nhà quản trang" }, ring(around(12, 6, 30, by(20, 10)))),
        way(1004, { building: "yes" }, ring(around(12, 6, 30, outside))),
        { type: "node", id: 1005, tags: { barrier: "gate" }, lat: by(0, -40)[0], lon: by(0, -40)[1] },
      ],
      MIDDLE,
    )!;
    expect(found.name).toBe("Nghĩa trang làng Đông");
    expect(boundaryArea(found.boundary)).toBeCloseTo(8000, -2);
    expect(found.shapes.map(({ id, kind }) => `${id} ${kind}`)).toEqual(["osm1001 path", "osm1003 building", "osm1005 gate"]);
    const [, house, gate] = found.shapes;
    if (house.kind !== "building" || gate.kind !== "gate") throw new Error("kinds");
    expect([house.width, house.length].map(Math.round)).toEqual([12, 6]);
    // One of the two long sides; which one is the front the map does not say.
    expect([30, 210]).toContain(house.facing);
    expect(isInside(house.at, found.boundary)).toBe(true);
    expect(gate.facing).toBe(180);
  });

  it("is the one that holds the place, not a nearer middle", () => {
    const neighbour = way(222, { landuse: "cemetery", name: "Bên cạnh" }, ring(around(10, 10, 0, by(55, 0))));
    expect(readOpenMap([neighbour, cemetery], by(48, 0))?.name).toBe("Nghĩa trang làng Đông");
    expect(readOpenMap([way(3, { landuse: "forest" }, ring(around(50, 50)))], MIDDLE)).toBeNull();
  });

  it("joins a boundary drawn in pieces, whichever way each runs", () => {
    const [a, b, c, d] = around(100, 80);
    const relation = (...members: Corner[][]): MapElement => ({ type: "relation", id: 7, tags: { landuse: "cemetery", name: "Ghép" }, members: members.map((points) => ({ type: "way", role: "outer", geometry: line(...points) })) });
    expect(boundaryArea(readOpenMap([relation([a, b, c], [a, d, c])], MIDDLE)!.boundary)).toBeCloseTo(8000, -2);
    expect(boundaryArea(readOpenMap([relation([c, d], [b, a], [c, b], [d, a])], MIDDLE)!.boundary)).toBeCloseTo(8000, -2);
    // A piece is missing: there is no telling where the boundary runs.
    expect(readOpenMap([relation([a, b, c], [c, d])], MIDDLE)).toBeNull();
  });

  it("keeps a winding boundary within the corners we store", () => {
    const winding = Array.from({ length: 400 }, (_, index) => {
      const angle = (index / 400) * 2 * Math.PI;
      const radius = 100 + 5 * Math.sin(angle * 30);
      return by(radius * Math.cos(angle), radius * Math.sin(angle));
    });
    const { boundary } = readOpenMap([way(5, { amenity: "grave_yard" }, ring(winding))], MIDDLE)!;
    expect(boundary.length).toBeLessThanOrEqual(60);
    expect(boundaryArea(boundary)).toBeGreaterThan(28_000);
  });

  it("asks with coordinates and nothing else", () => {
    expect(questionAt(20.2500001, 105.96)).toContain("around:250,20.25000,105.96000");
  });
});
