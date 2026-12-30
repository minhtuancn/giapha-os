import { CHILD_TYPES, MARRIAGE_TYPES } from "@/lib/kinship/links";

type Link = { type: string; person_a: string; person_b: string };
export type BranchPerson = { id: string; full_name: string; birth_year: number | null; is_deceased: boolean | null; branch_id: string | null; generation: number | null };
export type BranchRow = { id: string; name: string; description: string | null; root_person_id: string | null; color: string | null; icon: string | null; display_order: number };

/** The person, everybody who descends from them, and those they married; not the other relatives of the latter. */
export function lineOf(rootId: string, links: Link[]): Set<string> {
  const children = new Map<string, string[]>();
  for (const { type, person_a, person_b } of links) {
    if (CHILD_TYPES.includes(type)) children.set(person_a, [...(children.get(person_a) ?? []), person_b]);
  }
  const blood = new Set([rootId]);
  for (const id of blood) for (const child of children.get(id) ?? []) blood.add(child);
  const line = new Set(blood);
  for (const { type, person_a, person_b } of links) {
    if (!MARRIAGE_TYPES.includes(type)) continue;
    if (blood.has(person_a)) line.add(person_b);
    if (blood.has(person_b)) line.add(person_a);
  }
  return line;
}

export interface BranchSummary extends BranchRow {
  rootName: string | null;
  members: number;
  living: number;
  /** The first and the last generation in it, where they are known. */
  generations: [number, number] | null;
  /** Of the line of its first person, those who are in no branch yet. */
  toAdd: string[];
}

export function summarize(branches: BranchRow[], persons: BranchPerson[], links: Link[]): { branches: BranchSummary[]; without: number } {
  const people = new Map(persons.map((person) => [person.id, person]));
  return {
    without: persons.filter(({ branch_id }) => !branch_id).length,
    branches: branches.map((branch) => {
      const members = persons.filter(({ branch_id }) => branch_id === branch.id);
      const generations = members.flatMap(({ generation }) => generation ?? []);
      const root = branch.root_person_id ? people.get(branch.root_person_id) : undefined;
      return {
        ...branch,
        rootName: root?.full_name ?? null,
        members: members.length,
        living: members.filter(({ is_deceased }) => !is_deceased).length,
        generations: generations.length ? [Math.min(...generations), Math.max(...generations)] : null,
        toAdd: root ? [...lineOf(root.id, links)].filter((id) => people.has(id) && !people.get(id)!.branch_id) : [],
      };
    }),
  };
}
