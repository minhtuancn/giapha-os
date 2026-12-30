import { boxCorners, type Drawing, placeAt, type Shape } from "@/lib/graves/drawing";
import type { Corner } from "@/lib/graves/plan";
import { angleOf, beside, buildWorld, canStand, encloses, isTaken, type MapTomb, plantTrees, ribbon, within, type World } from "@/lib/graves/world";
import { publicTombs, regionAt } from "@/lib/sites/tombs";
import type { PublicGrave } from "@/lib/sites/values";

const HERE: Corner = [20.1, 106.4];
/** East and south of the middle, in metres. */
const at = (x: number, z: number): Corner => placeAt({ at: HERE, facing: 180 }, x, z);
const boundary = boxCorners({ at: HERE, facing: 180, width: 60, length: 40 });
const box = (id: string, kind: "gate" | "area" | "single" | "building", x: number, z: number, more = {}): Shape => ({ id, kind, label: "", at: at(x, z), facing: 180, width: 4, length: 2, ...more }) as Shape;
const tomb = (id: string, x: number, z: number, facing: number | null = 180): MapTomb => ({ id, at: at(x, z), facing, width: 2.3, length: 3.4 });
const world = (drawing: Partial<Drawing>, tombs: MapTomb[] = []) => buildWorld({ boundary: [], shapes: [], ...drawing }, tombs) as World;
const long = ({ walls }: World) => walls.reduce((sum, { from, to }) => sum + Math.hypot(to.x - from.x, to.z - from.z), 0);

describe("a drawn cemetery on the ground", () => {
  it("keeps places, sizes and the way things face", () => {
    const { tombs, width, depth } = world({ boundary }, [tomb("a", 10, 5), tomb("b", -20, -8, 90)]);
    expect([tombs[0].x, tombs[0].z].map(Math.round)).toEqual([10, 5]);
    expect(tombs[0].angle).toBeCloseTo(0);
    // Facing east: what is in front of it lies further to the east.
    const front = beside(tombs[1], 0, 2);
    expect([front.x - tombs[1].x, front.z - tombs[1].z].map(Math.round)).toEqual([2, 0]);
    expect(within(tombs[1], front).map(Math.round)).toEqual([0, 2]);
    expect([width, depth].map(Math.round)).toEqual([66, 46]);
    expect(angleOf(0)).toBeCloseTo(Math.PI);
  });

  it("has nothing to show without a drawing and places", () => {
    expect(buildWorld({ boundary: [], shapes: [] }, [])).toBeNull();
  });

  it("leaves out what is far away by mistake", () => {
    expect(world({ boundary }, [tomb("a", 0, 0), tomb("lost", 90000, 0)]).tombs.map(({ id }) => id)).toEqual(["a"]);
  });

  it("opens the wall for a gate and where a path goes out", () => {
    expect(long(world({ boundary }))).toBeCloseTo(200, 0);
    expect(long(world({ boundary, shapes: [box("gate", "gate", 0, 20, { width: 5 })] }))).toBeCloseTo(195, 0);
    const path: Shape = { id: "path", kind: "path", label: "", points: [at(0, 0), at(0, 30)], width: 3 };
    expect(long(world({ boundary, shapes: [path] }))).toBeCloseTo(196.6, 0);
  });

  it("turns a gate that was drawn the wrong way round, and lets visitors in there", () => {
    const { gates, entrance } = world({ boundary, shapes: [box("gate", "gate", 0, 20, { facing: 0 })] });
    expect(Math.cos(gates[0].angle)).toBeCloseTo(1);
    expect(Math.round(entrance.z)).toBe(20);
    expect(Math.cos(entrance.angle)).toBeCloseTo(1);
  });

  it("turns a tomb nobody drew like the area it lies in", () => {
    const { tombs } = world({ boundary, shapes: [box("area", "area", 10, 0, { width: 20, length: 20, facing: 90 })] }, [tomb("in", 10, 0, null), tomb("out", -20, 0, null)]);
    expect(tombs.map(({ angle }) => Math.round(angle * 100) / 100)).toEqual([1.57, 0]);
  });

  it("sets graves entered from one spot beside each other, and never moves those that were drawn", () => {
    const { tombs } = world({ boundary }, [tomb("a", 0, 0, null), tomb("b", 0, 0), ...Array.from({ length: 20 }, (_, index) => tomb(`c${index}`, 0.4, 0, null))]);
    expect([tombs[1].x, tombs[1].z].map((value) => Math.abs(Math.round(value)))).toEqual([0, 0]);
    expect(tombs.map(({ id }) => id).slice(0, 3)).toEqual(["a", "b", "c0"]);
    tombs.forEach((one, index) =>
      tombs.slice(index + 1).forEach((other) => {
        expect(Math.abs(one.x - other.x) >= 2.3 - 1e-6 || Math.abs(one.z - other.z) >= 3.4 - 1e-6).toBe(true);
      }),
    );
  });

  it("lets visitors reach every grave entered from one spot", () => {
    const place = world({}, Array.from({ length: 110 }, (_, index) => tomb(`c${index}`, 0, 0, null)));
    for (const { x, z, length } of place.tombs) {
      expect(Math.abs(z) + length / 2).toBeLessThan(place.depth / 2);
      expect(Math.abs(x)).toBeLessThan(place.width / 2);
      expect(canStand(place, { x, z: z + length / 2 + 0.6 })).toBe(true);
    }
  });

  it("does not build a drawn tomb twice when a grave lies in it", () => {
    const shapes = [box("one", "single", 0, 0, { width: 2, length: 3 }), box("two", "single", 12, 0, { width: 2, length: 3 })];
    expect(world({ boundary, shapes }, [tomb("a", 0.5, 0.5)]).strangers.map(({ id }) => id)).toEqual(["two"]);
  });
});

describe("walking and planting", () => {
  const place = world({ boundary, shapes: [box("gate", "gate", 0, 20), box("hall", "building", -15, -10, { width: 6, length: 5 })] }, [tomb("a", 10, 0)]);

  it("goes through the gate but not through walls, tombs and houses", () => {
    expect(canStand(place, { x: 0, z: 20 })).toBe(true);
    expect(canStand(place, { x: 12, z: 20 })).toBe(false);
    expect(canStand(place, { x: 10, z: 0 })).toBe(false);
    expect(canStand(place, { x: 10, z: 3 })).toBe(true);
    expect(canStand(place, { x: -15, z: -10 })).toBe(false);
    expect(canStand(place, { x: 300, z: 0 })).toBe(false);
  });

  it("does not lock anybody out of a cemetery drawn without a way in", () => {
    expect(canStand(world({ boundary }), { x: 12, z: 20 })).toBe(true);
  });

  it("plants the same trees each time, outside and off the graves", () => {
    const trees = plantTrees(place);
    expect(trees.length).toBeGreaterThan(20);
    expect(plantTrees(place)).toEqual(trees);
    for (const tree of trees) {
      expect(encloses(place.boundary, tree)).toBe(false);
      expect(isTaken(place, tree, 2)).toBe(false);
    }
  });

  it("keeps the width of a path in a bend", () => {
    const { positions, indices } = ribbon([{ x: 0, z: 0 }, { x: 0, z: 10 }, { x: 10, z: 10 }], 2);
    expect(positions.length).toBe(18);
    expect(indices.length).toBe(12);
    expect([positions[6], positions[8]].map((value) => Math.round(value * 100) / 100)).toEqual([1, 9]);
  });
});

it("builds public graves without a word about the living", () => {
  const grave = (id: string, more: Partial<PublicGrave>): PublicGrave => ({
    id, name: "Cụ Ông", birthYear: 1900, deathYear: 1970, lat: 20, lng: 106, note: "", tomb: null, stone: { style: "double", options: null, partnerOnLeft: true }, liesWith: null, family: { id: "f", name: "Họ Trần" }, memorial: null, ...more,
  });
  const tombs = publicTombs([grave("a", {}), grave("a-2", { name: null, birthYear: null, deathYear: null, liesWith: "a" }), grave("b", { lat: null })], "village", () => "#fff", "Sinh phần");
  expect(tombs).toHaveLength(1);
  expect(tombs[0]).toMatchObject({ label: "Cụ Ông · Sinh phần", about: "1900 – 1970 · Họ Trần", people: ["a", "a-2"], facing: null });
  expect(tombs[0].tomb.partner).toEqual({ name: "", prepared: true, lines: ["", ""] });
  // Only the one beside has a position.
  expect(publicTombs([grave("a", { lat: null }), grave("c", { liesWith: "a", lat: 20.5 })], "village", () => "#fff", "Sinh phần")).toMatchObject([{ id: "a", at: [20.5, 106] }]);
  expect([21, 16, 10].map(regionAt)).toEqual(["north", "central", "south"]);
});
