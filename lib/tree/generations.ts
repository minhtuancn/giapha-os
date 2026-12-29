import { CHILD_TYPES, MARRIAGE_TYPES } from "@/lib/kinship/links";
import type { Person, Relationship } from "@/types";
import { defaultRoot } from "./layout";

type Numbered = Pick<Person, "id" | "generation" | "birth_year" | "gender">;
type Link = { type: string; person_a: string; person_b: string };

/**
 * The generation of everybody who is linked to somebody. Numbers that the family
 * entered hold; the others are counted from the nearest of them, or, when there
 * are none, from the ancestor with the most descendants, who is the first.
 * A couple stands in one generation. Who has no links has no number.
 */
export function generationsOf(persons: Numbered[], links: Link[]): Map<string, number> {
  const people = new Map(persons.map((person) => [person.id, person]));
  const steps = new Map<string, Array<[string, number]>>();
  const join = (from: string, to: string, step: number) => {
    steps.set(from, [...(steps.get(from) ?? []), [to, step]]);
    steps.set(to, [...(steps.get(to) ?? []), [from, -step]]);
  };
  const known = links.filter(({ person_a, person_b }) => people.has(person_a) && people.has(person_b));
  for (const { type, person_a, person_b } of known) {
    if (CHILD_TYPES.includes(type)) join(person_a, person_b, 1);
    else if (MARRIAGE_TYPES.includes(type) || type === "sibling" || type === "half_sibling") join(person_a, person_b, 0);
  }

  const found = new Map<string, number>();
  const spread = (from: string[]) => {
    const queue = [...from];
    for (const id of queue) {
      for (const [next, step] of steps.get(id) ?? []) {
        if (found.has(next)) continue;
        found.set(next, found.get(id)! + step);
        queue.push(next);
      }
    }
    return queue;
  };
  const entered = persons.filter(({ generation }) => generation != null);
  for (const { id, generation } of entered) found.set(id, generation!);
  spread(entered.map(({ id }) => id));

  for (const { id } of persons) {
    if (found.has(id) || !steps.has(id)) continue;
    // Everybody who hangs together with this one, then counted anew from their ancestor.
    found.set(id, 0);
    const group = new Set(spread([id]));
    group.forEach((member) => found.delete(member));
    const root = defaultRoot([...group].map((member) => people.get(member)!), known.filter(({ person_a }) => group.has(person_a)) as Relationship[]) ?? id;
    found.set(root, 1);
    spread([root]);
  }
  // Ancestors of a wife may reach further back than the first of the family.
  for (const [id, generation] of found) if (generation < 1) found.delete(id);
  return found;
}

/** The same people with a generation where it can be counted. For showing only: what is counted is not saved. */
export function withGenerations<P extends Numbered>(persons: P[], links: Link[]): P[] {
  if (persons.every(({ generation }) => generation != null)) return persons;
  const generations = generationsOf(persons, links);
  return persons.map((person) => (person.generation == null && generations.has(person.id) ? { ...person, generation: generations.get(person.id)! } : person));
}

/** Walks down the family, eldest child first, and says who comes when and in which line. */
export function familyOrder(
  persons: Array<{ id: string; birth_year: number | null; birth_order?: number | null }>,
  links: Link[],
): Map<string, { order: number; line: number }> {
  const people = new Map(persons.map((person) => [person.id, person]));
  const children = new Map<string, string[]>();
  const spouses = new Map<string, string[]>();
  const withParents = new Set<string>();
  const add = (map: Map<string, string[]>, from: string, to: string) => map.set(from, [...(map.get(from) ?? []), to]);
  for (const { type, person_a, person_b } of links) {
    if (!people.has(person_a) || !people.has(person_b)) continue;
    if (CHILD_TYPES.includes(type)) {
      add(children, person_a, person_b);
      withParents.add(person_b);
    } else if (MARRIAGE_TYPES.includes(type)) {
      add(spouses, person_a, person_b);
      add(spouses, person_b, person_a);
    }
  }
  const byAge = (a: string, b: string) => {
    const [first, second] = [people.get(a), people.get(b)];
    return (first?.birth_order ?? 99) - (second?.birth_order ?? 99) || (first?.birth_year ?? 9999) - (second?.birth_year ?? 9999);
  };
  const reach = (id: string) => {
    const seen = new Set([id]);
    for (const current of seen) for (const child of children.get(current) ?? []) seen.add(child);
    return seen.size;
  };

  const places = new Map<string, { order: number; line: number }>();
  let lines = 0;
  const visit = (id: string, line: number) => {
    if (places.has(id)) return;
    const couple = [id, ...(spouses.get(id) ?? [])].filter((member) => !places.has(member));
    for (const member of couple) places.set(member, { order: places.size, line });
    const below = [...new Set(couple.flatMap((member) => children.get(member) ?? []))].sort(byAge);
    for (const child of below) visit(child, line < 0 && below.length > 1 ? lines++ : line);
  };
  const tops = persons.filter(({ id }) => !withParents.has(id)).map(({ id }) => ({ id, size: reach(id) }));
  tops.sort((a, b) => b.size - a.size || byAge(a.id, b.id));
  for (const { id } of tops) visit(id, -1);
  for (const { id } of persons) visit(id, -1);
  return places;
}
