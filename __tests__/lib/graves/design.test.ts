import { layoutCemetery, layoutPlan, type PlacedTomb } from "@/lib/graves/cemetery";
import { altarHeight, readDesign, readTombOptions } from "@/lib/graves/design";
import { automaticStyle, isRoofed, type TombOptions, tombSize } from "@/lib/graves/tomb";

const NONE: TombOptions = { width: null, length: null, height: null, color: null, bench: false, roof: null, turn: 0 };
const tomb = (id: string, plot: [number, number] | null, options: Partial<TombOptions> = {}): PlacedTomb =>
  ({ id, name: id, lines: [], style: "slab", row: 1, order: 0, line: 0, plot, options: { ...NONE, ...options } });
const plan = { rows: 4, columns: 5, taken: [[1, 1]] as Array<[number, number]> };

describe("the design of an area", () => {
  it("keeps the look every cemetery had when nothing was chosen", () => {
    for (const nothing of [null, undefined, {}, [], "x", { altar: 5, fence: null }]) {
      expect(readDesign(nothing)).toMatchObject({ width: null, depth: null, facing: null, gate: true, altar: { style: "table", place: "front", height: null, width: 3.2 }, fence: { style: "wall", height: 0.7, color: null }, floor: { style: "grass" }, tomb: { style: null, color: null }, built: [] });
    }
    const layout = layoutPlan(plan, [tomb("a", [2, 2])]);
    expect(layout).toMatchObject({ width: 22, depth: 4 * 5 + 3.4 + 6, altarHalf: 1.6 });
    expect(layout.altarZ).toBeCloseTo(layout.depth / 2 - 3 - 1.7);
  });

  it("holds every number within reason and drops what is not one", () => {
    const design = readDesign({ width: 1e9, depth: "20", facing: -90, rowGap: 1, altar: { style: "stele", height: 0.2, width: 99, color: "red;}", heading: `  Lăng   họ ${"x".repeat(200)}` }, fence: { height: 0.45, color: "#ABCDEF" }, tomb: { style: "double" }, built: [[1, 2], [1, 2], [0, 1], ["1", 1], [99, 1]] });
    expect(design).toMatchObject({ width: 200, depth: null, facing: 270, rowGap: 4, altar: { height: 1.8, width: 6, color: null }, fence: { height: 0.45, color: "#abcdef" }, tomb: { style: null }, built: [[1, 2]] });
    expect(design.altar.heading).toHaveLength(80);
    expect(readDesign(JSON.parse(JSON.stringify(design)))).toEqual(design);
    expect(altarHeight(readDesign({ altar: { style: "roofed" } }).altar)).toBe(3.4);
  });

  it("never makes the area smaller than its plots need", () => {
    const small = layoutPlan(plan, [], 0, readDesign({ width: 8, depth: 8 }));
    expect([small.width, small.depth]).toEqual([22, 29.4]);
    const large = layoutPlan(plan, [], 0, readDesign({ width: 60, depth: 50 }));
    expect([large.width, large.depth]).toEqual([60, 50]);
  });

  it.each(["front", "middle", "back"])("puts the altar %s, clear of every row", (place) => {
    const design = readDesign({ altar: { style: "stele", place } });
    const { altarZ, strangers, spots, depth } = layoutPlan({ ...plan, taken: [[1, 1], [2, 1], [3, 1]] }, [tomb("a", [4, 1])], 0, design);
    const rows = [...strangers, ...spots].map(({ z }) => z);
    for (const z of rows) expect(Math.abs(z - altarZ!)).toBeGreaterThan(3);
    const before = rows.filter((z) => z < altarZ!).length;
    expect(before).toBe({ front: 4, middle: 2, back: 0 }[place]);
    expect(Math.abs(altarZ!)).toBeLessThan(depth / 2 - 2);
  });

  it("has no altar when none is wanted", () => {
    const { altarZ, depth } = layoutPlan(plan, [], 0, readDesign({ altar: { style: "none" } }));
    expect([altarZ, depth]).toEqual([null, 26]);
  });

  it("shows tombs built in advance until somebody rests there", () => {
    const design = readDesign({ built: [[2, 2], [2, 3], [9, 9]] });
    expect(layoutPlan(plan, [tomb("a", [2, 2])], 0, design).built).toHaveLength(1);
  });

  it("makes room for tombs that are longer or wider", () => {
    const { spots } = layoutPlan(plan, [tomb("a", [2, 2], { width: 3.2, length: 4.7 }), tomb("b", [2, 3], { width: 3.2 }), tomb("c", [3, 2])], 0, readDesign({ rowGap: 4, columnGap: 2.6 }));
    const [a, b, c] = spots;
    expect(b.x - a.x).toBeGreaterThan((tombSize(a.tomb).width + tombSize(b.tomb).width) / 2);
    expect(c.z - a.z).toBeGreaterThan(tombSize(a.tomb).length);
    const loose = layoutCemetery([tomb("a", null, { length: 4.7 }), { ...tomb("b", null), row: 2 }]).spots;
    expect(loose[1].z - loose[0].z).toBeGreaterThan(5);
  });
});

describe("the choices for one tomb", () => {
  it("reads them safely", () => {
    expect(readTombOptions(null)).toEqual(NONE);
    expect(readTombOptions({ width: 100, height: NaN, color: "#12345", bench: "yes", roof: 1 })).toEqual({ ...NONE, width: 7 });
  });
  it("stretches a design only so far", () => {
    expect(tombSize(tomb("a", null)).scale).toEqual([1, 1, 1]);
    expect(tombSize(tomb("a", null, { width: 7, length: 1.2 })).scale).toEqual([1.4, 1, 0.55]);
    expect(tombSize(tomb("a", null, { height: 2.52 })).height).toBeCloseTo(2.52);
  });
  it("puts a roof only over open tombs, as chosen or over the founders", () => {
    expect(isRoofed({ style: "slab", roof: true })).toBe(true);
    expect(isRoofed({ style: "slab", roof: true, options: { ...NONE, roof: false } })).toBe(false);
    expect(isRoofed({ style: "round", options: { ...NONE, roof: true } })).toBe(true);
    expect(isRoofed({ style: "stupa", options: { ...NONE, roof: true } })).toBe(false);
    expect(isRoofed({ style: "round", roof: true })).toBe(false);
  });
  it("follows the area, except where nothing is built", () => {
    expect(automaticStyle("buried", "north_roofed")).toBe("north_roofed");
    expect(automaticStyle("cremated_urn", "north_roofed")).toBe("urn");
    expect(automaticStyle("no_grave", "north_roofed")).toBe("mound");
    expect(automaticStyle("buried")).toBe("slab");
  });
});
