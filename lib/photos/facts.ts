// What a camera wrote into a photo: where and when it was taken, and which part
// of the whole view a 360 photo shows. Only the first bytes of the file are read,
// in the browser too, so nothing has to be sent to know the place.

import { isLatitude, isLongitude } from "@/lib/graves/plan";

export interface Panorama {
  fullWidth: number;
  fullHeight: number;
  left: number;
  top: number;
}

export interface PhotoFacts {
  at: { lat: number; lng: number } | null;
  /** 2026-04-05 */
  takenOn: string | null;
  panorama: Panorama | null;
}

/** So much of a file holds these; pass it with `file.slice(0, FACTS_IN)`. */
export const FACTS_IN = 256 * 1024;

const SIZES: Record<number, number> = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 };
type Tags = Map<number, { type: number; count: number; at: number }>;

function readExif(view: DataView, start: number): Pick<PhotoFacts, "at" | "takenOn"> {
  const little = view.getUint16(start) === 0x4949;
  const short = (at: number) => view.getUint16(start + at, little);
  const long = (at: number) => view.getUint32(start + at, little);
  const tagsAt = (at: number): Tags => {
    const tags: Tags = new Map();
    for (let index = 0, count = short(at); index < count; index++) {
      const entry = at + 2 + index * 12;
      const [type, size] = [short(entry + 2), long(entry + 4)];
      // What fits in four bytes stands in the entry itself.
      tags.set(short(entry), { type, count: size, at: (SIZES[type] ?? 1) * size > 4 ? long(entry + 8) : entry + 8 });
    }
    return tags;
  };
  const words = (tags: Tags, id: number) => {
    const tag = tags.get(id);
    if (!tag || tag.type !== 2) return "";
    return Array.from({ length: Math.min(tag.count, 40) }, (_, index) => String.fromCharCode(view.getUint8(start + tag.at + index))).join("").replace(/\0[^]*$/, "").trim();
  };
  /** Degrees, minutes and seconds, each as a fraction. */
  const angle = (tags: Tags, id: number) => {
    const tag = tags.get(id);
    if (!tag || tag.type !== 5 || tag.count !== 3) return NaN;
    const [degrees, minutes, seconds] = [0, 1, 2].map((part) => long(tag.at + part * 8) / (long(tag.at + part * 8 + 4) || 1));
    return degrees + minutes / 60 + seconds / 3600;
  };

  const main = tagsAt(long(4));
  const inside = (id: number): Tags => {
    const tag = main.get(id);
    return tag ? tagsAt(long(tag.at)) : new Map();
  };
  const [gps, details] = [inside(0x8825), inside(0x8769)];
  const lat = angle(gps, 2) * (words(gps, 1) === "S" ? -1 : 1);
  const lng = angle(gps, 4) * (words(gps, 3) === "W" ? -1 : 1);
  // A camera without a fix writes zeros.
  const known = isLatitude(lat) && isLongitude(lng) && !(lat === 0 && lng === 0);
  const day = /^(\d{4}):(\d{2}):(\d{2})/.exec(words(details, 0x9003) || words(main, 0x0132));
  return {
    at: known ? { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) } : null,
    takenOn: day && isDay(`${day[1]}-${day[2]}-${day[3]}`) ? `${day[1]}-${day[2]}-${day[3]}` : null,
  };
}

/** A real day that is not still to come. */
export function isDay(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = Date.parse(`${value}T00:00:00Z`);
  return !Number.isNaN(time) && new Date(time).toISOString().startsWith(value) && time > 0 && time < Date.now() + 86_400_000;
}

/** Google's description of a 360 photo, as attributes or elements. */
function readPanorama(xmp: string): Panorama | null {
  if (!/equirectangular/i.test(xmp)) return null;
  const number = (name: string) => Number(new RegExp(`GPano:${name}(?:="|>)\\s*(\\d+)`).exec(xmp)?.[1] ?? NaN);
  const [fullWidth, fullHeight] = [number("FullPanoWidthPixels"), number("FullPanoHeightPixels")];
  if (!(fullWidth > 0 && fullHeight > 0)) return null;
  return { fullWidth, fullHeight, left: number("CroppedAreaLeftPixels") || 0, top: number("CroppedAreaTopPixels") || 0 };
}

/** Never throws: a photo that says nothing, or says it wrongly, has no facts. */
export function readPhotoFacts(bytes: ArrayBuffer): PhotoFacts {
  const facts: PhotoFacts = { at: null, takenOn: null, panorama: null };
  const view = new DataView(bytes);
  if (view.byteLength < 4 || view.getUint16(0) !== 0xffd8) return facts;
  const text = (from: number, length: number) => new TextDecoder("latin1").decode(new Uint8Array(bytes, from, Math.max(0, Math.min(length, view.byteLength - from))));
  for (let at = 2; at + 4 <= view.byteLength; ) {
    const marker = view.getUint16(at);
    // The picture itself begins here.
    if (marker === 0xffda || marker >> 8 !== 0xff) break;
    const length = view.getUint16(at + 2);
    if (length < 2) break;
    if (marker === 0xffe1) {
      const name = text(at + 4, 28);
      if (name.startsWith("Exif\0\0")) {
        try {
          Object.assign(facts, readExif(view, at + 10));
        } catch {
          // Cut off or written wrongly.
        }
      } else if (name.startsWith("http://ns.adobe.com/xap/1.0/")) facts.panorama ??= readPanorama(text(at + 4, length));
    }
    at += 2 + length;
  }
  return facts;
}

/** The whole view around is twice as wide as high. */
export const isWholeView = (width: number, height: number) => height > 0 && Math.abs(width / height - 2) < 0.02;
