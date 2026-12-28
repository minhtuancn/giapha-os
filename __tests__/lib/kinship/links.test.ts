import { candidates, makesLoop, missingLinks, plainText, relativesOf, type Link, type LinkPerson } from "@/lib/kinship/links";

const person = (id: string, gender: string, birth_year: number | null): LinkPerson =>
  ({ id, full_name: id, gender, birth_year, death_year: null });
const link = (type: string, person_a: string, person_b: string): Link =>
  ({ id: `${person_a}-${person_b}`, type, person_a, person_b });

const grandpa = person("grandpa", "male", 1930);
const grandma = person("grandma", "female", 1935);
const father = person("father", "male", 1960);
const mother = person("mother", "female", 1962);
const son = person("son", "male", 1990);
const daughter = person("daughter", "female", 1995);
const unknown = person("unknown", "male", null);
const everyone = [grandpa, grandma, father, mother, son, daughter, unknown];
const ids = (list: { person: LinkPerson }[]) => list.map((c) => c.person.id);

describe("makesLoop", () => {
  const chain = [link("biological_child", "grandpa", "father"), link("adopted_child", "father", "son")];
  it("finds a loop at any depth, and only a loop", () => {
    expect(makesLoop("son", "grandpa", chain)).toBe(true);
    expect(makesLoop("father", "grandpa", chain)).toBe(true);
    expect(makesLoop("son", "son", chain)).toBe(true);
    expect(makesLoop("grandpa", "son", chain)).toBe(false);
    expect(makesLoop("mother", "son", chain)).toBe(false);
  });
  it("ends when the data already holds a loop", () => {
    expect(makesLoop("x", "a", [link("biological_child", "a", "b"), link("biological_child", "b", "a")])).toBe(false);
  });
});

it("counts only parents, spouses and children as links", () => {
  const { alone, withoutParents } = missingLinks(everyone, [
    link("marriage", "father", "mother"),
    link("biological_child", "father", "son"),
    link("godparent", "grandpa", "son"),
  ]);
  expect(alone.map((p) => p.id)).toEqual(["grandpa", "grandma", "daughter", "unknown"]);
  expect(withoutParents.map((p) => p.id)).not.toContain("son");
  expect(withoutParents.map((p) => p.id)).toContain("father");
});

it("reads the relatives of a person from both ends of a link", () => {
  const links = [link("marriage", "mother", "father"), link("biological_child", "father", "daughter"), link("biological_child", "father", "son"), link("biological_child", "grandpa", "father")];
  const found = relativesOf("father", everyone, links);
  expect(ids(found.spouses)).toEqual(["mother"]);
  expect(ids(found.children)).toEqual(["son", "daughter"]);
  expect(ids(found.parents)).toEqual(["grandpa"]);
});

describe("candidates", () => {
  it("puts parents of a fitting age first and keeps the rest", () => {
    const list = candidates("father", son, everyone, []);
    expect(ids(list)).toEqual(["father", "grandpa", "unknown"]);
    expect(list[0]).toMatchObject({ olderBy: 30, plausible: true });
    expect(candidates("father", father, everyone, []).find((c) => c.person === son)?.plausible).toBe(false);
  });

  it("offers the spouse of one parent as the other", () => {
    const list = candidates("mother", son, everyone, [link("biological_child", "father", "son"), link("marriage", "father", "grandma")]);
    expect(list[0]).toMatchObject({ person: grandma, close: true });
  });

  it("never offers a descendant as a parent or an ancestor as a child", () => {
    const links = [link("biological_child", "grandpa", "father"), link("biological_child", "father", "son")];
    expect(ids(candidates("father", grandpa, everyone, links))).toEqual(["unknown"]);
    expect(ids(candidates("child", son, everyone, links))).not.toContain("grandpa");
    expect(ids(candidates("spouse", grandma, everyone, links))).toContain("grandpa");
  });

  it("leaves out children who already have a parent of that gender", () => {
    const links = [link("biological_child", "father", "son")];
    expect(ids(candidates("child", unknown, everyone, links))).not.toContain("son");
    expect(ids(candidates("child", mother, everyone, links))).toContain("son");
  });
});

it("ignores accents when searching", () => {
  expect(plainText(" Đoàn Thị Ánh ")).toBe("doan thi anh");
});
