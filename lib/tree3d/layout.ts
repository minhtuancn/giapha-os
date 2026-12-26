import type { Person, Relationship } from "@/types";
import { buildAdjacencyLists } from "@/utils/treeHelpers";

export interface TreeNode3D {
  person: Person;
  spouses: Person[];
  /** Generations below the root. */
  depth: number;
  position: [number, number, number];
  parentId: string | null;
}

export interface TreeLayout3D {
  nodes: TreeNode3D[];
  /** Radius of each generation's ring. */
  rings: number[];
  /** Descendants left out because the tree is too large to draw. */
  hidden: number;
}

export const LEVEL_HEIGHT = 3;
/** Room a member takes on their ring. */
const SPACE = 3.8;
const MIN_RADIUS = 4;
export const MAX_NODES = 500;

interface Entry {
  person: Person;
  parent: Entry | null;
  angle: number;
}

/** Generations from the root down; the youngest are left out of a tree that is too large. */
function generations(root: Person, childrenOf: Map<string, Person[]>, limit: number) {
  const seen = new Set([root.id]);
  const levels: Entry[][] = [[{ person: root, parent: null, angle: 0 }]];
  let drawn = 1;
  let hidden = 0;
  for (let level = levels[0]; level.length > 0; ) {
    const next: Entry[] = [];
    for (const parent of level) {
      for (const child of childrenOf.get(parent.person.id) ?? []) {
        if (seen.has(child.id)) continue;
        seen.add(child.id);
        next.push({ person: child, parent, angle: 0 });
      }
    }
    if (next.length > 0) {
      const shown = next.slice(0, Math.max(0, limit - drawn));
      drawn += shown.length;
      hidden += next.length - shown.length;
      if (shown.length > 0) levels.push(shown);
    }
    level = next;
  }
  return { levels, hidden };
}

/**
 * Places a family like a real tree: the ancestor at the foot, each generation
 * on a ring above. Members spread evenly over their ring, in the order of their
 * parents, and the ring is turned to bring them as near to their parents as it can.
 */
export function layoutTree3D(root: Person, persons: Map<string, Person>, relationships: Relationship[], limit = MAX_NODES): TreeLayout3D {
  const { childrenByPersonId, spousesByPersonId } = buildAdjacencyLists(relationships, persons);
  const { levels, hidden } = generations(root, childrenByPersonId, limit);

  const rings = levels.map(({ length }) => (length === 1 ? 0 : Math.max(MIN_RADIUS, (length * SPACE) / (2 * Math.PI))));
  const nodes = levels.flatMap((level, depth) => {
    const step = (2 * Math.PI) / level.length;
    let x = 0;
    let y = 0;
    level.forEach((entry, index) => {
      const offset = (entry.parent?.angle ?? 0) - index * step;
      x += Math.cos(offset);
      y += Math.sin(offset);
    });
    const turn = Math.atan2(y, x);

    return level.map((entry, index): TreeNode3D => {
      entry.angle = index * step + turn;
      return {
        person: entry.person,
        spouses: (spousesByPersonId.get(entry.person.id) ?? []).map(({ person }) => person),
        depth,
        position: [Math.sin(entry.angle) * rings[depth], depth * LEVEL_HEIGHT, Math.cos(entry.angle) * rings[depth]],
        parentId: entry.parent?.person.id ?? null,
      };
    });
  });

  return { nodes, rings, hidden };
}
