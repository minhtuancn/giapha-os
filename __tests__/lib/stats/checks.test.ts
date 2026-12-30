import { lineOf, summarize } from "@/lib/branches/summary";
import { chartsOf } from "@/lib/stats/charts";
import { findingsOf, honouredIn, sameNameAbove } from "@/lib/stats/checks";
import type { Person, Relationship } from "@/types";

const person = (id: string, full_name: string, values: Partial<Person> = {}) =>
  ({ id, full_name, gender: "male", generation: null, birth_year: null, death_year: null, branch_id: null, is_deceased: false, is_in_law: false, ...values }) as Person;
const link = (type: string, person_a: string, person_b: string) => ({ id: `${person_a}${person_b}`, type, person_a, person_b }) as Relationship;
const child = (parent: string, one: string) => link("biological_child", parent, one);

const people = [
  person("cu", "Nguyễn Văn Hòa", { generation: 1, birth_year: 1870, death_year: 1930, is_deceased: true, lunar_death_month: 3 }),
  person("ong", "Nguyễn Văn Sơn", { generation: 2, birth_year: 1900, death_year: 1890, is_deceased: true }),
  person("ba", "Trần Thị Lan", { generation: 2, birth_year: 1905, gender: "female", is_in_law: true }),
  person("em", "Trần Văn Lộc", { birth_year: 1957 }),
  person("cha", "Nguyễn Văn Minh", { generation: 3, birth_year: 1908 }),
  person("con", "Nguyễn Văn Nam", { generation: 4, birth_year: 1905 }),
];
const links = [child("cu", "ong"), link("marriage", "ong", "ba"), child("ong", "cha"), child("cha", "con"), link("sibling", "ba", "em")];

describe("what the records say", () => {
  it("finds what cannot be right", () => {
    const keys = findingsOf(people, links, 2026).map(({ key, personId }) => `${key}:${personId}`);
    expect(keys.sort()).toEqual(["childBeforeParent:con", "deathBeforeBirth:ong", "veryOld:ba", "veryOld:cha", "veryOld:con", "youngParent:cha"]);
    expect(findingsOf([person("a", "A", { birth_year: 2030 })], [], 2026)).toMatchObject([{ key: "inFuture" }]);
  });

  it("honours the elders by the age they count", () => {
    expect(honouredIn(people, 2026)).toMatchObject([{ person: { id: "em" }, age: 70 }]);
    expect(honouredIn(people, 2027)).toEqual([]);
  });

  it("knows an ancestor's name, wherever the tone mark stands, and no other", () => {
    expect(sameNameAbove("Nguyễn Thị Hoà", ["cha"], people, links).map(({ id }) => id)).toEqual(["cu"]);
    expect(sameNameAbove("Nguyễn Thị Hoa", ["cha"], people, links)).toEqual([]);
    expect(sameNameAbove("Trần Văn Lộc", ["cha"], people, links)).toEqual([]);
    expect(sameNameAbove("Hòa", ["cha"], people, links)).toEqual([]);
  });

  it("counts for the charts", () => {
    const charts = chartsOf(people, links, 2026);
    expect(charts.generations[1]).toEqual({ generation: 2, values: [1, 1, 0] });
    expect(charts.decades[0]).toEqual({ label: "1870", values: [1, 0] });
    expect(charts.decades.at(-1)!.label).toBe("1950");
    expect(charts.lifespans).toEqual([{ generation: 1, average: 60, people: 1 }]);
    expect(charts.memorialMonths[2]).toBe(1);
    expect(charts.ages.flatMap(({ values }) => values).reduce((a, b) => a + b)).toBe(4);
  });
});

describe("branches", () => {
  const branch = { id: "b", name: "Chi trưởng", description: null, root_person_id: "ong", color: null, icon: null, display_order: 0 };
  it("a line is the descendants and those they married, not the relatives of these", () => {
    expect([...lineOf("ong", links)].sort()).toEqual(["ba", "cha", "con", "ong"]);
  });
  it("offers those of the line who are in no branch", () => {
    const { branches, without } = summarize([branch], people.map((one) => ({ ...one, branch_id: one.id === "ong" ? "b" : one.id === "con" ? "other" : null })), links);
    expect(branches[0]).toMatchObject({ rootName: "Nguyễn Văn Sơn", members: 1, living: 0, generations: [2, 2], toAdd: ["cha", "ba"] });
    expect(without).toBe(4);
  });
});
