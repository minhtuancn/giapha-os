// What is drawn on the map of a cemetery, true to size: paths, gates, tomb areas,
// single tombs and tombs for two, buildings. Kept as JSON; what makes no sense is
// left out.

import { boundaryArea, type Corner, isLatitude, isLongitude, MAX_CORNERS, readBoundary } from "./plan";

/** Metres: [least, most, usual] of the side along the front, and from front to back. */
export const BOXES = {
  gate: { width: [1, 30, 4], length: [0.3, 8, 1] },
  area: { width: [2, 300, 12], length: [2, 300, 10] },
  single: { width: [0.6, 8, 2.3], length: [0.8, 8, 3.4] },
  double: { width: [1.2, 12, 4.5], length: [0.8, 8, 3.4] },
  building: { width: [1, 150, 8], length: [1, 150, 6] },
} as const;
export type BoxKind = keyof typeof BOXES;
export const BOX_KINDS = Object.keys(BOXES) as BoxKind[];
export const PATH_WIDTH = [0.5, 30, 2] as const;
export const MAX_SHAPES = 400;

export interface PathShape {
  id: string;
  kind: "path";
  label: string;
  points: Corner[];
  width: number;
}

/** What a box on the ground is: its middle, its sides, and the way its front looks, in degrees from north. */
export interface Placed {
  at: Corner;
  facing: number;
  width: number;
  length: number;
}

export interface BoxShape extends Placed {
  id: string;
  kind: BoxKind;
  label: string;
}
export type Shape = PathShape | BoxShape;

export interface Drawing {
  boundary: Corner[];
  shapes: Shape[];
}

const METRES = 111_320;
const radians = (degrees: number) => (degrees * Math.PI) / 180;
const round = (value: number, digits: number) => Number(value.toFixed(digits));
export const roundCorner = ([lat, lng]: Corner): Corner => [round(lat, 7), round(lng, 7)];
export const turn = (degrees: number) => ((Math.round(degrees) % 360) + 360) % 360;

/** Metres to the east and to the north of a place. */
export function away([lat, lng]: Corner, to: Corner): [number, number] {
  return [(to[1] - lng) * METRES * Math.cos(radians(lat)), (to[0] - lat) * METRES];
}

export const metresBetween = (a: Corner, b: Corner) => Math.hypot(...away(a, b));
export const pathLength = (points: Corner[]) => points.slice(1).reduce((sum, point, index) => sum + metresBetween(points[index], point), 0);
/** The way from one place to another, in degrees from north. */
export const bearing = (from: Corner, to: Corner) => {
  const [east, north] = away(from, to);
  return turn((Math.atan2(east, north) * 180) / Math.PI);
};

/**
 * A place seen from the middle of something that faces a way: z towards its
 * front, x to the right of a visitor who stands before it and looks at it.
 */
export function placeAt({ at: [lat, lng], facing }: Pick<Placed, "at" | "facing">, x: number, z: number): Corner {
  const angle = radians(facing);
  const east = z * Math.sin(angle) - x * Math.cos(angle);
  const north = z * Math.cos(angle) + x * Math.sin(angle);
  return [lat + north / METRES, lng + east / (METRES * Math.cos(radians(lat)))];
}

/** The other way round: [x, z] of a place on the map. */
export function seenFrom({ at, facing }: Pick<Placed, "at" | "facing">, place: Corner): [number, number] {
  const [east, north] = away(at, place);
  const angle = radians(facing);
  return [north * Math.sin(angle) - east * Math.cos(angle), east * Math.sin(angle) + north * Math.cos(angle)];
}

/** The corners on the ground, the front side first. */
export const boxCorners = (box: Placed): Corner[] =>
  ([[-1, 1], [1, 1], [1, -1], [-1, -1]] as const).map(([x, z]) => placeAt(box, (x * box.width) / 2, (z * box.length) / 2));

/** Where something that stands in a box comes to stand when the box is moved or turned. */
export function carried(one: { at: Corner; facing: number }, from: Placed, to: Placed): { at: Corner; facing: number } {
  const [x, z] = seenFrom(from, one.at);
  return { at: roundCorner(placeAt(to, x, z)), facing: turn(one.facing + to.facing - from.facing) };
}

export function isInside([lat, lng]: Corner, corners: Corner[]): boolean {
  let inside = false;
  corners.forEach(([lat1, lng1], index) => {
    const [lat2, lng2] = corners[(index + 1) % corners.length];
    if (lat1 > lat !== lat2 > lat && lng < ((lng2 - lng1) * (lat - lat1)) / (lat2 - lat1) + lng1) inside = !inside;
  });
  return corners.length >= 3 && inside;
}

/** The place whose boundary holds the point; the smallest, when one lies in another. */
export function placeAround<T extends { boundary: Corner[] }>(point: Corner, places: T[]): T | null {
  return places.filter(({ boundary }) => isInside(point, boundary)).sort((a, b) => boundaryArea(a.boundary) - boundaryArea(b.boundary))[0] ?? null;
}

const isCorner = (value: unknown): value is Corner => Array.isArray(value) && value.length === 2 && isLatitude(value[0]) && isLongitude(value[1]);
const isId = (value: unknown): value is string => typeof value === "string" && /^[a-z0-9]{4,16}$/.test(value);
const measure = (value: unknown, [least, most, usual]: readonly [number, number, number]) =>
  typeof value === "number" && Number.isFinite(value) ? round(Math.min(most, Math.max(least, value)), 2) : usual;

export const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), (part) => (part % 36).toString(36)).join("");

function readShape(value: unknown): Shape | null {
  if (!value || typeof value !== "object") return null;
  const from = value as Record<string, unknown>;
  if (!isId(from.id)) return null;
  const common = { id: from.id, label: typeof from.label === "string" ? from.label.trim().replace(/\s+/g, " ").slice(0, 80) : "" };
  if (from.kind === "path") {
    const points = readBoundary(from.points).map(roundCorner);
    return points.length >= 2 ? { ...common, kind: "path", points, width: measure(from.width, PATH_WIDTH) } : null;
  }
  const kind = BOX_KINDS.find((one) => one === from.kind);
  if (!kind || !isCorner(from.at)) return null;
  return {
    ...common,
    kind,
    at: roundCorner(from.at),
    facing: typeof from.facing === "number" && Number.isFinite(from.facing) ? turn(from.facing) : 180,
    width: measure(from.width, BOXES[kind].width),
    length: measure(from.length, BOXES[kind].length),
  };
}

export function readShapes(value: unknown): Shape[] {
  const shapes = Array.isArray(value) ? value.slice(0, MAX_SHAPES).flatMap((one) => readShape(one) ?? []) : [];
  return [...new Map(shapes.map((shape) => [shape.id, shape])).values()];
}

/** What someone changed, so that it can be put on what others drew in the meantime. */
export interface DrawingChange {
  /** null: as it was. */
  boundary: Corner[] | null;
  /** New shapes, and those that were changed. */
  shapes: Shape[];
  /** Ids of those taken away. */
  removed: string[];
}

export function readChange(value: unknown): DrawingChange {
  const from = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  const boundary = Array.isArray(from.boundary) ? readBoundary(from.boundary).slice(0, MAX_CORNERS).map(roundCorner) : null;
  return {
    boundary: boundary && boundary.length < 3 ? [] : boundary,
    shapes: readShapes(from.shapes),
    removed: Array.isArray(from.removed) ? from.removed.filter(isId).slice(0, MAX_SHAPES) : [],
  };
}

export function changeBetween(before: Drawing, after: Drawing): DrawingChange {
  const known = new Map(before.shapes.map((shape) => [shape.id, JSON.stringify(shape)]));
  const kept = new Set(after.shapes.map(({ id }) => id));
  return {
    boundary: JSON.stringify(before.boundary) === JSON.stringify(after.boundary) ? null : after.boundary,
    shapes: after.shapes.filter((shape) => known.get(shape.id) !== JSON.stringify(shape)),
    removed: before.shapes.filter(({ id }) => !kept.has(id)).map(({ id }) => id),
  };
}

export const isNothing = ({ boundary, shapes, removed }: DrawingChange) => boundary === null && !shapes.length && !removed.length;

/** Two people may each stay within the limit and pass it together; then nothing may be saved, or work would be lost unseen. */
export class TooManyShapes extends Error {}
export function withinLimit(drawing: Drawing): Drawing {
  if (drawing.shapes.length > MAX_SHAPES) throw new TooManyShapes();
  return drawing;
}

export function withChange({ boundary, shapes }: Drawing, change: DrawingChange): Drawing {
  const changed = new Map(change.shapes.map((shape) => [shape.id, shape]));
  const known = new Set(shapes.map(({ id }) => id));
  return {
    boundary: change.boundary ?? boundary,
    shapes: [...shapes.filter(({ id }) => !change.removed.includes(id)).map((shape) => changed.get(shape.id) ?? shape), ...change.shapes.filter(({ id }) => !known.has(id))],
  };
}
