import { layoutPlan, type PlacedTomb } from "@/lib/graves/cemetery";
import { arrange, boundaryArea, fits, occupiedPlots, type PlanTomb, readBoundary, readPlan } from "@/lib/graves/plan";
import { carve, tombWidth, TOMB_STYLES } from "@/lib/graves/tomb";

const tomb = (id: string, values: Partial<PlanTomb> = {}): PlanTomb => ({ id, style: "slab", plot: null, row: 1, order: 0, ...values });

it("reads only what makes sense from the database", () => {
  expect(readPlan(null, 4, [])).toBeNull();
  expect(readPlan(900, 3, [[1, 1], [1, 1], [1, 9], ["x", 2], null])).toEqual({ rows: 40, columns: 3, taken: [[1, 1]] });
  expect(readBoundary([[20, 106], [200, 1], "x"])).toEqual([[20, 106]]);
});

it("gives a couple two plots", () => {
  const plan = readPlan(2, 3, [[2, 1]])!;
  const covered = occupiedPlots(plan, [tomb("a", { style: "double", plot: [1, 1] })]);
  expect(fits(plan, covered, tomb("b"), [1, 2])).toBe(false);
  expect(fits(plan, covered, tomb("b"), [1, 3])).toBe(true);
  expect(fits(plan, covered, { id: "a", style: "double" }, [1, 2])).toBe(true);
  expect(fits(plan, covered, { id: "a", style: "double" }, [1, 3])).toBe(false);
});

it("starts a row for each generation and leaves out who has no room", () => {
  const plan = readPlan(2, 2, [[1, 1]])!;
  const places = arrange(plan, [tomb("child", { row: 2 }), tomb("founder"), tomb("late", { row: 3 }), tomb("last", { row: 4 })]);
  expect(places.get("founder")).toEqual([1, 2]);
  expect(places.get("child")).toEqual([2, 1]);
  expect(places.get("late")).toEqual([2, 2]);
  expect(places.has("last")).toBe(false);
});

it("measures a hundred metres square", () => {
  const side = 100 / 111_320;
  const wide = side / Math.cos((20 * Math.PI) / 180);
  expect(boundaryArea([[20, 106], [20 + side, 106], [20 + side, 106 + wide], [20, 106 + wide]])).toBeCloseTo(10_000, 0);
  expect(boundaryArea([[20, 106], [21, 106]])).toBe(0);
});

it("stands tombs where the plan has them and never lets two overlap", () => {
  const placed = (id: string, style: PlacedTomb["style"], plot: [number, number] | null) => ({ id, style, plot, name: id, lines: [], row: 1, order: 0, line: 0 }) as PlacedTomb;
  const { spots, strangers } = layoutPlan(readPlan(2, 4, [[2, 2]])!, [placed("a", "central_double", [1, 1]), placed("b", "central_ring", [1, 3]), placed("c", "slab", null)]);
  expect(spots.map(({ tomb: { id } }) => id)).toEqual(["a", "b"]);
  expect(spots[1].x - spots[0].x).toBeGreaterThan((tombWidth("central_double") + tombWidth("central_ring")) / 2);
  expect(strangers[0].z).toBeGreaterThan(spots[0].z);
  // Every single tomb is narrower than a plot, every double one than two.
  for (const style of TOMB_STYLES) expect(tombWidth(style)).toBeLessThan(style.includes("double") ? 6.8 : 3.4);
});

it("carves by religion", () => {
  const person = { full_name: "Lê Thị Hoa", saint_name: "Maria", religion: "catholic", avatar_url: "/a.webp" };
  expect(carve(person)).toEqual({ name: "Maria Lê Thị Hoa", faith: "catholic", portrait: "/a.webp" });
  expect(carve(person, "buddhist", false)).toEqual({ name: "Lê Thị Hoa", faith: "buddhist", portrait: null });
  expect(carve({ ...person, religion: "islam" }).portrait).toBeNull();
  expect(carve({ full_name: "A", religion: "other" }).faith).toBeNull();
});
