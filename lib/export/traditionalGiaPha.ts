/**
 * Traditional Gia Phả PDF layout engine
 *
 * Generates a traditional Vietnamese genealogical tree layout in PDF format,
 * showing the hierarchical structure with numbered generations, names,
 * spouse relationships, and parent-child connections.
 *
 * The layout uses a top-down tree structure with indentation to represent
 * generations, and special characters to show relationships:
 *
 *   1. [Tổ 1] ─┬─ [Vợ Tổ 1]
 *              ├─ [Cụ 1] ─┬─ [Vợ Cụ 1]
 *              │           ├─ [Cháu 1]
 *              │           └─ [Cháu 2]
 *              └─ [Cụ 2]
 */

import type { Person, Relationship } from "@/types";

export interface TreeNode {
  person: Person;
  spouse?: Person;
  children: TreeNode[];
  birthOrder: number;
}

/**
 * Build a tree structure from flat person + relationship arrays.
 * Roots are persons with no parent relationships.
 */
export function buildTree(
  persons: Person[],
  relationships: Relationship[],
): TreeNode[] {
  // Build children map: parentId → children[]
  const childrenMap = new Map<string, string[]>();
  const spouseMap = new Map<string, string[]>();

  for (const r of relationships) {
    if (r.type === "biological_child" || r.type === "adopted_child" || r.type === "parent_child") {
      const children = childrenMap.get(r.person_a) ?? [];
      children.push(r.person_b);
      childrenMap.set(r.person_a, children);
    } else if (r.type === "marriage" || r.type === "spouse") {
      const a = spouseMap.get(r.person_a) ?? [];
      a.push(r.person_b);
      spouseMap.set(r.person_a, a);
      const b = spouseMap.get(r.person_b) ?? [];
      b.push(r.person_a);
      spouseMap.set(r.person_b, b);
    }
  }

  // Find roots (persons who are never a child in any relationship)
  const childIds = new Set<string>();
  for (const children of childrenMap.values()) {
    children.forEach((c) => childIds.add(c));
  }

  const personMap = new Map(persons.map((p) => [p.id, p]));

  // Initial roots = persons with no parent relationship
  const seeds = persons.filter((p) => !childIds.has(p.id));

  // Dedupe married couples: if both spouses are roots (no parent), keep only one
  // to avoid the same couple appearing as two separate trees.
  const seedIds = new Set(seeds.map((s) => s.id));
  const dedupeSkip = new Set<string>();
  for (const seed of seeds) {
    // If already claimed as a spouse of another seed, skip this one
    if (dedupeSkip.has(seed.id)) continue;
    for (const sid of spouseMap.get(seed.id) ?? []) {
      if (seedIds.has(sid) && !dedupeSkip.has(sid)) {
        // Skip the spouse (they'll appear as the spouse node under the kept root)
        dedupeSkip.add(sid);
      }
    }
  }
  const roots = seeds.filter((s) => !dedupeSkip.has(s.id));

  // Sort roots by generation (lowest = oldest ancestor first), then birth year
  roots.sort((a, b) => {
    const genDiff = (a.generation ?? 99) - (b.generation ?? 99);
    if (genDiff !== 0) return genDiff;
    return (a.birth_year ?? 9999) - (b.birth_year ?? 9999);
  });

  // Sort children by birth_order, then birth_year
  const sortByOrder = (ids: string[]) => {
    return ids.sort((aId, bId) => {
      const a = personMap.get(aId);
      const b = personMap.get(bId);
      const aOrder = a?.birth_order ?? 99;
      const bOrder = b?.birth_order ?? 99;
      if (aOrder !== bOrder) return aOrder - bOrder;
      return (a?.birth_year ?? 9999) - (b?.birth_year ?? 9999);
    });
  };

  const visited = new Set<string>();

  function buildNode(personId: string): TreeNode | null {
    if (visited.has(personId)) return null;
    visited.add(personId);

    const person = personMap.get(personId);
    if (!person) return null;

    // Find primary spouse (first marriage partner in the list)
    const spouseIds = spouseMap.get(personId) ?? [];
    const spouse = spouseIds.length > 0 ? personMap.get(spouseIds[0]) : undefined;

    // Build children (from this person and spouse)
    const childIds = new Set<string>();
    for (const cid of childrenMap.get(personId) ?? []) childIds.add(cid);
    if (spouse) {
      for (const cid of childrenMap.get(spouse.id) ?? []) childIds.add(cid);
    }

    const sortedChildIds = sortByOrder(Array.from(childIds));
    const children = sortedChildIds
      .map((cid) => buildNode(cid))
      .filter((n): n is TreeNode => n !== null);

    return {
      person,
      spouse,
      children,
      birthOrder: person.birth_order ?? 0,
    };
  }

  return roots.map((r) => buildNode(r.id)).filter((n): n is TreeNode => n !== null);
}

/**
 * Count total nodes in a tree (person + spouse + all descendants)
 */
export function countNodes(roots: TreeNode[]): number {
  let count = 0;
  function visit(node: TreeNode) {
    count += 1; // person
    if (node.spouse) count += 1; // spouse
    node.children.forEach(visit);
  }
  roots.forEach(visit);
  return count;
}

/**
 * Render a tree node as a text line with tree connectors.
 *
 * Returns an array of { text, indent } pairs, one per line.
 */
export function renderTreeText(
  roots: TreeNode[],
  formatName: (p: Person) => string = defaultFormatName,
): Array<{ text: string; indent: number }> {
  const lines: Array<{ text: string; indent: number }> = [];

  function visit(node: TreeNode, prefix: string, isLast: boolean, isRoot: boolean) {
    const connector = isRoot ? "" : isLast ? "└─ " : "├─ ";
    const nameStr = formatName(node.person);
    const spouseStr = node.spouse ? ` ─┬─ ${formatName(node.spouse)}` : "";

    lines.push({
      text: `${prefix}${connector}${nameStr}${spouseStr}`,
      indent: 0,
    });

    const childPrefix = isRoot ? "" : prefix + (isLast ? "   " : "│  ");

    // If there's a spouse but only the spouse has children, add a separate line
    if (node.spouse && node.children.length > 0) {
      // Children belong to the couple, shown under the couple
      for (let i = 0; i < node.children.length; i++) {
        const child = node.children[i];
        const childIsLast = i === node.children.length - 1;
        visit(child, childPrefix, childIsLast, false);
      }
    } else if (!node.spouse && node.children.length > 0) {
      // Single parent children
      for (let i = 0; i < node.children.length; i++) {
        const child = node.children[i];
        const childIsLast = i === node.children.length - 1;
        visit(child, childPrefix, childIsLast, false);
      }
    }
  }

  roots.forEach((root, i) => {
    visit(root, "", i === roots.length - 1, true);
  });

  return lines;
}

/**
 * Default name formatter: "FullName (BirthYear–DeathYear)"
 */
function defaultFormatName(p: Person): string {
  let str = p.full_name;
  const birthYear = p.birth_year;
  const deathYear = p.death_year;
  if (birthYear || deathYear) {
    const years = `${birthYear ?? "?"}–${p.is_deceased ? (deathYear ?? "?") : ""}`;
    str += ` (${years})`;
  }
  return str;
}

/**
 * Split tree text lines into pages, each with maxLines per page.
 */
export function paginateLines(
  lines: Array<{ text: string; indent: number }>,
  maxLinesPerPage: number,
): Array<Array<{ text: string; indent: number }>> {
  const pages: Array<Array<{ text: string; indent: number }>> = [];
  for (let i = 0; i < lines.length; i += maxLinesPerPage) {
    pages.push(lines.slice(i, i + maxLinesPerPage));
  }
  return pages.length > 0 ? pages : [[]];
}
