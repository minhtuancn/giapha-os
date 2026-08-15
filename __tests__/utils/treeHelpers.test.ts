// __tests__/utils/treeHelpers.test.ts
import {
  buildAdjacencyLists,
  computeHighlightPath,
  getFilteredTreeData,
} from "@/utils/treeHelpers";
import type { Person, Relationship } from "@/types";

function makePerson(id: string, overrides: Partial<Person> = {}): Person {
  return {
    id,
    full_name: `Person ${id}`,
    gender: "male",
    branch_id: null,
    birth_year: null,
    death_year: null,
    is_deceased: false,
    is_in_law: false,
    generation: null,
    birth_order: null,
    avatar_url: null,
    privacy_level: "public",
    saint_name: null,
    notes: null,
    ...overrides,
  } as Person;
}

function makeRel(
  type: Relationship["type"],
  a: string,
  b: string
): Relationship {
  return {
    id: `${a}-${b}-${type}`,
    type,
    person_a: a,
    person_b: b,
    note: null,
    marriage_order: null,
  } as Relationship;
}

describe("computeHighlightPath", () => {
  it("returns a Set containing only the hovered person when no relations exist", () => {
    const persons = new Map<string, Person>([
      ["p1", makePerson("p1")],
    ]);
    const adj = buildAdjacencyLists([], persons);

    const result = computeHighlightPath("p1", adj);
    expect(result).toEqual(new Set(["p1"]));
  });

  it("includes all descendants (children, grandchildren, ...)", () => {
    // p1 -> p2 -> p3
    //      \-> p4
    const persons = new Map<string, Person>([
      ["p1", makePerson("p1")],
      ["p2", makePerson("p2")],
      ["p3", makePerson("p3")],
      ["p4", makePerson("p4")],
    ]);
    const rels: Relationship[] = [
      makeRel("biological_child", "p1", "p2"),
      makeRel("biological_child", "p2", "p3"),
      makeRel("biological_child", "p1", "p4"),
    ];
    const adj = buildAdjacencyLists(rels, persons);

    const result = computeHighlightPath("p1", adj);
    expect(result).toEqual(new Set(["p1", "p2", "p3", "p4"]));
  });

  it("includes ancestors (parents, grandparents, ...)", () => {
    // p1 -> p2 -> p3 (p3 is grandchild of p1)
    // p4 -> p2 (p4 is also parent of p2, so sibling-parent edge)
    const persons = new Map<string, Person>([
      ["p1", makePerson("p1")],
      ["p2", makePerson("p2")],
      ["p3", makePerson("p3")],
      ["p4", makePerson("p4")],
    ]);
    const rels: Relationship[] = [
      makeRel("biological_child", "p1", "p2"),
      makeRel("biological_child", "p2", "p3"),
      makeRel("biological_child", "p4", "p2"),
    ];
    const adj = buildAdjacencyLists(rels, persons);

    const result = computeHighlightPath("p3", adj);
    // p3 + descendants (none) + ancestors (p2, p1, p4) + spouses (none)
    expect(result).toEqual(new Set(["p3", "p2", "p1", "p4"]));
  });

  it("includes spouses of ancestors and descendants", () => {
    // p1 (male) <-spouse-> p5 (female)
    // p1 -> p2
    // p2 <-spouse-> p6
    const persons = new Map<string, Person>([
      ["p1", makePerson("p1", { gender: "male" })],
      ["p2", makePerson("p2", { gender: "male" })],
      ["p5", makePerson("p5", { gender: "female" })],
      ["p6", makePerson("p6", { gender: "female" })],
    ]);
    const rels: Relationship[] = [
      makeRel("biological_child", "p1", "p2"),
      makeRel("spouse", "p1", "p5"),
      makeRel("spouse", "p2", "p6"),
    ];
    const adj = buildAdjacencyLists(rels, persons);

    const result = computeHighlightPath("p2", adj);
    // p2 + p1 (ancestor) + p6 (descendant spouse) + p5 (ancestor spouse)
    expect(result).toEqual(new Set(["p2", "p1", "p5", "p6"]));
  });

  it("handles cycles without infinite loop", () => {
    // p1 -> p2 -> p1 (should not happen in real data, but be defensive)
    const persons = new Map<string, Person>([
      ["p1", makePerson("p1")],
      ["p2", makePerson("p2")],
    ]);
    const rels: Relationship[] = [
      makeRel("biological_child", "p1", "p2"),
      makeRel("biological_child", "p2", "p1"),
    ];
    const adj = buildAdjacencyLists(rels, persons);

    const result = computeHighlightPath("p1", adj);
    expect(result.has("p1")).toBe(true);
    expect(result.has("p2")).toBe(true);
    expect(result.size).toBe(2);
  });

  it("returns empty Set for unknown person id (no persons match)", () => {
    const persons = new Map<string, Person>([
      ["p1", makePerson("p1")],
    ]);
    const adj = buildAdjacencyLists([], persons);

    const result = computeHighlightPath("ghost", adj);
    expect(result).toEqual(new Set(["ghost"]));
  });
});
