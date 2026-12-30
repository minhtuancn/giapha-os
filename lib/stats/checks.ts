import { CHILD_TYPES } from "@/lib/kinship/links";
import type { Person, Relationship } from "@/types";
import { toPlain } from "@/utils/plain";

/** Something in the records that cannot be right, or is worth a look. `key` is a message under `stats.checks`. */
export interface Finding {
  key: "childBeforeParent" | "youngParent" | "deathBeforeBirth" | "veryOld" | "inFuture";
  /** Whose record to open. */
  personId: string;
  values: Record<string, string | number>;
}

const YOUNGEST_PARENT = 13;
const OLDEST = 110;
/** Ages by the count of the elders, at which a family gives a party. */
export const HONOURED = [70, 75, 80, 85, 90, 95, 100];

export function findingsOf(people: Person[], links: Relationship[], year: number): Finding[] {
  const inside = new Map(people.map((person) => [person.id, person]));
  const found: Finding[] = [];
  for (const { id, full_name: name, birth_year: birth, death_year: death, is_deceased } of people) {
    if ((birth && birth > year) || (death && death > year)) found.push({ key: "inFuture", personId: id, values: { name } });
    if (birth && death && death < birth) found.push({ key: "deathBeforeBirth", personId: id, values: { name, birth: String(birth), death: String(death) } });
    if (birth && !is_deceased && year - birth > OLDEST) found.push({ key: "veryOld", personId: id, values: { name, age: year - birth } });
  }
  for (const { type, person_a, person_b } of links) {
    if (!CHILD_TYPES.includes(type)) continue;
    const [parent, child] = [inside.get(person_a), inside.get(person_b)];
    if (!parent?.birth_year || !child?.birth_year) continue;
    const age = child.birth_year - parent.birth_year;
    const values = { child: child.full_name, parent: parent.full_name, age: Math.max(age, 0) };
    if (age <= 0) found.push({ key: "childBeforeParent", personId: child.id, values });
    else if (age < YOUNGEST_PARENT && type !== "adopted_child") found.push({ key: "youngParent", personId: child.id, values });
  }
  return found;
}

/** Who reaches an honoured age in the year, the oldest first; counted as the elders do, one at birth. */
export function honouredIn(people: Person[], year: number): Array<{ person: Person; age: number }> {
  return people
    .filter((person) => !person.is_deceased && person.birth_year)
    .map((person) => ({ person, age: year - person.birth_year! + 1 }))
    .filter(({ age }) => HONOURED.includes(age))
    .sort((a, b) => b.age - a.age);
}

const givenName = (person: Pick<Person, "full_name">) => person.full_name.trim().split(/\s+/).at(-1) ?? "";

/** The ancestors of `parentIds`, they included, whose given name is that of `fullName`: many families avoid it for a child. */
export function sameNameAbove<P extends Pick<Person, "id" | "full_name">>(fullName: string, parentIds: string[], people: P[], links: Array<{ type: string; person_a: string; person_b: string }>): P[] {
  const name = toPlainMarks(givenName({ full_name: fullName }));
  if (!name || fullName.trim().split(/\s+/).length < 2) return [];
  const parents = new Map<string, string[]>();
  for (const { type, person_a, person_b } of links) if (CHILD_TYPES.includes(type)) parents.set(person_b, [...(parents.get(person_b) ?? []), person_a]);
  const above = new Set(parentIds);
  for (const id of above) for (const parent of parents.get(id) ?? []) above.add(parent);
  return people.filter((person) => above.has(person.id) && toPlainMarks(givenName(person)) === name);
}

/** Case and the place of the tone do not matter; the tone itself does: Hòa and Hoà are one name, Hoa is another. */
const toPlainMarks = (name: string) => {
  const parts = name.toLowerCase().normalize("NFD");
  const tone = parts.match(/[\u0300\u0301\u0303\u0309\u0323]/)?.[0] ?? "";
  return toPlain(name) ? parts.replace(/[\u0300\u0301\u0303\u0309\u0323]/g, "") + tone : "";
};
