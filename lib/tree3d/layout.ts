import type { Person, Relationship } from "@/types";
import { CHILD_TYPES } from "@/lib/kinship/links";
import { buildAdjacencyLists, getFilteredTreeData } from "@/utils/treeHelpers";
import type { TreeOptions } from "@/lib/tree/layout";

export type Point = [number, number, number];

export interface TreeNode3D {
  person: Person;
  spouses: Person[];
  /** Generations below the root. */
  depth: number;
  position: Point;
  parentId: string | null;
  /** Year of birth, or the likely one when it is unknown. */
  year: number;
  /** From when the spouses are shown: the first child, or twenty years of age. */
  spouseYear: number;
  /** The member and all descendants drawn: how heavy this branch is. */
  weight: number;
  /** In a generation before the first one asked for: only the wood is drawn. */
  bare: boolean;
}

/** Who to leave out, as in the other views of the tree. Generation 1 is the root. */
export type Filters3D = Partial<Omit<TreeOptions, "isCollapsed">>;

/** A piece of wood; it grows from `start` to `end` between two years. */
export interface Limb {
  id: string;
  /** Whose branch begins here; none for the part of the trunk that several share. */
  personId: string | null;
  start: Point;
  bend: Point;
  end: Point;
  startRadius: number;
  endRadius: number;
  fromYear: number;
  toYear: number;
}

export interface TreeLayout3D {
  nodes: TreeNode3D[];
  limbs: Limb[];
  /** Years to write beside the tree; none when hardly any birth year is known. */
  marks: { year: number; height: number }[];
  height: number;
  /** How far the crown reaches from the trunk. */
  radius: number;
  firstYear: number;
  lastYear: number;
  /** Descendants left out because the tree is too large to draw. */
  hidden: number;
}

/** Height the tree gains with each generation. */
export const LEVEL_HEIGHT = 4;
export const MAX_NODES = 500;
/** Years between a parent and a child when nothing better is known. */
const GENERATION_YEARS = 25;
/** The least a child stands above the parent, also when the years are wrong. */
const MIN_RISE = 1.6;
/** Room for a name plate with a spouse below it. */
const PLATE = { width: 3.1, height: 2.1 };

interface Entry {
  person: Person;
  parent: Entry | null;
  children: Entry[];
  depth: number;
  year: number;
  weight: number;
  /** Members without children in this branch: how much room it needs around the trunk. */
  tips: number;
  height: number;
  x: number;
  z: number;
}

const known = (year: number | null | undefined): year is number => typeof year === "number" && year > 0;

/** Generations from the root down; the youngest are left out of a tree that is too large. */
function generations(root: Person, childrenOf: (id: string) => Person[], limit: number, genTo: number) {
  const entry = (person: Person, parent: Entry | null): Entry => ({
    person, parent, children: [], depth: parent ? parent.depth + 1 : 0, year: 0, weight: 1, tips: 0, height: 0, x: 0, z: 0,
  });
  const seen = new Set([root.id]);
  const all = [entry(root, null)];
  let hidden = 0;
  // `all` grows while it is read: parents always come before their children.
  for (const parent of all) {
    for (const child of childrenOf(parent.person.id)) {
      if (seen.has(child.id)) continue;
      seen.add(child.id);
      const next = entry(child, parent);
      parent.children.push(next);
      all.push(next);
    }
  }
  // Counted before the cut: whoever has children left out still has a branch.
  for (const entry of [...all].reverse()) entry.weight = 1 + entry.children.reduce((sum, child) => sum + child.weight, 0);
  // Level by level, so that the generations asked for are the first in the list.
  const wanted = all.filter(({ depth }) => depth < genTo).length;
  if (all.length > Math.min(wanted, limit)) {
    hidden = Math.max(0, wanted - limit);
    all.length = Math.min(wanted, limit);
    const kept = new Set(all);
    for (const parent of all) parent.children = parent.children.filter((child) => kept.has(child));
  }
  return { all, hidden };
}

/** How many generations are recorded above a member. */
export function generationsAbove(id: string, relationships: Relationship[]): number {
  const parents = new Map<string, string[]>();
  for (const { type, person_a, person_b } of relationships) {
    if (CHILD_TYPES.includes(type)) parents.set(person_b, [...(parents.get(person_b) ?? []), person_a]);
  }
  const seen = new Set([id]);
  let above = 0;
  for (let level = [id]; ; above++) {
    level = level.flatMap((person) => parents.get(person) ?? []).filter((person) => !seen.has(person) && seen.add(person));
    if (level.length === 0) return above;
  }
}

/** Gives everyone a year: their own, or one that fits their spouse, children, or parent. */
function setYears(all: Entry[], spousesOf: Map<string, { person: Person }[]>) {
  // From the youngest up: a year known anywhere below reaches every ancestor.
  const years = new Map<Entry, number>();
  for (const entry of [...all].reverse()) {
    const spouse = (spousesOf.get(entry.person.id) ?? []).map((s) => s.person.birth_year).find(known);
    const born = entry.children.flatMap((child) => years.get(child) ?? []);
    const year = known(entry.person.birth_year) ? entry.person.birth_year
      : spouse ?? (born.length > 0 ? Math.min(...born) - GENERATION_YEARS : undefined);
    if (year !== undefined) years.set(entry, year);
  }
  for (const entry of all) {
    const { parent } = entry;
    const place = parent ? parent.children.indexOf(entry) : 0;
    // Unknown brothers and sisters come one after the other.
    entry.year = years.get(entry)
      ?? (parent?.year ?? 0) + GENERATION_YEARS + place * Math.min(2, 20 / (parent?.children.length ?? 1));
  }
  for (const { children } of all) children.sort((a, b) => a.year - b.year);
}

/** Moves plates apart that would cover each other, sideways only: their height is their year. */
function spread(entries: Entry[]) {
  for (let round = 0; round < 80; round++) {
    let moved = false;
    for (let i = 0; i < entries.length; i++) {
      for (let j = i + 1; j < entries.length; j++) {
        const a = entries[i];
        const b = entries[j];
        if (Math.abs(a.height - b.height) >= PLATE.height) continue;
        let dx = b.x - a.x;
        let dz = b.z - a.z;
        const distance = Math.hypot(dx, dz);
        if (distance >= PLATE.width) continue;
        if (distance < 0.01) {
          dx = Math.cos(j);
          dz = Math.sin(j);
        } else {
          dx /= distance;
          dz /= distance;
        }
        const push = (PLATE.width - distance) * 0.52;
        a.x -= dx * push;
        a.z -= dz * push;
        b.x += dx * push;
        b.z += dz * push;
        moved = true;
      }
    }
    if (!moved) return;
  }
}

/** Steps of 5, 10, 20, 50... years, about eight in all. */
function yearMarks(first: number, last: number, heightOf: (year: number) => number) {
  const step = [5, 10, 20, 50, 100, 200].find((size) => (last - first) / size <= 8) ?? 500;
  const marks = [];
  for (let year = Math.ceil(first / step) * step; year <= last; year += step) marks.push({ year, height: heightOf(year) });
  return marks;
}

/**
 * Grows a family like a real tree. The ancestor is the foot of the trunk and
 * the height of everyone else is their year of birth, so older brothers and
 * sisters branch off lower; the whole height follows from the number of
 * generations. Each branch keeps its own side of the tree, as wide as it has
 * members, and wood is as thick as the number of people it carries.
 */
export function layoutTree3D(root: Person, persons: Map<string, Person>, relationships: Relationship[], limit = MAX_NODES, filters: Filters3D = {}): TreeLayout3D {
  const adjacency = buildAdjacencyLists(relationships, persons);
  const { spousesByPersonId } = adjacency;
  const { genFrom, genTo } = filters;
  const chosen = (id: string) => getFilteredTreeData(id, persons, adjacency, { hideRes: false, hideDau: false, hideMales: false, hideFemales: false, ...filters });
  const { all, hidden } = generations(root, (id) => chosen(id).children, limit, Math.max(1, genTo ?? Infinity));
  setYears(all, spousesByPersonId);

  for (const entry of [...all].reverse()) {
    entry.tips = Math.max(1, entry.children.reduce((sum, child) => sum + child.tips, 0));
  }

  const firstYear = all[0].year;
  const lastYear = Math.max(...all.map(({ year }) => year), firstYear + 1);
  const depth = Math.max(...all.map((entry) => entry.depth));
  const scale = (Math.max(1, depth) * LEVEL_HEIGHT) / (lastYear - firstYear);
  const heightOf = (year: number) => (year - firstYear) * scale;
  for (const entry of all) {
    entry.height = entry.parent ? Math.max(heightOf(entry.year), entry.parent.height + MIN_RISE) : 0;
  }

  // The trunk: from the ancestor up to the first with several children.
  const trunk = [all[0]];
  while (trunk[trunk.length - 1].children.length === 1) trunk.push(trunk[trunk.length - 1].children[0]);
  const fork = trunk[trunk.length - 1];

  const place = (entry: Entry, from: number, width: number, reach: number) => {
    const angle = from + width / 2;
    entry.x = Math.sin(angle) * reach;
    entry.z = Math.cos(angle) * reach;
    let start = from;
    for (const child of entry.children) {
      const share = width * (child.tips / entry.tips);
      place(child, start, share, reach + 3.4);
      start += share;
    }
  };
  let start = 0;
  for (const child of fork.children) {
    const share = 2 * Math.PI * (child.tips / fork.tips);
    // Heavy branches reach further out.
    place(child, start, share, 3.6 + Math.sqrt(child.weight) * 0.7);
    start += share;
  }
  const onTrunk = new Set(trunk);
  spread(all.filter((entry) => !onTrunk.has(entry)));

  // Wood keeps its cross-section where it divides, as in a real tree.
  const thickness = 0.095;
  const wood = (weight: number) => Math.max(0.045, thickness * Math.sqrt(weight));
  const at = (entry: Entry): Point => [entry.x, entry.height, entry.z];
  const limbs: Limb[] = [];
  const straight = (id: string, personId: string | null, from: number, to: number, startWeight: number, endWeight: number, fromYear: number, toYear: number) =>
    limbs.push({
      id, personId, start: [0, from, 0], bend: [0, (from + to) / 2, 0], end: [0, to, 0],
      startRadius: wood(startWeight), endRadius: wood(endWeight), fromYear, toYear,
    });

  trunk.slice(1).forEach((entry, index) => {
    const below = trunk[index];
    straight(`trunk-${entry.person.id}`, entry.person.id, below.height, entry.height, below.weight, entry.weight, below.year, entry.year);
  });

  // Children of the fork leave the trunk one above the other, the eldest first.
  let carried = fork.weight;
  let top = fork.height;
  let topYear = fork.year;
  for (const child of fork.children) {
    const reach = Math.hypot(child.x, child.z);
    const leaves = Math.max(top, child.height - reach * 0.55, fork.height);
    if (leaves > top) {
      const after = carried - 1;
      straight(`fork-${child.person.id}`, null, top, leaves, carried, after, topYear, child.year);
      top = leaves;
      topYear = child.year;
    }
    carried -= child.weight;
    limbs.push({
      id: child.person.id, personId: child.person.id, start: [0, leaves, 0],
      bend: [child.x * 0.55, leaves + (child.height - leaves) * 0.3, child.z * 0.55], end: at(child),
      startRadius: wood(child.weight), endRadius: wood(child.weight - 1), fromYear: fork.year, toYear: child.year,
    });
  }

  for (const entry of all) {
    if (!entry.parent || onTrunk.has(entry) || onTrunk.has(entry.parent)) continue;
    const parent = entry.parent;
    limbs.push({
      id: entry.person.id, personId: entry.person.id, start: at(parent),
      bend: [parent.x * 0.45 + entry.x * 0.55, parent.height + (entry.height - parent.height) * 0.3, parent.z * 0.45 + entry.z * 0.55],
      end: at(entry),
      startRadius: wood(entry.weight), endRadius: wood(entry.weight - 1), fromYear: parent.year, toYear: entry.year,
    });
  }

  return {
    nodes: all.map((entry): TreeNode3D => ({
      person: entry.person,
      spouses: chosen(entry.person.id).spouses.map(({ person }) => person),
      depth: entry.depth,
      position: at(entry),
      parentId: entry.parent?.person.id ?? null,
      year: entry.year,
      spouseYear: Math.min(entry.children[0]?.year ?? Infinity, entry.year + 20, lastYear),
      weight: entry.weight,
      bare: entry.depth + 1 < (genFrom ?? 1),
    })),
    limbs,
    marks: all.filter(({ person }) => known(person.birth_year)).length > 1 ? yearMarks(firstYear, lastYear, heightOf) : [],
    height: Math.max(...all.map((entry) => entry.height)),
    radius: Math.max(...all.map(({ x, z }) => Math.hypot(x, z))),
    firstYear,
    lastYear,
    hidden,
  };
}

/** The camera looks down a little: this much height for each step away. */
export const CAMERA_RISE = 0.12;

/**
 * Where the camera stands to see everyone from every side while the tree turns.
 * `points` are distances from the trunk and heights; `floor` is where the foot of
 * the tree stands in the picture, from -1 (bottom edge) to 1.
 */
export function frameTree(points: { reach: number; y: number }[], slope: number, aspect: number, floor: number): { distance: number; middle: number } {
  const angle = Math.atan(CAMERA_RISE);
  const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
  for (let distance = 8; ; distance *= 1.03) {
    const middle = -floor * slope * distance;
    const fits = points.every(({ reach, y }) => {
      const above = y - middle - CAMERA_RISE * distance;
      const near = (distance - reach) * cos - above * sin;
      const beside = distance * cos - above * sin;
      return (
        near > 1 &&
        ((distance - reach) * sin + above * cos) / (near * slope) <= 0.96 &&
        reach / (beside * slope * aspect) <= 0.96
      );
    });
    if (fits || distance > 5000) return { distance, middle };
  }
}
