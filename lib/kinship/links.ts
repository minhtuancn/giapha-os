/** Who is linked to whom, and who may be linked, for the page that links relatives. */

export interface LinkPerson {
  id: string;
  full_name: string;
  gender: string;
  birth_year: number | null;
  death_year: number | null;
}

export interface Link {
  id: string;
  type: string;
  person_a: string;
  person_b: string;
  marriage_order?: number | null;
}

export type Role = "father" | "mother" | "spouse" | "child";

export const CHILD_TYPES = ["biological_child", "adopted_child", "parent_child"];
export const MARRIAGE_TYPES = ["marriage", "spouse"];

/** A relative and the link that makes them one. */
export interface Relative {
  person: LinkPerson;
  linkId: string;
}

export interface Relatives {
  parents: Relative[];
  spouses: Relative[];
  children: Relative[];
}

/** Everyone reached from a person by following links in one direction. */
function reach(from: string, next: Map<string, string[]>): Set<string> {
  const seen = new Set<string>();
  const queue = [from];
  for (let id = queue.pop(); id !== undefined; id = queue.pop()) {
    for (const other of next.get(id) ?? []) {
      if (!seen.has(other)) {
        seen.add(other);
        queue.push(other);
      }
    }
  }
  return seen;
}

function push(map: Map<string, string[]>, key: string, value: string) {
  map.set(key, [...(map.get(key) ?? []), value]);
}

/** True when making `parent` a parent of `child` would make someone their own ancestor. */
export function makesLoop(parent: string, child: string, links: Pick<Link, "type" | "person_a" | "person_b">[]): boolean {
  if (parent === child) return true;
  const children = new Map<string, string[]>();
  for (const link of links) {
    if (CHILD_TYPES.includes(link.type)) push(children, link.person_a, link.person_b);
  }
  return reach(child, children).has(parent);
}

export function relativesOf(id: string, persons: LinkPerson[], links: Link[]): Relatives {
  const byId = new Map(persons.map((person) => [person.id, person]));
  const found: Relatives = { parents: [], spouses: [], children: [] };
  for (const link of links) {
    const other = link.person_a === id ? link.person_b : link.person_b === id ? link.person_a : null;
    const person = other && byId.get(other);
    if (!person) continue;
    const relative = { person, linkId: link.id };
    if (MARRIAGE_TYPES.includes(link.type)) found.spouses.push(relative);
    else if (CHILD_TYPES.includes(link.type)) (link.person_a === id ? found.children : found.parents).push(relative);
  }
  found.children.sort((a, b) => byBirth(a.person, b.person));
  return found;
}

/** People without any parent, spouse or child, and people without parents. */
export function missingLinks(persons: LinkPerson[], links: Link[]) {
  const linked = new Set<string>();
  const withParents = new Set<string>();
  for (const { type, person_a, person_b } of links) {
    const parent = CHILD_TYPES.includes(type);
    if (!parent && !MARRIAGE_TYPES.includes(type)) continue;
    linked.add(person_a).add(person_b);
    if (parent) withParents.add(person_b);
  }
  return {
    alone: persons.filter(({ id }) => !linked.has(id)),
    withoutParents: persons.filter(({ id }) => !withParents.has(id)),
  };
}

function byBirth(a: LinkPerson, b: LinkPerson) {
  return (a.birth_year ?? Infinity) - (b.birth_year ?? Infinity) || a.full_name.localeCompare(b.full_name, "vi");
}

export interface Candidate {
  person: LinkPerson;
  /** Years between them, null when a birth year is unknown. Positive: older than the person. */
  olderBy: number | null;
  /** The ages rule nothing out; false goes to the end of the list. */
  plausible: boolean;
  /** Already in this family unit: the spouse of the other parent, or a child of the spouse. */
  close: boolean;
}

/**
 * People who may take a role next to a person, the most fitting first. Only
 * the order is a guess: people who cannot take the role are left out, the
 * others all stay in the list.
 */
export function candidates(role: Role, person: LinkPerson, persons: LinkPerson[], links: Link[]): Candidate[] {
  const own = relativesOf(person.id, persons, links);
  const parentsOf = new Map<string, string[]>();
  const childrenOf = new Map<string, string[]>();
  const married = new Map<string, string[]>();
  for (const link of links) {
    if (CHILD_TYPES.includes(link.type)) {
      push(parentsOf, link.person_b, link.person_a);
      push(childrenOf, link.person_a, link.person_b);
    } else if (MARRIAGE_TYPES.includes(link.type)) {
      push(married, link.person_a, link.person_b);
      push(married, link.person_b, link.person_a);
    }
  }
  const genderOf = new Map(persons.map(({ id, gender }) => [id, gender]));

  const ancestors = reach(person.id, parentsOf);
  const descendants = reach(person.id, childrenOf);
  const taken = new Set([person.id, ...[...own.parents, ...own.spouses, ...own.children].map((r) => r.person.id)]);
  const close = new Set(
    role === "child"
      ? own.spouses.flatMap((r) => childrenOf.get(r.person.id) ?? [])
      : role === "spouse"
        ? own.children.flatMap((r) => parentsOf.get(r.person.id) ?? [])
        : own.parents.flatMap((r) => married.get(r.person.id) ?? []),
  );

  const allowed = (other: LinkPerson) => {
    if (taken.has(other.id)) return false;
    switch (role) {
      case "father":
        return other.gender !== "female" && !descendants.has(other.id);
      case "mother":
        return other.gender !== "male" && !descendants.has(other.id);
      case "spouse":
        return (other.gender !== person.gender || person.gender === "other")
          && !ancestors.has(other.id) && !descendants.has(other.id);
      case "child": {
        const parents = parentsOf.get(other.id) ?? [];
        return !ancestors.has(other.id) && parents.length < 2
          && (person.gender === "other" || !parents.some((id) => genderOf.get(id) === person.gender));
      }
    }
  };

  return persons
    .filter(allowed)
    .map((other) => {
      const olderBy = person.birth_year && other.birth_year ? person.birth_year - other.birth_year : null;
      const gap = olderBy === null ? null : role === "child" ? -olderBy : olderBy;
      const plausible = gap === null || (role === "spouse" ? Math.abs(gap) <= 30 : gap >= 14 && gap <= 70);
      return { person: other, olderBy, plausible, close: close.has(other.id) };
    })
    .sort(
      (a, b) =>
        Number(b.close) - Number(a.close) ||
        Number(b.plausible) - Number(a.plausible) ||
        Number(a.olderBy === null) - Number(b.olderBy === null) ||
        // Children read best by age, the others by how near they are in age.
        (role === "child" ? 0 : Math.abs(a.olderBy ?? 0) - Math.abs(b.olderBy ?? 0)) ||
        byBirth(a.person, b.person),
    );
}

/** For searching names typed without accents. */
export function plainText(text: string): string {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase().trim();
}
