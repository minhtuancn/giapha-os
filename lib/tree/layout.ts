/** Who stands where in the mind map and the bubble view. Pure arithmetic: no DOM, no React. */
import type { Person, Relationship } from "@/types";
import { CHILD_TYPES } from "@/lib/kinship/links";
import { getFilteredTreeData, type AdjacencyLists, type TreeFilterOptions } from "@/utils/treeHelpers";

export interface TreeNode {
  person: Person;
  spouses: Person[];
  /** Children on screen; empty while the node is collapsed. */
  children: TreeNode[];
  hasChildren: boolean;
  /** 1 for the root of the tree. */
  generation: number;
  /** Everyone below, on screen or not. */
  descendants: number;
  /** Which line this is, counted where the family first divides; -1 before that. Gives the line its colour. */
  branch: number;
}

export interface TreeOptions extends TreeFilterOptions {
  genFrom?: number | null;
  genTo?: number | null;
  /** True when the children of this person are folded away. */
  isCollapsed?: (id: string, generation: number) => boolean;
}

/**
 * The tree below a person, as the filters leave it. A person with two parents
 * in the tree appears once, under the first. More than one top is returned only
 * when the filter leaves out the first generations.
 */
export function buildTree(rootId: string, persons: Map<string, Person>, adj: AdjacencyLists, options: TreeOptions): TreeNode[] {
  const seen = new Set<string>();
  const visit = (id: string, generation: number, branch: number): { nodes: TreeNode[]; count: number } => {
    if (seen.has(id) || !persons.has(id)) return { nodes: [], count: 0 };
    seen.add(id);
    if (options.genTo != null && generation > options.genTo) return { nodes: [], count: 0 };
    const data = getFilteredTreeData(id, persons, adj, options);
    const below = data.children.map((child, index) => visit(child.id, generation + 1, branch < 0 && data.children.length > 1 ? index : branch));
    const children = below.flatMap(({ nodes }) => nodes);
    const count = below.reduce((sum, part) => sum + part.count, 0);
    if (options.genFrom != null && generation < options.genFrom) return { nodes: children, count };
    const node: TreeNode = {
      person: data.person,
      spouses: data.spouses.map(({ person }) => person),
      children: options.isCollapsed?.(id, generation) ? [] : children,
      hasChildren: children.length > 0,
      generation,
      descendants: count,
      branch,
    };
    return { nodes: [node], count: count + 1 };
  };
  return visit(rootId, 1, -1).nodes;
}

/** The person a tree starts from when nobody chose one: the ancestor with the most descendants. */
export function defaultRoot(
  persons: Pick<Person, "id" | "birth_year" | "gender">[],
  links: Pick<Relationship, "type" | "person_a" | "person_b">[],
): string | null {
  const children = new Map<string, string[]>();
  const withParents = new Set<string>();
  for (const { type, person_a, person_b } of links) {
    if (!CHILD_TYPES.includes(type)) continue;
    children.set(person_a, [...(children.get(person_a) ?? []), person_b]);
    withParents.add(person_b);
  }
  const reach = (id: string) => {
    const seen = new Set([id]);
    for (const current of seen) for (const child of children.get(current) ?? []) seen.add(child);
    return seen.size;
  };
  const tops = persons.filter(({ id }) => !withParents.has(id));
  const ranked = (tops.length > 0 ? tops : persons).map((person) => ({ person, size: reach(person.id) }));
  // Of a couple with the same children the line is named after the husband.
  ranked.sort(
    (a, b) =>
      b.size - a.size ||
      Number(b.person.gender === "male") - Number(a.person.gender === "male") ||
      (a.person.birth_year ?? Infinity) - (b.person.birth_year ?? Infinity),
  );
  return ranked[0]?.person.id ?? null;
}

/** 1890 – 1950, 1890, or an empty string. */
export function years(person: Pick<Person, "birth_year" | "death_year">): string {
  if (!person.birth_year && !person.death_year) return "";
  return person.death_year ? `${person.birth_year ?? "?"} – ${person.death_year}` : `${person.birth_year}`;
}

/** Breaks a name into short lines at its spaces. */
export function nameLines(name: string, max: number): string[] {
  const lines: string[] = [];
  for (const word of name.trim().split(/\s+/)) {
    const last = lines.at(-1);
    if (last !== undefined && last.length + word.length + 1 <= max) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines;
}

export interface Box {
  minX: number;
  minY: number;
  width: number;
  height: number;
}

function boxAround(rects: { left: number; right: number; top: number; bottom: number }[], margin: number): Box {
  const minX = Math.min(...rects.map((r) => r.left)) - margin;
  const minY = Math.min(...rects.map((r) => r.top)) - margin;
  return {
    minX,
    minY,
    width: Math.max(...rects.map((r) => r.right)) + margin - minX,
    height: Math.max(...rects.map((r) => r.bottom)) + margin - minY,
  };
}

// ── Mind map ─────────────────────────────────────────────────────────────────

export interface MindNode {
  node: TreeNode;
  /** Centre of the box. */
  x: number;
  y: number;
  width: number;
  height: number;
  side: 1 | -1;
}

export interface MindLayout {
  nodes: MindNode[];
  links: { from: MindNode; to: MindNode }[];
  box: Box;
}

const MIND = { columnGap: 64, rowGap: 14, line: 18, padding: 12, char: 8.4 };

/** Rows of a box: the name, the years, then one row for each spouse. */
export function mindSize(node: TreeNode): { width: number; height: number } {
  const rows = [node.person.full_name, ...node.spouses.map((spouse) => `+ ${spouse.full_name}`)];
  const longest = Math.max(...rows.map((row) => row.length), 9);
  return {
    width: Math.min(300, Math.round(longest * MIND.char + 2 * MIND.padding + 8)),
    height: 2 * MIND.padding + MIND.line * (rows.length + (years(node.person) ? 1 : 0)),
  };
}

/** The root in the middle and its children on both sides, or all on the right for a narrow screen. */
export function mindLayout(tops: TreeNode[], twoSided: boolean): MindLayout {
  const sizes = new Map<TreeNode, { width: number; height: number }>();
  const heights = new Map<TreeNode, number>();
  const measure = (node: TreeNode): number => {
    const size = mindSize(node);
    sizes.set(node, size);
    const below = node.children.reduce((sum, child) => sum + measure(child) + MIND.rowGap, -MIND.rowGap);
    const height = Math.max(size.height, below);
    heights.set(node, height);
    return height;
  };
  tops.forEach(measure);

  const nodes: MindNode[] = [];
  const links: MindLayout["links"] = [];

  /** Places children in one column next to their parent; `edge` is where the column starts. */
  const place = (children: TreeNode[], parent: MindNode | null, side: 1 | -1, edge: number, centre: number) => {
    const total = children.reduce((sum, child) => sum + heights.get(child)! + MIND.rowGap, -MIND.rowGap);
    let top = centre - total / 2;
    for (const child of children) {
      const size = sizes.get(child)!;
      const height = heights.get(child)!;
      const placed: MindNode = { node: child, ...size, x: edge + (side * size.width) / 2, y: top + height / 2, side };
      nodes.push(placed);
      if (parent) links.push({ from: parent, to: placed });
      place(child.children, placed, side, edge + side * (size.width + MIND.columnGap), placed.y);
      top += height + MIND.rowGap;
    }
  };

  if (tops.length === 1) {
    const [root] = tops;
    const size = sizes.get(root)!;
    const centre: MindNode = { node: root, ...size, x: 0, y: 0, side: 1 };
    nodes.push(centre);
    let split = root.children.length;
    if (twoSided && root.children.length > 1) {
      // The first children on the right until half of the height is used.
      const total = root.children.reduce((sum, child) => sum + heights.get(child)!, 0);
      let used = 0;
      split = 0;
      while (split < root.children.length - 1 && (split === 0 || used + heights.get(root.children[split])! / 2 <= total / 2)) {
        used += heights.get(root.children[split])!;
        split += 1;
      }
    }
    const edge = size.width / 2 + MIND.columnGap;
    place(root.children.slice(0, split), centre, 1, edge, 0);
    place(root.children.slice(split), centre, -1, -edge, 0);
  } else {
    place(tops, null, 1, 0, 0);
  }

  const box = boxAround(
    nodes.map(({ x, y, width, height }) => ({ left: x - width / 2, right: x + width / 2, top: y - height / 2, bottom: y + height / 2 })),
    40,
  );
  return { nodes, links, box };
}

// ── Bubbles ──────────────────────────────────────────────────────────────────

export interface Bubble {
  person: Person;
  node: TreeNode;
  spouse: boolean;
  x: number;
  y: number;
  r: number;
}

export interface BubbleLayout {
  bubbles: Bubble[];
  links: { from: Bubble; to: Bubble }[];
  /** One ring for each generation, from the inside out. */
  rings: { generation: number; radius: number }[];
  box: Box;
}

const SPOUSE_RADIUS = 34;
const RING = 170;

/** A person with more descendants gets a larger bubble. */
export function bubbleRadius(node: TreeNode): number {
  return Math.min(64, 40 + 4 * Math.sqrt(node.descendants));
}

/** The root in the middle, one ring for each generation, and every line in its own sector. */
export function bubbleLayout(tops: TreeNode[]): BubbleLayout {
  const single = tops.length === 1;
  /** Ring 0 is the centre, which holds one person at most. */
  const ringOf = (depth: number) => (single ? depth : depth + 1);
  const size = (node: TreeNode) => 2 * bubbleRadius(node) + node.spouses.length * 2 * SPOUSE_RADIUS + 14;

  // How wide a sector each line needs when the rings are RING apart.
  const angles = new Map<TreeNode, number>();
  const measure = (node: TreeNode, depth: number): number => {
    const ring = ringOf(depth);
    const below = node.children.reduce((sum, child) => sum + measure(child, depth + 1), 0);
    const angle = Math.max(ring === 0 ? 0 : size(node) / (ring * RING), below);
    angles.set(node, angle);
    return angle;
  };
  const total = tops.reduce((sum, node) => sum + measure(node, 0), 0);
  const full = 2 * Math.PI;
  const ring = RING * Math.max(1, total / full);
  const stretch = total > 0 ? full / total : 1;

  const bubbles: Bubble[] = [];
  const links: BubbleLayout["links"] = [];
  let deepest = 0;

  const place = (node: TreeNode, depth: number, start: number, parent: Bubble | null) => {
    const span = angles.get(node)! * stretch;
    const angle = start + span / 2 - Math.PI / 2;
    const radius = ringOf(depth) * ring;
    deepest = Math.max(deepest, depth);
    // The couple lies along the ring, the person first.
    const alongX = ringOf(depth) === 0 ? 1 : -Math.sin(angle);
    const alongY = ringOf(depth) === 0 ? 0 : Math.cos(angle);
    const r = bubbleRadius(node);
    let offset = -node.spouses.length * SPOUSE_RADIUS;
    const at = (shift: number) => ({ x: radius * Math.cos(angle) + alongX * shift, y: radius * Math.sin(angle) + alongY * shift });
    const own: Bubble = { person: node.person, node, spouse: false, r, ...at(offset) };
    bubbles.push(own);
    offset += r;
    for (const spouse of node.spouses) {
      bubbles.push({ person: spouse, node, spouse: true, r: SPOUSE_RADIUS, ...at(offset + SPOUSE_RADIUS) });
      offset += 2 * SPOUSE_RADIUS;
    }
    if (parent) links.push({ from: parent, to: own });

    const below = node.children.reduce((sum, child) => sum + angles.get(child)! * stretch, 0);
    let next = start + (span - below) / 2;
    for (const child of node.children) {
      place(child, depth + 1, next, own);
      next += angles.get(child)! * stretch;
    }
  };
  let start = 0;
  for (const top of tops) {
    place(top, 0, start, null);
    start += angles.get(top)! * stretch;
  }

  const first = tops[0]?.generation ?? 1;
  const rings = Array.from({ length: deepest + 1 }, (_, depth) => ({ generation: first + depth, radius: ringOf(depth) * ring })).filter(
    ({ radius }) => radius > 0,
  );
  return {
    bubbles,
    links,
    rings,
    box: boxAround(bubbles.map(({ x, y, r }) => ({ left: x - r, right: x + r, top: y - r, bottom: y + r })), 40),
  };
}
