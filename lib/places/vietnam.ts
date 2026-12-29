import "server-only";
import data from "@/data/places/vietnam.json";
import type { Province, Ward } from "@/types";

/** Provinces and communes of Vietnam as they are today, and what they were called before. */

export interface PlaceMatch {
  /** The address to write, e.g. "Xã Giao Thủy, Tỉnh Ninh Bình". */
  label: string;
  /** The earlier name that was found, when it is not the one in use. */
  before: string | null;
  /** The earlier commune was divided: only a part of it lies here. */
  partial: boolean;
}

const file = data as unknown as {
  source: string;
  sourceUrl: string;
  asOf: string;
  provinces: [number, string][];
  wards: [number, number, string][];
  old: [string, string, string, number[]][];
};

export const PLACES_SOURCE = { name: file.source, url: file.sourceUrl, asOf: file.asOf };

const shortName = (name: string) => name.replace(/^(Tỉnh|Thành phố|Thị xã|Thị trấn|Quận|Huyện|Xã|Phường|Đặc khu) /, "");
const byName = (a: { name: string }, b: { name: string }) =>
  shortName(a.name).localeCompare(shortName(b.name), "vi", { numeric: true });

export const provinces: Province[] = file.provinces
  .map(([id, name]) => ({ id, name, code: String(id).padStart(2, "0") }))
  .sort(byName);

const wards: Ward[] = file.wards
  .map(([id, province_id, name]) => ({
    id,
    province_id,
    name,
    code: String(id).padStart(5, "0"),
    type: name.startsWith("Phường") ? ("phuong" as const) : name.startsWith("Đặc khu") ? ("dac_khu" as const) : ("xa" as const),
  }))
  .sort(byName);

export const wardCount = wards.length;

export function wardsOf(provinceId: number): Ward[] {
  return wards.filter((ward) => ward.province_id === provinceId);
}

let labels: Map<number, string> | null = null;
/** "Xã Giao Thủy, Tỉnh Ninh Bình" for the code of a commune. */
export function communeName(code: number): string | null {
  if (!labels) {
    const provinceName = new Map(file.provinces);
    labels = new Map(file.wards.map(([id, province, name]) => [id, `${name}, ${provinceName.get(province)}`]));
  }
  return labels.get(code) ?? null;
}

const lower = (text: string) => text.normalize("NFC").toLowerCase();
const plain = (text: string) => lower(text).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\u0111/g, "d");
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
export const plainWords = (text: string) => plain(text).split(/[^\p{L}\p{N}]+/u).filter(Boolean);

interface Entry extends PlaceMatch {
  words: string[];
  /** Name without its kind, to put "Hòa Bình" itself before places that only mention it. */
  name: string;
  accented: string;
  rank: number;
}

let entries: Entry[] | null = null;

function index(): Entry[] {
  if (entries) return entries;
  const list: Entry[] = [];
  const add = (label: string, name: string, before: string | null, partial: boolean, rank: number, also = "") => {
    const text = before ?? label;
    list.push({ label, before, partial, rank, name: plain(shortName(name)), accented: lower(text), words: plainWords(`${text} ${also}${/Hồ Chí Minh/.test(text) ? " tphcm hcm tp" : ""}`) });
  };
  const provinceName = new Map(file.provinces);
  const ward = new Map(file.wards.map(([id, province, name]) => [id, { name, province, label: `${name}, ${provinceName.get(province)}` }]));

  for (const [, name] of file.provinces) add(name, name, null, false, 0);
  for (const { name, label } of ward.values()) add(label, name, null, false, 1);

  // An earlier province became the one that most of its communes are in.
  const joined = new Map<string, Map<number, number>>();
  for (const [name, district, province, codes] of file.old) {
    for (const code of codes) {
      const now = ward.get(code)!;
      const before = [name, district, province || provinceName.get(now.province)].filter(Boolean).join(", ");
      if (before !== now.label) add(now.label, name, before, codes.length > 1, 2, shortName(provinceName.get(now.province)!));
      if (!province) continue;
      const counts = joined.get(province) ?? new Map<number, number>();
      joined.set(province, counts.set(now.province, (counts.get(now.province) ?? 0) + 1));
    }
  }
  const current = new Set(file.provinces.map(([, name]) => shortName(name)));
  for (const [province, counts] of joined) {
    if (current.has(shortName(province))) continue;
    const [now] = [...counts].sort((a, b) => b[1] - a[1])[0];
    add(provinceName.get(now)!, province, province, false, 0);
  }
  return (entries = list);
}

/** The province of today that an address ends in, also when it names an earlier one. */
export function provinceOf(address: string): string | null {
  for (const part of address.split(",").reverse()) {
    const text = part.trim();
    // "Xã Hòa Bình" is not the province of that name.
    if (!text || /^(xã|phường|thị trấn|đặc khu|thị xã|huyện|quận|thôn|ấp|xóm|làng|đường) /iu.test(text)) continue;
    const name = plain(text).replace(/^(tinh|thanh pho|tp)[ .]+/, "").replace(/\s+/g, " ");
    const found = index().find((entry) => entry.rank === 0 && entry.name === name);
    if (found) return found.label;
  }
  return null;
}

function find(text: string, limit: number): PlaceMatch[] {
  const wanted = plainWords(text);
  if (wanted.join("").length < 2) return [];
  const last = wanted.length - 1;
  const fits = (entry: Entry) =>
    wanted.every((word, at) =>
      at === last && !/^\d+$/.test(word) ? entry.words.some((own) => own.startsWith(word)) : entry.words.includes(word),
    );
  const typed = lower(text).trim();
  const bare = plain(shortName(capital(text.split(",")[0].trim())));
  const score = (entry: Entry) =>
    (entry.name === bare ? 0 : entry.name.startsWith(bare) || bare.startsWith(entry.name) ? 4 : 8) + (entry.accented.includes(typed) ? 0 : 3) + entry.rank;

  const seen = new Set<string>();
  return index()
    .filter(fits)
    .map((entry) => ({ entry, score: score(entry) }))
    .sort((a, b) => a.score - b.score || a.entry.accented.localeCompare(b.entry.accented, "vi", { numeric: true }))
    .filter(({ entry }) => {
      const key = `${entry.before}|${entry.label}`;
      return seen.has(key) ? false : seen.add(key);
    })
    .slice(0, limit)
    .map(({ entry: { label, before, partial } }) => ({ label, before, partial }));
}

const SHORT: Record<string, string> = { x: "xã", p: "phường", h: "huyện", q: "quận", t: "tỉnh", tt: "thị trấn", tx: "thị xã", tp: "thành phố" };
const KIND = "(?:xã|phường|thị trấn|đặc khu|xa|phuong|thi tran|dac khu)\\s|(?:x|p|tt)\\.";
const CUT = new RegExp(`,\\s*|\\s+(?=${KIND})`, "giu");
const LEADING_KIND = /(^|,\s*)(?:xã|phường|thị trấn|đặc khu|quận|huyện|thị xã|thành phố|tỉnh|xa|phuong|thi tran|huyen|thi xa|thanh pho|tp)\s+/giu;

/**
 * Places for an address being typed. The hamlet or house number in front is
 * recognised as the part that names no commune, and handed back in `keep`.
 */
export function searchPlaces(address: string, limit = 8): { keep: string; places: PlaceMatch[] } {
  const text = address.normalize("NFC").slice(0, 200);
  const starts = [0];
  for (const match of text.matchAll(CUT)) starts.push(match.index + match[0].length);
  for (const start of starts.slice(0, 12)) {
    const part = text.slice(start).replace(/(^|[\s,])(x|p|h|q|tt|tx|tp|t)\.\s*/giu, (_, before, kind) => `${before}${SHORT[kind.toLowerCase()]} `);
    // "Xã" may have become "Phường" since: look again without the kind.
    for (const query of [part, part.replace(LEADING_KIND, "$1")]) {
      const places = find(query, limit);
      if (places.length) return { keep: text.slice(0, start).replace(/[\s,]+$/, ""), places };
    }
  }
  return { keep: text, places: [] };
}
