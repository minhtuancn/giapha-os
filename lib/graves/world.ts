// The cemetery as it is drawn on the map, made ready to be built in 3D: metres on
// the ground with x to the east and z to the south, the middle of everything at 0.

import { away, type BoxShape, type Drawing, type Placed } from "./drawing";
import { boundaryCenter, type Corner } from "./plan";
import type { TombData } from "./tomb";

export interface Point {
  x: number;
  z: number;
}
/** Something with a front; `angle` turns what looks along +z the way it really faces. */
export interface Standing extends Point {
  id: string;
  angle: number;
  width: number;
  length: number;
}
export interface StandingBox extends Standing {
  kind: BoxShape["kind"];
  label: string;
}
export interface Way {
  id: string;
  label: string;
  points: Point[];
  width: number;
}
export interface Wall {
  from: Point;
  to: Point;
}
export interface World {
  /** The corner of the map that lies at 0. */
  origin: Corner;
  boundary: Point[];
  /** Along the boundary, open where a gate stands or a path goes through. */
  walls: Wall[];
  paths: Way[];
  gates: StandingBox[];
  areas: StandingBox[];
  buildings: StandingBox[];
  tombs: Standing[];
  /** Tombs somebody drew without saying whose they are. */
  strangers: StandingBox[];
  width: number;
  depth: number;
  /** Where a visitor comes in; `angle` points out of the cemetery. */
  entrance: Point & { angle: number };
}

/** A tomb with a place on the map. The way it faces is only known once somebody drew it. */
export interface MapTomb extends Omit<Placed, "facing"> {
  id: string;
  facing: number | null;
}

/** One to be built, with what is said about it beside the scene. */
export interface WorldTomb extends MapTomb {
  tomb: TombData;
  label: string;
  about: string;
  /** Of the family it belongs to. */
  color: string;
  /** Where more can be read. */
  href: string | null;
  /** The graves of everybody who lies in it. */
  people: string[];
}

/** Further away than this it is not the same cemetery, whatever its record says. */
const MOST_AWAY = 700;
const clamp = (value: number, least: number, most: number) => Math.min(most, Math.max(least, value));
const middleOf = (list: number[]) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];

export const angleOf = (facing: number) => Math.PI - (facing * Math.PI) / 180;

/** [to the right of a visitor who stands before it, towards its front] */
export function within(box: Pick<Standing, "x" | "z" | "angle">, { x, z }: Point): [number, number] {
  const [dx, dz] = [x - box.x, z - box.z];
  return [dx * Math.cos(box.angle) - dz * Math.sin(box.angle), dx * Math.sin(box.angle) + dz * Math.cos(box.angle)];
}
/** The other way round. */
export function beside(box: Pick<Standing, "x" | "z" | "angle">, right: number, front: number): Point {
  return { x: box.x + right * Math.cos(box.angle) + front * Math.sin(box.angle), z: box.z - right * Math.sin(box.angle) + front * Math.cos(box.angle) };
}
const covers = (box: Standing, point: Point, margin = 0) => {
  const [right, front] = within(box, point);
  return Math.abs(right) < box.width / 2 + margin && Math.abs(front) < box.length / 2 + margin;
};

export function encloses(corners: Point[], { x, z }: Point): boolean {
  let inside = false;
  corners.forEach((a, index) => {
    const b = corners[(index + 1) % corners.length];
    if (a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) inside = !inside;
  });
  return corners.length >= 3 && inside;
}

function fromLine({ x, z }: Point, a: Point, b: Point): number {
  const [dx, dz] = [b.x - a.x, b.z - a.z];
  const along = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1);
  return Math.hypot(x - a.x - along * dx, z - a.z - along * dz);
}
const onWay = ({ points, width }: Way, point: Point, margin = 0) => points.slice(1).some((next, index) => fromLine(point, points[index], next) < width / 2 + margin);

/** Where a path crosses a side of the boundary, as metres along that side. */
function crossing(a: Point, b: Point, c: Point, d: Point): { at: number; slant: number } | null {
  const [ux, uz, vx, vz] = [b.x - a.x, b.z - a.z, d.x - c.x, d.z - c.z];
  const cross = ux * vz - uz * vx;
  if (Math.abs(cross) < 1e-9) return null;
  const t = ((c.x - a.x) * vz - (c.z - a.z) * vx) / cross;
  const s = ((c.x - a.x) * uz - (c.z - a.z) * ux) / cross;
  if (t < 0 || t > 1 || s < 0 || s > 1) return null;
  const length = Math.hypot(ux, uz);
  return { at: t * length, slant: Math.abs(cross) / (length * Math.hypot(vx, vz)) };
}

function buildWalls(boundary: Point[], gates: StandingBox[], paths: Way[]): Wall[] {
  if (boundary.length < 3) return [];
  return boundary.flatMap((a, index) => {
    const b = boundary[(index + 1) % boundary.length];
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    if (length < 0.3) return [];
    const along = (metres: number): Point => ({ x: a.x + ((b.x - a.x) * metres) / length, z: a.z + ((b.z - a.z) * metres) / length });
    const holes = gates
      .filter((gate) => fromLine(gate, a, b) < gate.length / 2 + 3)
      .map((gate): [number, number] => {
        const at = ((gate.x - a.x) * (b.x - a.x) + (gate.z - a.z) * (b.z - a.z)) / length;
        return [at - gate.width / 2, at + gate.width / 2];
      });
    for (const { points, width } of paths) {
      points.slice(1).forEach((next, step) => {
        const found = crossing(a, b, points[step], next);
        if (!found) return;
        const half = (width / 2 + 0.2) / Math.max(0.35, found.slant);
        holes.push([found.at - half, found.at + half]);
      });
    }
    const runs: Wall[] = [];
    let from = 0;
    for (const [start, end] of holes.sort(([one], [other]) => one - other)) {
      if (start - from > 0.4) runs.push({ from: along(from), to: along(start) });
      from = Math.max(from, end);
    }
    if (length - from > 0.4) runs.push({ from: along(Math.max(0, from)), to: b });
    return runs;
  });
}

const collide = (a: Standing, b: Standing) => {
  const [right, front] = within(a, b);
  return Math.abs(right) < (a.width + b.width) / 2 && Math.abs(front) < (a.length + b.length) / 2;
};

/**
 * A phone gives a place that is a few metres off, and graves entered from one
 * spot share it: those nobody drew step aside until they stand on their own.
 */
function settle(tombs: Array<Standing & { exact: boolean }>): Standing[] {
  const settled: Standing[] = tombs.filter(({ exact }) => exact);
  for (const { exact, ...tomb } of tombs) {
    if (exact) continue;
    let place: Standing = tomb;
    for (let step = 1; step < 200 && settled.some((other) => collide(place, other)); step++) {
      // To the right and left in turn, five on a side, then a row behind.
      const [row, turn] = [Math.floor(step / 11), step % 11];
      const side = Math.ceil(turn / 2) * (turn % 2 ? 1 : -1);
      place = { ...tomb, ...beside(tomb, side * (tomb.width + 0.5), -row * (tomb.length + 1.2)) };
    }
    settled.push(place);
  }
  // In the order they came.
  const byId = new Map(settled.map((tomb) => [tomb.id, tomb]));
  return tombs.map(({ id }) => byId.get(id)!);
}

export function groundOf(origin: Corner, corner: Corner): Point {
  const [east, north] = away(origin, corner);
  return { x: east, z: -north };
}

/** Null when neither a drawing nor a tomb says where anything is. */
export function buildWorld({ boundary, shapes }: Drawing, tombs: MapTomb[], usualFacing = 180): World | null {
  const drawn = shapes.flatMap((shape) => (shape.kind === "path" ? shape.points : [shape.at]));
  const all = [...boundary, ...drawn, ...tombs.map(({ at }) => at)];
  if (!all.length) return null;
  const about: Corner = (boundary.length >= 3 && boundaryCenter(boundary)) || [middleOf((drawn.length ? drawn : all).map(([lat]) => lat)), middleOf((drawn.length ? drawn : all).map(([, lng]) => lng))];
  const near = (corner: Corner) => Math.hypot(...away(about, corner)) < MOST_AWAY;
  const known = tombs.filter(({ at }) => near(at));
  const kept = shapes.filter((shape) => (shape.kind === "path" ? shape.points.every(near) : near(shape.at)));
  const spread = [...boundary, ...kept.flatMap((shape) => (shape.kind === "path" ? shape.points : [shape.at])), ...known.map(({ at }) => at)];
  if (!spread.length) return null;
  const [lats, lngs] = [spread.map(([lat]) => lat), spread.map(([, lng]) => lng)];
  const origin: Corner = [(Math.min(...lats) + Math.max(...lats)) / 2, (Math.min(...lngs) + Math.max(...lngs)) / 2];
  const ground = (corner: Corner) => groundOf(origin, corner);

  const edge = boundary.map(ground);
  const boxes = kept.flatMap((shape): StandingBox[] =>
    shape.kind === "path" ? [] : [{ id: shape.id, kind: shape.kind, label: shape.label, ...ground(shape.at), angle: angleOf(shape.facing), width: shape.width, length: shape.length }],
  );
  const of = (kind: BoxShape["kind"]) => boxes.filter((box) => box.kind === kind);
  const areas = of("area");
  // The front of a gate is outside, whichever way it was drawn.
  const gates = of("gate").map((gate) => (encloses(edge, beside(gate, 0, 4)) && !encloses(edge, beside(gate, 0, -4)) ? { ...gate, angle: gate.angle + Math.PI } : gate));
  const paths = kept.flatMap((shape): Way[] => (shape.kind === "path" ? [{ id: shape.id, label: shape.label, points: shape.points.map(ground), width: shape.width }] : []));

  const standing = settle(
    known.map(({ id, at, facing, width, length }) => {
      const point = ground(at);
      const angle = facing !== null ? angleOf(facing) : (areas.find((area) => covers(area, point))?.angle ?? angleOf(usualFacing));
      return { id, ...point, angle, width, length, exact: facing !== null };
    }),
  );
  const strangers = [...of("single"), ...of("double")].filter((box) => !standing.some((tomb) => covers(box, tomb, 0.3)));
  // Tombs that stepped aside may stand further out than anything on the map.
  const reach = [...spread.map(ground), ...standing.flatMap((tomb) => [-1, 1].map((side) => beside(tomb, 0, side * (tomb.length / 2 + 1))))];
  const width = Math.max(24, 2 * Math.max(...reach.map(({ x }) => Math.abs(x))) + 6);
  const depth = Math.max(24, 2 * Math.max(...reach.map(({ z }) => Math.abs(z))) + 6);

  return { origin, boundary: edge, walls: buildWalls(edge, gates, paths), paths, gates, areas, buildings: of("building"), tombs: standing, strangers, width, depth, entrance: enter(edge, gates, paths, depth) };
}

function enter(boundary: Point[], [gate]: StandingBox[], paths: Way[], depth: number): World["entrance"] {
  if (gate) return { x: gate.x, z: gate.z, angle: gate.angle };
  // The end of a path that leads out.
  for (const { points } of paths) {
    for (const [end, next] of [[points[0], points[1]], [points.at(-1)!, points.at(-2)!]]) {
      if (boundary.length >= 3 && !encloses(boundary, end)) return { ...end, angle: Math.atan2(end.x - next.x, end.z - next.z) };
    }
  }
  return { x: 0, z: depth / 2, angle: 0 };
}

/** Whether a visitor on foot can stand here. */
export function canStand(world: World, point: Point): boolean {
  if (Math.abs(point.x) > world.width / 2 + 25 || Math.abs(point.z) > world.depth / 2 + 25) return false;
  if ([...world.tombs, ...world.strangers, ...world.buildings].some((box) => covers(box, point, 0.3))) return false;
  // Between the posts of a gate; a boundary without any way in is no obstacle.
  const wayIn = world.gates.length > 0 || world.paths.some(({ points }) => points.some((one) => !encloses(world.boundary, one)));
  return !wayIn || !world.walls.some(({ from, to }) => fromLine(point, from, to) < 0.45);
}

/** The outline of a path as triangles: [x, z] of the corners, and metres along and across for the paving. */
export function ribbon(points: Point[], width: number, aside = 0): { positions: number[]; uvs: number[]; indices: number[] } {
  const [positions, uvs, indices]: number[][] = [[], [], []];
  let along = 0;
  points.forEach((point, index) => {
    const [before, after] = [points[index - 1] ?? point, points[index + 1] ?? point];
    if (index) along += Math.hypot(point.x - before.x, point.z - before.z);
    const side = (from: Point, to: Point): [number, number] => {
      const length = Math.hypot(to.x - from.x, to.z - from.z) || 1;
      return [-(to.z - from.z) / length, (to.x - from.x) / length];
    };
    const [one, other] = [index ? side(before, point) : side(point, after), index < points.length - 1 ? side(point, after) : side(before, point)];
    const sum: [number, number] = [one[0] + other[0], one[1] + other[1]];
    const size = Math.hypot(...sum) || 1;
    // Wider in a bend, so that the path keeps its width; a hairpin is cut off.
    const stretch = Math.min(2, 2 / size);
    for (const edge of [-1, 1]) {
      const out = (aside + (edge * width) / 2) * stretch;
      positions.push(point.x + (sum[0] / size) * out, 0, point.z + (sum[1] / size) * out);
      uvs.push((edge * width) / 4, along / 2);
    }
    if (index) indices.push(index * 2 - 2, index * 2 - 1, index * 2, index * 2 - 1, index * 2 + 1, index * 2);
  });
  return { positions, uvs, indices };
}

/** The same numbers at every visit. */
export function dice(seed: number) {
  let state = seed;
  return () => (state = (state * 16807) % 2147483647) / 2147483647;
}

export const isTaken = (world: World, point: Point, margin: number) =>
  world.paths.some((way) => onWay(way, point, margin)) || [...world.tombs, ...world.strangers, ...world.buildings, ...world.areas, ...world.gates].some((box) => covers(box, point, margin));

export interface Plant extends Point {
  size: number;
}

/** Trees outside along the wall and a few within, out of the way of graves, paths and the gate. */
export function plantTrees(world: World, most = 90): Plant[] {
  const random = dice(7);
  const { boundary, entrance, width, depth } = world;
  const ring: Point[] = boundary.length >= 3 ? boundary : [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => ({ x: (x * width) / 2, z: (z * depth) / 2 }));
  const found: Plant[] = [];
  const plant = (point: Point, size: number) => {
    const [right, front] = within({ ...entrance }, point);
    // Keep the view from the gate open, and the crowns off the graves.
    if (front > -2 && Math.abs(right) < 9 + front * 0.35) return;
    if (isTaken(world, point, 2.2) || found.some((other) => Math.hypot(other.x - point.x, other.z - point.z) < 4)) return;
    found.push({ ...point, size });
  };
  const outline = ring.reduce((sum, a, index) => sum + Math.hypot(ring[(index + 1) % ring.length].x - a.x, ring[(index + 1) % ring.length].z - a.z), 0);
  const step = Math.max(6.5, outline / (most * 0.6));
  ring.forEach((a, index) => {
    const b = ring[(index + 1) % ring.length];
    const length = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    for (let at = step / 2; at < length; at += step) {
      const point = { x: a.x + ((b.x - a.x) * at) / length, z: a.z + ((b.z - a.z) * at) / length };
      const out = 3 + random() * 3.5;
      const [nx, nz] = [-(b.z - a.z) / length, (b.x - a.x) / length];
      const side = encloses(ring, { x: point.x + nx, z: point.z + nz }) ? -1 : 1;
      plant({ x: point.x + nx * side * out, z: point.z + nz * side * out }, 0.85 + random() * 0.6);
    }
  });
  for (let tries = 0; tries < most * 2 && found.length < most; tries++) {
    const [angle, far] = [random() * Math.PI * 2, 0.75 + random() * 0.9];
    const point = { x: Math.cos(angle) * width * far, z: Math.sin(angle) * depth * far };
    if (!encloses(ring, point)) plant(point, 0.8 + random() * 0.8);
  }
  return found.slice(0, most);
}
