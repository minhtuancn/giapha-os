import { CAMERA_RISE, frameTree, generationsAbove, layoutTree3D, LEVEL_HEIGHT, type TreeLayout3D } from "@/lib/tree3d/layout";
import type { Person, Relationship } from "@/types";

const people = (years: (number | null)[]) =>
  new Map(years.map((birth_year, index) => [`p${index}`, { id: `p${index}`, full_name: `P${index}`, birth_year } as Person]));
const link = (type: string, person_a: string, person_b: string) => ({ id: `${person_a}${person_b}`, type, person_a, person_b }) as Relationship;
const child = (parent: number, born: number) => link("biological_child", `p${parent}`, `p${born}`);
const node = ({ nodes }: TreeLayout3D, id: string) => nodes.find(({ person }) => person.id === id)!;
const limb = ({ limbs }: TreeLayout3D, id: string) => limbs.find((l) => l.id === id)!;

describe("3D family tree", () => {
  it("puts everyone at the height of their year, as tall as there are generations", () => {
    const persons = people([1900, 1950, 1930, 2000, null]);
    const tree = layoutTree3D(persons.get("p0")!, persons, [link("marriage", "p0", "p4"), child(0, 1), child(0, 2), child(1, 3)]);
    expect(node(tree, "p0").position).toEqual([0, 0, 0]);
    expect(node(tree, "p0").spouses.map(({ id }) => id)).toEqual(["p4"]);
    expect(tree.height).toBeCloseTo(2 * LEVEL_HEIGHT);
    expect(node(tree, "p1").position[1]).toBeCloseTo(LEVEL_HEIGHT);
    // The elder branches off lower than the younger.
    expect(node(tree, "p2").position[1]).toBeLessThan(node(tree, "p1").position[1]);
    expect(limb(tree, "p2").start[1]).toBeLessThanOrEqual(limb(tree, "p1").start[1]);
  });

  it("makes a branch with more people thicker, and wood thinner towards the tips", () => {
    const persons = people([1900, 1930, 1932, 1955, 1957, 1959, 1985]);
    const tree = layoutTree3D(persons.get("p0")!, persons, [child(0, 1), child(0, 2), child(1, 3), child(1, 4), child(1, 5), child(3, 6)]);
    expect(node(tree, "p1").weight).toBe(5);
    expect(limb(tree, "p1").startRadius).toBeGreaterThan(limb(tree, "p2").startRadius * 2);
    expect(limb(tree, "p3").startRadius).toBeLessThan(limb(tree, "p1").endRadius);
    for (const l of tree.limbs) expect(l.endRadius).toBeLessThanOrEqual(l.startRadius);
  });

  it("starts every branch where its parent ends", () => {
    const persons = people([1890, 1917, 1942, 1947, 1965, 1970]);
    const tree = layoutTree3D(persons.get("p0")!, persons, [child(0, 1), child(1, 2), child(1, 3), child(2, 4), child(3, 5)]);
    // One child only: the trunk goes on.
    expect(node(tree, "p1").position[0]).toBe(0);
    expect(limb(tree, "p4").start).toEqual(node(tree, "p2").position);
    expect(limb(tree, "p4").end).toEqual(node(tree, "p4").position);
  });

  it("places people without a year between their relatives, above their parent", () => {
    const persons = people([1900, null, null, 1980, null, 1890]);
    // p5 is recorded as older than the parent.
    const tree = layoutTree3D(persons.get("p0")!, persons, [child(0, 1), child(1, 3), child(0, 2), child(2, 4), child(0, 5)]);
    expect(node(tree, "p1").year).toBe(1955);
    expect(node(tree, "p2").year).toBeGreaterThan(1900);
    for (const n of tree.nodes) {
      if (n.parentId) expect(n.position[1]).toBeGreaterThan(node(tree, n.parentId).position[1]);
    }
  });

  it("takes the years of ancestors from whoever below has one", () => {
    const persons = people([null, null, 1980, 2005]);
    const tree = layoutTree3D(persons.get("p0")!, persons, [child(0, 1), child(1, 2), child(2, 3)]);
    expect(tree.nodes.map(({ year }) => year)).toEqual([1930, 1955, 1980, 2005]);
    expect(tree.firstYear).toBe(1930);
  });

  it("still knows the branch of someone whose children did not fit", () => {
    const persons = people([1900, 1930, 1960, 1990]);
    const tree = layoutTree3D(persons.get("p0")!, persons, [child(0, 1), child(1, 2), child(2, 3)], 2);
    expect(tree.hidden).toBe(2);
    expect(node(tree, "p1").weight).toBe(3);
  });

  it("keeps name plates apart", () => {
    const persons = people([1900, ...Array.from({ length: 40 }, (_, index) => 1920 + (index % 25))]);
    const { nodes } = layoutTree3D(persons.get("p0")!, persons, Array.from({ length: 40 }, (_, index) => child(0, index + 1)));
    for (const a of nodes) for (const b of nodes) {
      if (a === b || a.depth === 0 || b.depth === 0 || Math.abs(a.position[1] - b.position[1]) > 1.5) continue;
      expect(Math.hypot(a.position[0] - b.position[0], a.position[2] - b.position[2])).toBeGreaterThan(2.5);
    }
  });

  it("writes round years beside the tree, none when the years are unknown", () => {
    const dated = people([1890, 2026]);
    expect(layoutTree3D(dated.get("p0")!, dated, [child(0, 1)]).marks.map(({ year }) => year)).toEqual([1900, 1920, 1940, 1960, 1980, 2000, 2020]);
    const undated = people([null, null]);
    expect(layoutTree3D(undated.get("p0")!, undated, [child(0, 1)]).marks).toEqual([]);
  });

  it("knows whose branch each piece of wood is", () => {
    const persons = people([1890, 1917, 1942, 1947]);
    const { limbs } = layoutTree3D(persons.get("p0")!, persons, [child(0, 1), child(1, 2), child(1, 3)]);
    expect(limb({ limbs } as TreeLayout3D, "trunk-p1").personId).toBe("p1");
    expect(limb({ limbs } as TreeLayout3D, "p2").personId).toBe("p2");
    expect(limbs.filter(({ id }) => id.startsWith("fork-")).every(({ personId }) => personId === null)).toBe(true);
  });

  it("counts the generations above a member, also with a loop", () => {
    const links = [child(0, 1), child(1, 2), child(4, 2)];
    expect(generationsAbove("p2", links)).toBe(2);
    expect(generationsAbove("p0", links)).toBe(0);
    expect(generationsAbove("p1", [child(0, 1), child(1, 0)])).toBe(1);
  });

  it("draws a single person, survives a loop, and says how many it left out", () => {
    const persons = people([1900, 1925, 1950, 1975]);
    expect(layoutTree3D(persons.get("p0")!, persons, []).nodes).toHaveLength(1);
    const loop = [child(0, 1), child(1, 0), child(1, 2), child(2, 3)];
    expect(layoutTree3D(persons.get("p0")!, persons, loop).nodes).toHaveLength(4);
    expect(layoutTree3D(persons.get("p0")!, persons, loop, 2)).toMatchObject({ hidden: 2 });
  });
});

describe("frameTree", () => {
  const slope = Math.tan(Math.PI / 8);
  /** Where a point at the front of the tree lands in the picture, -1 to 1. */
  const seen = (y: number, z: number, { distance, middle }: { distance: number; middle: number }) => {
    const angle = Math.atan(CAMERA_RISE);
    const above = y - middle - CAMERA_RISE * distance;
    return ((distance - z) * Math.sin(angle) + above * Math.cos(angle)) / (((distance - z) * Math.cos(angle) - above * Math.sin(angle)) * slope);
  };

  it.each([[2.1, 5, 14], [0.9, 5, 14], [0.9, 30, 10], [2.1, 2, 60]])("shows the top and the foot (aspect %p, reach %p, height %p)", (aspect, reach, y) => {
    const view = frameTree([{ reach, y }], slope, aspect, -0.4);
    expect(seen(y, reach, view)).toBeLessThanOrEqual(1);
    expect(seen(0, 0, view)).toBeCloseTo(-0.4, 1);
    expect(reach / (view.distance * slope * aspect)).toBeLessThan(1.05);
  });

  it("shows the generations and spouses asked for", () => {
    const persons = people([1900, 1930, 1960, 1990, 1902, 1931]);
    persons.get("p4")!.gender = "female";
    persons.get("p5")!.gender = "male";
    const links = [child(0, 1), child(1, 2), child(2, 3), link("marriage", "p0", "p4"), link("marriage", "p1", "p5")];
    const grown = (filters: Parameters<typeof layoutTree3D>[4]) => layoutTree3D(persons.get("p0")!, persons, links, undefined, filters);
    expect(grown({ genTo: 2 }).nodes.map(({ person }) => person.id)).toEqual(["p0", "p1"]);
    expect(grown({ genTo: 2 }).hidden).toBe(0);
    // The wood of the generations before stays, without their names.
    expect(grown({ genFrom: 3 }).nodes.map(({ bare }) => bare)).toEqual([true, true, false, false]);
    expect(grown({ hideDau: true }).nodes.map(({ spouses }) => spouses.length)).toEqual([0, 1, 0, 0]);
    expect(grown({ hideRes: true }).nodes.map(({ spouses }) => spouses.length)).toEqual([1, 0, 0, 0]);
  });
});
