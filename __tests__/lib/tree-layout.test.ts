import { bubbleLayout, buildTree, defaultRoot, mindLayout, nameLines, years } from "@/lib/tree/layout";
import type { Person, Relationship } from "@/types";
import { buildAdjacencyLists } from "@/utils/treeHelpers";

const person = (id: string, extra: Partial<Person> = {}) =>
  ({ id, full_name: `Nguyễn Văn ${id}`, gender: "male", birth_year: null, death_year: null, birth_order: null, is_in_law: false, ...extra }) as Person;
const link = (type: string, person_a: string, person_b: string) => ({ id: `${person_a}${person_b}`, type, person_a, person_b }) as Relationship;

const PLAIN = { hideRes: false, hideDau: false, hideMales: false, hideFemales: false };

function family(children: Record<string, string[]>, marriages: [string, string][] = []) {
  const ids = new Set([...Object.keys(children), ...Object.values(children).flat(), ...marriages.flat()]);
  const wives = new Set(marriages.map(([, wife]) => wife));
  const persons = new Map([...ids].map((id) => [id, person(id, wives.has(id) ? { gender: "female", is_in_law: true } : {})]));
  const links = [
    ...Object.entries(children).flatMap(([parent, list]) => list.map((child) => link("biological_child", parent, child))),
    ...marriages.map(([a, b]) => link("marriage", a, b)),
  ];
  return { persons, links, adj: buildAdjacencyLists(links, persons) };
}

/** A root with `width` children who each have `width` children, and so on. */
function wide(width: number, depth: number) {
  const children: Record<string, string[]> = {};
  const grow = (id: string, left: number) => {
    if (left === 0) return;
    children[id] = Array.from({ length: width }, (_, i) => `${id}${i}`);
    children[id].forEach((child) => grow(child, left - 1));
  };
  grow("r", depth);
  return family(children, [["r", "wife"], ["r0", "w0"], ["r1", "w1"]]);
}

describe("buildTree", () => {
  it("counts everyone below, also those folded away", () => {
    const { persons, adj } = family({ a: ["b", "c"], b: ["d"], d: ["e"] });
    const [root] = buildTree("a", persons, adj, { ...PLAIN, isCollapsed: (id) => id === "b" });
    expect(root.descendants).toBe(4);
    const b = root.children[0];
    expect(b).toMatchObject({ hasChildren: true, children: [], descendants: 2, generation: 2, branch: 0 });
    expect(root.children[1]).toMatchObject({ hasChildren: false, branch: 1 });
  });

  it("shows a child of two members once and survives a loop in the data", () => {
    const { persons, adj } = family({ a: ["b", "c"], b: ["x"], c: ["x"], x: ["a"] });
    const [root] = buildTree("a", persons, adj, PLAIN);
    expect(root.children.map((child) => child.children.length)).toEqual([1, 0]);
  });

  it("keeps the numbers of the generations when the first ones are left out", () => {
    const { persons, adj } = family({ a: ["b", "c"], b: ["d"], c: ["e"], d: ["f"] });
    const tops = buildTree("a", persons, adj, { ...PLAIN, genFrom: 2, genTo: 3 });
    expect(tops.map((node) => [node.person.id, node.generation, node.children.map((c) => c.person.id)])).toEqual([
      ["b", 2, ["d"]],
      ["c", 2, ["e"]],
    ]);
    expect(tops[0].children[0].hasChildren).toBe(false);
  });
});

describe("defaultRoot", () => {
  it("is the ancestor with the most descendants, whoever is older", () => {
    const persons = [person("old", { birth_year: 1700 }), person("a", { birth_year: 1900 }), person("wife", { gender: "female", birth_year: 1899 }), person("b"), person("c")];
    const links = [link("biological_child", "a", "b"), link("biological_child", "wife", "b"), link("adopted_child", "b", "c")];
    expect(defaultRoot(persons, links)).toBe("a");
    expect(defaultRoot([], [])).toBeNull();
  });
});

describe("text", () => {
  it("writes the years that are known", () => {
    expect(years({ birth_year: 1890, death_year: 1950 })).toBe("1890 – 1950");
    expect(years({ birth_year: null, death_year: 1950 })).toBe("? – 1950");
    expect(years({ birth_year: 1990, death_year: null })).toBe("1990");
    expect(years({ birth_year: null, death_year: null })).toBe("");
  });
  it("breaks names at spaces", () => {
    expect(nameLines("Nguyễn Thị Phương Anh", 11)).toEqual(["Nguyễn Thị", "Phương Anh"]);
    expect(nameLines("Nguyễn", 3)).toEqual(["Nguyễn"]);
  });
});

describe("mindLayout", () => {
  const { persons, adj } = wide(4, 3);
  const tops = buildTree("r", persons, adj, PLAIN);

  it.each([true, false])("lets no box cover another (two sided: %s)", (twoSided) => {
    const { nodes, links, box } = mindLayout(tops, twoSided);
    expect(nodes).toHaveLength(85);
    expect(links).toHaveLength(84);
    for (const [i, a] of nodes.entries()) {
      expect(a.x - a.width / 2).toBeGreaterThanOrEqual(box.minX);
      expect(a.y + a.height / 2).toBeLessThanOrEqual(box.minY + box.height);
      for (const b of nodes.slice(i + 1)) {
        const apart = Math.abs(a.x - b.x) >= (a.width + b.width) / 2 || Math.abs(a.y - b.y) >= (a.height + b.height) / 2;
        expect(apart).toBe(true);
      }
    }
  });

  it("spreads the children over both sides, or puts all on the right", () => {
    const sides = (twoSided: boolean) => mindLayout(tops, twoSided).links.filter(({ from }) => from.node === tops[0]).map(({ to }) => to.side);
    expect(sides(true)).toEqual([1, 1, -1, -1]);
    expect(sides(false)).toEqual([1, 1, 1, 1]);
  });
});

describe("bubbleLayout", () => {
  it.each([
    ["a wide family", wide(5, 3)],
    ["a small family", family({ r: ["a", "b"], a: ["c"] }, [["r", "wife"]])],
    ["one line", family({ r: ["a"], a: ["b"], b: ["c"] })],
  ])("lets no bubble cover another in %s", (_, { persons, adj }) => {
    const { bubbles } = bubbleLayout(buildTree("r", persons, adj, PLAIN));
    for (const [i, a] of bubbles.entries()) {
      for (const b of bubbles.slice(i + 1)) {
        expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual((a.r + b.r) * 0.97);
      }
    }
  });

  it("gives each generation its ring, and larger bubbles to larger lines", () => {
    const { persons, adj } = family({ r: ["a", "b"], a: ["c", "d", "e"] });
    const { bubbles, rings } = bubbleLayout(buildTree("r", persons, adj, PLAIN));
    expect(rings.map(({ generation }) => generation)).toEqual([2, 3]);
    const of = (id: string) => bubbles.find((bubble) => bubble.person.id === id)!;
    expect(Math.hypot(of("a").x, of("a").y)).toBeCloseTo(rings[0].radius);
    expect(of("a").r).toBeGreaterThan(of("b").r);
  });
});
