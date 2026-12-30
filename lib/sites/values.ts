// What people may write about a shared cemetery and the graves in it.

import { CEMETERY_KINDS, type CemeteryKind, cemeteryKey } from "@/lib/graves/overview";
import { BOXES, type Drawing, type DrawingChange, type Placed, readShapes, type Shape, turn } from "@/lib/graves/drawing";
import { isDay } from "@/lib/photos/facts";
import type { TombOptions, TombStyle } from "@/lib/graves/tomb";
import { boundaryCenter, type Corner, isLatitude, isLongitude, readBoundary } from "@/lib/graves/plan";

export type ProposalKind = "site" | "details" | "drawing" | "grave" | "photo";
export type ProposalStatus = "pending" | "approved" | "rejected";

export interface SiteValues {
  name: string;
  address: string;
  kind: CemeteryKind;
  description: string;
  lat: number | null;
  lng: number | null;
  boundary: Corner[];
  drawing: Shape[];
}

/** The tomb of someone who is in no tree; the way it faces is not always known. */
export interface SiteTomb {
  double: boolean;
  width: number;
  length: number;
  facing: number | null;
}

/** A change to what is drawn has no name of its own. */
export interface SiteDrawingValues extends DrawingChange {
  name?: undefined;
}

export interface SiteGraveValues {
  name: string;
  birthYear: number | null;
  deathYear: number | null;
  lat: number | null;
  lng: number | null;
  note: string;
  tomb: SiteTomb;
}

export interface SitePhotoValues {
  name?: undefined;
  /** Where the file is; the server puts it there before anyone may write this. */
  url: string;
  panorama: boolean;
  caption: string;
  lat: number | null;
  lng: number | null;
  /** 2026-04-05 */
  takenOn: string | null;
  /** Whose tomb it shows, as in PublicGrave. */
  graveId: string | null;
}

export interface SitePhoto extends SitePhotoValues {
  id: string;
  /** Sent in by the reader, who may take it down. */
  mine: boolean;
}

export interface Site extends SiteValues {
  id: string;
}

/** A grave as anyone may see it. */
export interface PublicGrave {
  id: string;
  /** Null for a tomb built in advance: the living are not named. */
  name: string | null;
  birthYear: number | null;
  deathYear: number | null;
  lat: number | null;
  lng: number | null;
  note: string;
  /** Its sides on the ground, once the way it faces is known. */
  tomb: Omit<Placed, "at"> | null;
  /** What was built there, as any visitor sees it. */
  stone: { style: TombStyle; options: TombOptions | null; partnerOnLeft: boolean };
  /** The grave in whose tomb this person lies too. */
  liesWith: string | null;
  family: { id: string; name: string } | null;
  /** Whose memorial page the family opened. */
  memorial: string | null;
}

export interface Proposal {
  id: string;
  kind: ProposalKind;
  site: { id: string; name: string } | null;
  values: SiteValues | SiteGraveValues | SiteDrawingValues | SitePhotoValues;
  /** What the cemetery says now, beside a change to it. */
  before: SiteValues | null;
  /** What is drawn there now, beside a change to that. */
  drawn: Drawing | null;
  by: string;
  at: string;
  status: ProposalStatus;
  reason: string;
}

const text = (value: unknown, length: number) => (typeof value === "string" ? value.trim().slice(0, length) : "");
const record = (value: unknown) => (value && typeof value === "object" ? (value as Record<string, unknown>) : {});
const year = (value: unknown) => (Number.isInteger(value) && (value as number) > 0 && (value as number) <= new Date().getFullYear() ? (value as number) : null);
const point = ({ lat, lng }: Record<string, unknown>) => (isLatitude(lat) && isLongitude(lng) ? { lat: lat as number, lng: lng as number } : { lat: null, lng: null });

/** Null without a name. */
export function readSite(value: unknown): SiteValues | null {
  const from = record(value);
  const name = text(from.name, 200).replace(/\s+/g, " ");
  if (!name) return null;
  const corners = readBoundary(from.boundary);
  const boundary = corners.length >= 3 ? corners : [];
  const at = point(from);
  const middle = at.lat === null ? boundaryCenter(boundary) : null;
  return {
    name,
    address: text(from.address, 300),
    kind: CEMETERY_KINDS.find((kind) => kind === from.kind) ?? "village",
    description: text(from.description, 2000),
    lat: at.lat ?? middle?.[0] ?? null,
    lng: at.lng ?? middle?.[1] ?? null,
    boundary,
    drawing: readShapes(from.drawing),
  };
}

/** Null without a name, or when the years contradict each other. */
export function readSiteGrave(value: unknown): SiteGraveValues | null {
  const from = record(value);
  const name = text(from.name, 200).replace(/\s+/g, " ");
  const birthYear = year(from.birthYear);
  const deathYear = year(from.deathYear);
  if (!name || (birthYear && deathYear && birthYear > deathYear)) return null;
  return { name, birthYear, deathYear, ...point(from), note: text(from.note, 500), tomb: readSiteTomb(from.tomb) };
}

/** Null without a file. */
export function readSitePhoto(value: unknown): SitePhotoValues | null {
  const from = record(value);
  const url = text(from.url, 500);
  if (!url) return null;
  // The second person of a double tomb is named by the record and "-2".
  const graveId = text(from.graveId, 40);
  return {
    url,
    panorama: from.panorama === true,
    caption: text(from.caption, 300).replace(/\s+/g, " "),
    ...point(from),
    takenOn: isDay(from.takenOn) ? from.takenOn : null,
    graveId: /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}(-2)?$/.test(graveId) ? graveId : null,
  };
}

export function readSiteTomb(value: unknown): SiteTomb {
  const from = record(value);
  const double = from.double === true;
  const usual = BOXES[double ? "double" : "single"];
  const side = (given: unknown, [least, most, otherwise]: readonly [number, number, number]) =>
    typeof given === "number" && Number.isFinite(given) ? Math.min(most, Math.max(least, given)) : otherwise;
  return {
    double,
    width: side(from.width, usual.width),
    length: side(from.length, usual.length),
    facing: typeof from.facing === "number" && Number.isFinite(from.facing) ? turn(from.facing) : null,
  };
}

/** Two entries for the same place: one name, and nothing says they lie apart. */
export function sameSite(a: SiteValues, b: SiteValues): boolean {
  if (cemeteryKey(a.name) !== cemeteryKey(b.name)) return false;
  if (a.lat !== null && a.lng !== null && b.lat !== null && b.lng !== null) return Math.abs(a.lat - b.lat) < 0.03 && Math.abs(a.lng - b.lng) < 0.03;
  return !a.address || !b.address || cemeteryKey(a.address) === cemeteryKey(b.address);
}
