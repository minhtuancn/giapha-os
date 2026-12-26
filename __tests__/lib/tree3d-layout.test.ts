import { layoutTree3D, LEVEL_HEIGHT } from "@/lib/tree3d/layout";
import type { Person, Relationship } from "@/types";

const people = (count: number) =>
  new Map(Array.from({ length: count }, (_, index) => [`p${index}`, { id: `p${index}`, full_name: `P${index}` } as Person]));
const link = (type: string, person_a: string, person_b: string) => ({ id: `${person_a}${person_b}`, type, person_a, person_b }) as Relationship;

describe("3D family tree", () => {
  it("puts the ancestor at the foot and each generation above", () => {
    const persons = people(5);
    const { nodes } = layoutTree3D(persons.get("p0")!, persons, [
      link("marriage", "p0", "p4"),
      link("biological_child", "p0", "p1"),
      link("biological_child", "p0", "p2"),
      link("biological_child", "p1", "p3"),
    ]);
    expect(nodes.map(({ person, depth, parentId }) => [person.id, depth, parentId])).toEqual([
      ["p0", 0, null],
      ["p1", 1, "p0"],
      ["p2", 1, "p0"],
      ["p3", 2, "p1"],
    ]);
    expect(nodes[0].position).toEqual([0, 0, 0]);
    expect(nodes[0].spouses.map(({ id }) => id)).toEqual(["p4"]);
    expect(nodes[3].position[1]).toBe(2 * LEVEL_HEIGHT);
  });

  it("keeps members apart on their ring", () => {
    const persons = people(41);
    const links = Array.from({ length: 40 }, (_, index) => link("biological_child", "p0", `p${index + 1}`));
    const { nodes } = layoutTree3D(persons.get("p0")!, persons, links);
    const ring = nodes.slice(1).map(({ position }) => position);
    const nearest = Math.min(...ring.slice(1).map(([x, , z], index) => Math.hypot(x - ring[index][0], z - ring[index][2])));
    expect(nearest).toBeGreaterThan(2.5);
  });

  it("survives a loop in the data and says how many it left out", () => {
    const persons = people(4);
    const loop = [link("biological_child", "p0", "p1"), link("biological_child", "p1", "p0"), link("biological_child", "p1", "p2"), link("biological_child", "p2", "p3")];
    expect(layoutTree3D(persons.get("p0")!, persons, loop).nodes).toHaveLength(4);
    expect(layoutTree3D(persons.get("p0")!, persons, loop, 2)).toMatchObject({ hidden: 2 });
  });
});
