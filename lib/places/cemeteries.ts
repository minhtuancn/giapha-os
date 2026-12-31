import "server-only";
import data from "@/data/places/cemeteries.json";
import type { CemeteryKind } from "@/lib/graves/overview";
import { type Coordinates, distance } from "./coordinates";
import { communeOf } from "./address";
import { communeName, plainWords, provinceOf, searchPlaces } from "./vietnam";

/** Cemeteries and tombs marked on the open map, and where every commune lies. */

const file = data as unknown as {
  source: string;
  sourceUrl: string;
  asOf: string;
  /** Code of the commune, latitude and longitude of its middle. */
  communes: [number, number, number][];
  /**
   * Name, kind, latitude, longitude, code of the commune, 1 when only the commune is known;
   * then the area in square metres (0 unknown), the object on the open map ("way/123") and,
   * when the map draws it, a simplified outline of [latitude, longitude].
   */
  cemeteries: [string, CemeteryKind, number, number, number, 0 | 1, number?, string?, [number, number][]?][];
};

export const DIRECTORY_SOURCE = { name: file.source, url: file.sourceUrl, asOf: file.asOf };

export interface ListedCemetery extends Coordinates {
  name: string;
  kind: CemeteryKind;
  address: string;
  /** Only the commune is known: the coordinates are its middle. */
  approximate: boolean;
  /** Square metres, as drawn on the open map; null when it is not drawn. */
  area: number | null;
  /** Where it is on the open map, to see who drew it and when. */
  source: string | null;
  /** The outline drawn on the open map, simplified: [latitude, longitude]. */
  outline: [number, number][];
  /** Kilometres from the place asked about. */
  km: number | null;
}

interface Entry extends Omit<ListedCemetery, "km"> {
  words: string[];
}

let entries: Entry[] | null = null;
const index = () =>
  (entries ??= file.cemeteries.map(([name, kind, lat, lng, commune, approximate, area, osm, outline]) => {
    const address = communeName(commune) ?? "";
    return {
      name,
      kind,
      lat,
      lng,
      approximate: approximate === 1,
      address,
      area: area || null,
      source: osm ? `https://www.openstreetmap.org/${osm}` : null,
      outline: outline ?? [],
      words: plainWords(`${name} ${address}`),
    };
  }));

let middles: Map<string, Coordinates> | null = null;
function allMiddles(): Map<string, Coordinates> {
  if (middles) return middles;
  middles = new Map();
  const provinces = new Map<string, Coordinates[]>();
  for (const [code, lat, lng] of file.communes) {
    const name = communeName(code);
    if (!name) continue;
    middles.set(name, { lat, lng });
    const province = name.split(", ").at(-1)!;
    provinces.set(province, [...(provinces.get(province) ?? []), { lat, lng }]);
  }
  for (const [province, list] of provinces) {
    const mean = (pick: (at: Coordinates) => number) => list.reduce((sum, at) => sum + pick(at), 0) / list.length;
    middles.set(province, { lat: mean(({ lat }) => lat), lng: mean(({ lng }) => lng) });
  }
  return middles;
}
/** The middle of a commune, or of all communes of a province. */
export const middleOf = (label: string): Coordinates | null => allMiddles().get(label) ?? null;

const KIND = /^\s*(?:tỉnh|thành phố|thị xã|thị trấn|quận|huyện|xã|phường|đặc khu) /iu;

/** Where an address lies, as near as its commune or province tells; earlier names are known too. */
export function whereabouts(address: string): Coordinates | null {
  const commune = communeOf(address);
  const known = middleOf(commune);
  if (known) return known;
  // The search is made for typing and also finds the same words in another order.
  const named = (text: string) => plainWords(text.split(",")[0].replace(KIND, "")).join(" ");
  const first = searchPlaces(commune, 8).places.find(({ label, before }) => middleOf(label) && named(before ?? label) === named(commune));
  const label = first?.label ?? provinceOf(address);
  return label ? middleOf(label) : null;
}

/** The province of the commune whose middle is nearest; null far from all of them. */
export function provinceAt(at: Coordinates): string | null {
  let best: string | null = null;
  let least = 40;
  for (const [name, middle] of allMiddles()) {
    const km = name.includes(", ") ? distance(at, middle) : Infinity;
    if (km < least) [best, least] = [name, km];
  }
  return best && best.split(", ").at(-1)!;
}

export interface CemeterySearch {
  /** The place that distances are counted from, when it was found by its name. */
  near: string | null;
  at: Coordinates | null;
  cemeteries: ListedCemetery[];
}

/** Words that say nothing about which cemetery is meant. */
const COMMON = new Set(["nghia", "trang", "dia", "liet", "si", "sy", "lang", "mo", "khu"]);

/**
 * Cemeteries by name, or those nearest to a hometown (its present or earlier
 * name) or to coordinates. Names that hold every word come first.
 */
export function searchCemeteries({ q = "", at = null, kind = null, limit = 20 }: { q?: string; at?: Coordinates | null; kind?: CemeteryKind | null; limit?: number }): CemeterySearch {
  const wanted = plainWords(q.slice(0, 200));
  const list = index().filter((entry) => !kind || entry.kind === kind);
  const named = wanted.length ? list.filter(({ words }) => wanted.every((word) => words.includes(word))) : [];

  let near: string | null = null;
  let from = at;
  if (!from && wanted.some((word) => !COMMON.has(word))) {
    // "nghĩa trang liệt sĩ Giao Thủy" is about Giao Thủy.
    const place = q.replace(/^\s*(?:nghĩa trang|nghĩa địa|khu mộ|lăng mộ)?\s*(?:liệt s[ĩỹ]|nhân dân)?\s*/iu, "");
    const match = searchPlaces(place, 8).places.find(({ label }) => middleOf(label));
    if (match) {
      near = match.label;
      from = middleOf(match.label);
    }
  }
  const km = (entry: Entry) => (from ? Math.round(distance(from, entry) * 10) / 10 : null);
  const show = ({ words: _words, ...entry }: Entry): ListedCemetery => ({ ...entry, km: km({ ...entry, words: [] }) });
  const byDistance = (a: ListedCemetery, b: ListedCemetery) => (a.km ?? 0) - (b.km ?? 0);

  // The name as it was typed goes before one that only holds the same words.
  const typed = ` ${wanted.join(" ")} `;
  const asTyped = ({ words }: Entry) => ` ${words.join(" ")} `.includes(typed);
  const first = [named.filter(asTyped), named.filter((entry) => !asTyped(entry))].flatMap((some) => some.map(show).sort(byDistance));
  const taken = new Set(named);
  const around = from ? list.filter((entry) => !taken.has(entry)).map(show).sort(byDistance) : [];
  return { near, at: from, cemeteries: (at ? [...first, ...around].sort(byDistance) : [...first, ...around]).slice(0, limit) };
}
