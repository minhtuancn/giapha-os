import { familyStats } from "@/lib/stats/family";
import { familyOrder, generationsOf, withGenerations } from "@/lib/tree/generations";
import type { Person, Relationship } from "@/types";

const person = (id: string, values: Partial<Person> = {}) =>
  ({ id, full_name: id, gender: "male", generation: null, birth_year: null, birth_order: null, is_deceased: false, is_in_law: false, ...values }) as Person;
const link = (type: string, person_a: string, person_b: string) => ({ id: `${person_a}-${person_b}`, type, person_a, person_b }) as Relationship;
const child = (parent: string, one: string) => link("biological_child", parent, one);
const marriage = (a: string, b: string) => link("marriage", a, b);

const persons = [
  person("b1", { birth_year: 1990 }),
  person("ong", { is_deceased: true, birth_year: 1900, death_year: 1980 }),
  person("ba", { gender: "female", is_in_law: true, is_deceased: true, death_month: 3, death_day: 4 }),
  person("b", { birth_order: 2 }),
  person("a", { birth_order: 1, birth_year: 1935 }),
  person("dau", { gender: "female", is_in_law: true }),
  person("a1", { birth_year: 2015, is_deceased: true }),
  person("a2", { birth_year: 1970 }),
  person("ngoai"),
];
const links = [marriage("ong", "ba"), child("ong", "a"), child("ba", "a"), child("ong", "b"), marriage("a", "dau"), child("a", "a1"), child("dau", "a2"), child("b", "b1")];
const all = Object.fromEntries;

describe("generations", () => {
  it("counts from the first ancestor when nobody entered any", () => {
    expect(all(generationsOf(persons, links))).toEqual({ ong: 1, ba: 1, a: 2, b: 2, dau: 2, a1: 3, a2: 3, b1: 3 });
  });
  it("counts from what the family entered", () => {
    const numbered = persons.map((one) => (one.id === "a" ? { ...one, generation: 12 } : one));
    expect(all(generationsOf(numbered, links))).toEqual({ ong: 11, ba: 11, a: 12, b: 12, dau: 12, a1: 13, a2: 13, b1: 13 });
  });
  it("gives no number to those before the first, or without links", () => {
    const found = generationsOf([...persons, person("cha-vo")], [...links, child("cha-vo", "ba")]);
    expect(found.has("ngoai")).toBe(false);
    expect(found.has("cha-vo")).toBe(false);
  });
  it("ends when the parents go round in a circle", () => {
    expect(generationsOf([person("x"), person("y")], [child("x", "y"), child("y", "x")]).size).toBe(2);
  });
  it("puts the children of the eldest first and couples together", () => {
    const order = familyOrder(persons, links);
    expect([...order.keys()]).toEqual(["ong", "ba", "a", "dau", "a2", "a1", "b", "b1", "ngoai"]);
  });
});

describe("statistics", () => {
  const known = withGenerations(persons, links);
  const stats = (ids?: string[]) => familyStats(known, ids ? known.filter(({ id }) => ids.includes(id)) : known, links, []);

  it("counts generations that nobody entered", () => {
    expect(stats()).toMatchObject({ generationCount: 3, generationBreakdown: [{ gen: 1, count: 2 }, { gen: 2, count: 3 }, { gen: 3, count: 3 }] });
  });
  it("counts only what belongs to the part chosen, and still knows the names outside it", () => {
    const part = stats(["b", "b1"]);
    expect(part).toMatchObject({ generationCount: 2, coupleCount: 0, total: 2 });
    expect(part.bloodLineGroups).toEqual([{ rootId: "ong", rootName: "ong", count: 2 }]);
    expect(stats(["a"]).coupleList).toEqual([expect.objectContaining({ personAName: "a", personBName: "dau" })]);
  });
  it("calls nobody who married in a line of their own", () => {
    expect(stats().bloodLineGroups.map(({ rootId }) => rootId)).toEqual(["ong"]);
  });
  it("looks for the youngest among the living", () => {
    expect(stats().youngestPerson?.id).toBe("b1");
  });
  it("lists the dead whose day is not known", () => {
    expect(stats().missingDeathDay.map(({ id }) => id)).toEqual(["ong", "a1"]);
  });
  it("ends when the parents go round in a circle", () => {
    const round = [person("x"), person("y")];
    expect(familyStats(round, round, [child("x", "y"), child("y", "x")], []).total).toBe(2);
  });
});
