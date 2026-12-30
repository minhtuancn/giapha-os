// What the open map (OpenStreetMap, ODbL) already shows of a cemetery: its
// boundary, the paths, gates and buildings in it, as shapes of our own drawing.

import { away, type BoxShape, BOXES, bearing, isInside, MAX_SHAPES, type PathShape, readShapes, roundCorner, type Shape, turn } from "@/lib/graves/drawing";
import { boundaryArea, boundaryCenter, type Corner, MAX_CORNERS } from "@/lib/graves/plan";

export interface MapFind {
  name: string;
  boundary: Corner[];
  shapes: Shape[];
}

interface Point {
  lat: number;
  lon: number;
}
export interface MapElement {
  type: "node" | "way" | "relation";
  id: number;
  lat?: number;
  lon?: number;
  tags?: Record<string, string>;
  geometry?: Array<Point | null>;
  members?: Array<{ type: string; role: string; geometry?: Array<Point | null> }>;
}

/** Metres around the asked place in which a cemetery is looked for, and things in it. */
const NEAR = 250;
const AROUND = 600;

export const questionAt = (lat: number, lng: number) => {
  const at = `${lat.toFixed(5)},${lng.toFixed(5)}`;
  return `[out:json][timeout:20];
(wr["landuse"="cemetery"](around:${NEAR},${at});wr["amenity"="grave_yard"](around:${NEAR},${at}););
out tags geom 10;
way["highway"](around:${AROUND},${at});
out tags geom 400;
way["building"](around:${AROUND},${at});
out tags geom 400;
node["barrier"~"^(gate|entrance)$"](around:${AROUND},${at});
out 60;`;
};

const cornersOf = (geometry: Array<Point | null> = []): Corner[] => geometry.flatMap((point) => (point ? [[point.lat, point.lon] as Corner] : []));
const isClosed = (line: Corner[]) => line.length > 3 && line[0][0] === line.at(-1)![0] && line[0][1] === line.at(-1)![1];

/** Metres from a point to the piece of line between two others. */
function apart(point: Corner, from: Corner, to: Corner): number {
  const [x, y] = away(from, to);
  const [px, py] = away(from, point);
  const along = x || y ? Math.min(1, Math.max(0, (px * x + py * y) / (x * x + y * y))) : 0;
  return Math.hypot(px - along * x, py - along * y);
}

/** Leaves out corners that change the line by less than `slack` metres. */
function thinned(line: Corner[], slack: number): Corner[] {
  if (line.length < 3) return line;
  const far = line.slice(1, -1).reduce((best, point, index) => {
    const metres = apart(point, line[0], line.at(-1)!);
    return metres > best.metres ? { metres, at: index + 1 } : best;
  }, { metres: 0, at: 0 });
  if (far.metres <= slack) return [line[0], line.at(-1)!];
  return [...thinned(line.slice(0, far.at + 1), slack).slice(0, -1), ...thinned(line.slice(far.at), slack)];
}
function simplified(line: Corner[]): Corner[] {
  let result = thinned(line, 0.3);
  for (let slack = 0.6; result.length > MAX_CORNERS; slack *= 1.6) result = thinned(line, slack);
  return result.map(roundCorner);
}

const same = (a: Corner, b: Corner) => a[0] === b[0] && a[1] === b[1];

/** A ring is often drawn in pieces, each in its own direction: they are joined end to end until it closes. */
export function joined(pieces: Corner[][]): Corner[][] {
  const left = pieces.filter((piece) => piece.length > 1);
  const rings: Corner[][] = [];
  while (left.length) {
    let ring = left.shift()!;
    while (!isClosed(ring)) {
      const end = ring.at(-1)!;
      const next = left.findIndex((piece) => same(piece[0], end) || same(piece.at(-1)!, end));
      if (next < 0) break;
      const [piece] = left.splice(next, 1);
      ring = [...ring, ...(same(piece[0], end) ? piece : [...piece].reverse()).slice(1)];
    }
    rings.push(ring);
  }
  return rings;
}

const outlineOf = (element: MapElement): Corner[] => {
  const lines = element.type === "relation" ? joined((element.members ?? []).filter(({ role }) => role !== "inner").map(({ geometry }) => cornersOf(geometry))) : [cornersOf(element.geometry)];
  const [largest] = lines.filter(isClosed).sort((a, b) => boundaryArea(b) - boundaryArea(a));
  // The ring ends where it began; ours does not say it twice.
  return largest ? simplified(largest).slice(0, -1) : [];
};

const PATHS: Record<string, number> = { footway: 1.5, path: 1.5, steps: 2, pedestrian: 4, service: 3.5, track: 3, residential: 5 };
const nameIn = (tags: Record<string, string> = {}) => tags["name:vi"] || tags.name || "";
const metresIn = (text: string | undefined) => (text && /^\d+(\.\d+)?/.exec(text) ? Number.parseFloat(text) : null);

/** The box around a building, turned the way its longest wall runs. */
function boxAround(outline: Corner[]): Pick<BoxShape, "at" | "facing" | "width" | "length"> {
  const walls = outline.map((corner, index) => [corner, outline[(index + 1) % outline.length]] as const);
  const [from, to] = walls.reduce((best, wall) => (Math.hypot(...away(...wall)) > Math.hypot(...away(...best)) ? wall : best));
  const angle = (bearing(from, to) * Math.PI) / 180;
  const seen = outline.map((corner) => away(outline[0], corner)).map(([east, north]) => [east * Math.sin(angle) + north * Math.cos(angle), east * Math.cos(angle) - north * Math.sin(angle)]);
  const [low, high] = [0, 1].map((side) => [Math.min(...seen.map((one) => one[side])), Math.max(...seen.map((one) => one[side]))]);
  const [along, across] = [(low[0] + low[1]) / 2, (high[0] + high[1]) / 2];
  const north = along * Math.cos(angle) - across * Math.sin(angle);
  const east = along * Math.sin(angle) + across * Math.cos(angle);
  const [lat, lng] = outline[0];
  // Of the two ways its long side may look, the one nearer to the south, as most do.
  const normal = turn(bearing(from, to) + 90);
  const facing = Math.abs(normal - 180) <= 90 ? normal : turn(normal + 180);
  return { at: [lat + north / 111_320, lng + east / (111_320 * Math.cos((lat * Math.PI) / 180))], facing, width: low[1] - low[0], length: high[1] - high[0] };
}

/** Null when no cemetery is drawn there. */
export function readOpenMap(elements: MapElement[], at: Corner): MapFind | null {
  const places = elements
    .filter(({ tags }) => tags?.landuse === "cemetery" || tags?.amenity === "grave_yard")
    .map((element) => ({ name: nameIn(element.tags), boundary: outlineOf(element) }))
    .filter(({ boundary }) => boundary.length >= 3);
  // The smallest that holds the place, or else the nearest one.
  const [place] = places
    .map((one) => ({ ...one, holds: isInside(at, one.boundary), size: boundaryArea(one.boundary), metres: Math.hypot(...away(at, boundaryCenter(one.boundary)!)) }))
    .sort((a, b) => Number(b.holds) - Number(a.holds) || (a.holds ? a.size - b.size : a.metres - b.metres));
  if (!place) return null;
  const { name, boundary } = place;
  const inside = (point: Corner) => isInside(point, boundary);

  const shapes: Shape[] = [];
  for (const { type, id, tags = {}, geometry, lat, lon } of elements) {
    const common = { id: `osm${id}`, label: nameIn(tags) };
    const line = cornersOf(geometry);
    if (type === "way" && tags.highway in PATHS) {
      // A road that only passes by is no path of the cemetery; of one that leads in, the part inside is.
      const first = line.findIndex(inside);
      if (first < 0) continue;
      const last = line.findLastIndex(inside);
      const points = simplified(line.slice(Math.max(0, first - 1), last + 2));
      if (points.length >= 2) shapes.push({ ...common, kind: "path", points, width: metresIn(tags.width) ?? PATHS[tags.highway] } satisfies PathShape);
    } else if (type === "way" && tags.building && isClosed(line)) {
      const box = boxAround(line.slice(0, -1));
      if (inside(box.at)) shapes.push({ ...common, kind: "building", ...box });
    } else if (type === "node" && tags.barrier && lat !== undefined && lon !== undefined) {
      const gate: Corner = [lat, lon];
      const near = inside(gate) || boundary.some((corner, index) => apart(gate, corner, boundary[(index + 1) % boundary.length]) < 5);
      if (near) shapes.push({ ...common, kind: "gate", at: gate, facing: bearing(boundaryCenter(boundary)!, gate), width: metresIn(tags.width) ?? BOXES.gate.width[2], length: BOXES.gate.length[2] });
    }
  }
  return { name, boundary, shapes: readShapes(shapes.slice(0, MAX_SHAPES)) };
}
