import { CHILD_TYPES } from "@/lib/kinship/links";
import type { Person, Relationship } from "@/types";

/** One column of a chart: its name and a value for each series, in their order. */
export interface Column {
  label: string;
  values: number[];
}

const GENDERS = ["male", "female", "other"] as const;
const byGender = (people: Person[]) => GENDERS.map((gender) => people.filter((person) => person.gender === gender).length);
const tenYears = (year: number) => Math.floor(year / 10) * 10;
/** More decades than these are put together, or the columns become too narrow to read. */
const MOST_DECADES = 20;
const AGES = [[0, 9], [10, 19], [20, 29], [30, 39], [40, 49], [50, 59], [60, 69], [70, 79], [80, Infinity]] as const;

const groupBy = <T>(list: T[], keyOf: (item: T) => number | null | undefined) => {
  const groups = new Map<number, T[]>();
  for (const item of list) {
    const key = keyOf(item);
    if (key != null) groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  return [...groups].sort(([a], [b]) => a - b);
};
const mean = (numbers: number[]) => Math.round((numbers.reduce((sum, value) => sum + value, 0) / numbers.length) * 10) / 10;

/** What the charts of a family draw. `people` are those counted; children are looked up among all links. */
export function chartsOf(people: Person[], links: Relationship[], year: number) {
  const inside = new Set(people.map(({ id }) => id));
  const children = new Map<string, number>();
  for (const { type, person_a } of links) if (CHILD_TYPES.includes(type) && inside.has(person_a)) children.set(person_a, (children.get(person_a) ?? 0) + 1);

  const living = people.filter((person) => !person.is_deceased && person.birth_year && person.birth_year <= year);
  const lived = people.flatMap((person) => {
    const span = person.is_deceased && person.birth_year && person.death_year ? person.death_year - person.birth_year : -1;
    return span >= 0 && span <= 120 ? [{ person, span }] : [];
  });

  const born = people.filter((person) => person.birth_year && person.birth_year >= 1000);
  const died = people.filter((person) => person.death_year && person.death_year >= 1000);
  const years = [...born.map((person) => person.birth_year!), ...died.map((person) => person.death_year!)].map(tenYears);
  const decades: Column[] = [];
  if (years.length) {
    const last = Math.max(...years);
    const first = Math.max(Math.min(...years), last - (MOST_DECADES - 1) * 10);
    // Those before the first column are few and far apart: they are counted with it.
    const place = (at: number) => Math.max(tenYears(at), first);
    for (let decade = first; decade <= last; decade += 10) {
      decades.push({
        label: String(decade),
        values: [born.filter((person) => place(person.birth_year!) === decade).length, died.filter((person) => place(person.death_year!) === decade).length],
      });
    }
  }

  const givenNames = new Map<string, number>();
  for (const { full_name } of people) {
    const name = full_name.trim().split(/\s+/).at(-1);
    if (name && /^\p{L}+$/u.test(name)) givenNames.set(name, (givenNames.get(name) ?? 0) + 1);
  }

  return {
    generations: groupBy(people, ({ generation }) => generation).map(([generation, members]) => ({ generation, values: byGender(members) })),
    ages: AGES.map(([from, to]) => ({
      label: to === Infinity ? `${from}+` : `${from}–${to}`,
      values: byGender(living.filter((person) => year - person.birth_year! >= from && year - person.birth_year! <= to)),
    })),
    decades,
    earlierIncluded: years.some((decade) => decades.length > 0 && decade < Number(decades[0].label)),
    lifespans: groupBy(lived, ({ person }) => person.generation).map(([generation, group]) => ({ generation, average: mean(group.map(({ span }) => span)), people: group.length })),
    childrenPerParent: groupBy(people.filter(({ id }) => children.has(id)), ({ generation }) => generation).map(([generation, parents]) => ({ generation, average: mean(parents.map(({ id }) => children.get(id)!)), people: parents.length })),
    memorialMonths: Array.from({ length: 12 }, (_, index) => people.filter((person) => person.is_deceased && person.lunar_death_month === index + 1).length),
    names: [...givenNames].filter(([, count]) => count > 1).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "vi")).slice(0, 10).map(([label, count]) => ({ label, count })),
    averageAge: living.length ? mean(living.map((person) => year - person.birth_year!)) : null,
  };
}
