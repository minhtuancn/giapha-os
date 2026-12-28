/** Coordinates as people have them: typed, copied from a map, or inside a link to one. */

export interface Coordinates {
  lat: number;
  lng: number;
}

const NUMBER = "(-?\\d{1,3}(?:\\.\\d+)?)";
const PAIR = `${NUMBER}(?: ?(?:,|%2C) ?| )\\+?${NUMBER}`;
/** Longer than any link a map app shares. */
const LONGEST = 4000;

function valid(lat: number, lng: number): Coordinates | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180 || (lat === 0 && lng === 0)) return null;
  return { lat: Number(lat.toFixed(7)), lng: Number(lng.toFixed(7)) };
}

const pair = (match: RegExpMatchArray | null | undefined) => (match ? valid(Number(match[1]), Number(match[2])) : null);

/** 21°02'12.0"N 105°50'05.0"E, as Google Maps writes it. */
function degrees(text: string): Coordinates | null {
  const part = /(\d{1,3})°(?:(\d{1,2})['′’])?(?:(\d{1,2}(?:\.\d{1,9})?)(?:"|″|”|''))?([NSEWBĐT])/giu;
  let lat: number | null = null;
  let lng: number | null = null;
  for (const [, whole, minutes = "0", seconds = "0", letter] of text.replaceAll(" ", "").matchAll(part)) {
    const value = Number(whole) + Number(minutes) / 60 + Number(seconds) / 3600;
    const side = letter.toUpperCase();
    // Vietnamese maps write B(ắc) for north, Đ(ông) and T(ây) for east and west.
    if (side === "N" || side === "S" || side === "B") lat = side === "S" ? -value : value;
    else lng = side === "W" || side === "T" ? -value : value;
  }
  return lat === null || lng === null ? null : valid(lat, lng);
}

/** The place a map link points at, when the link itself says so. */
function inLink(url: URL): Coordinates | null {
  const whole = safeDecode(url.pathname + url.search + url.hash);
  // The pin of a Google place; "@" is only where the map was centred.
  const pins = [...whole.matchAll(new RegExp(`!3d${NUMBER}!4d${NUMBER}`, "g"))];
  const pin = pair(pins.at(-1));
  if (pin) return pin;
  for (const key of ["coordinate", "ll", "q", "query", "destination", "daddr", "sll", "center"]) {
    const found = pair(url.searchParams.get(key)?.match(new RegExp(`^ ?(?:loc:)?${PAIR} ?(?:\\(|$)`)));
    if (found) return found;
  }
  const marker = [url.searchParams.get("mlat"), url.searchParams.get("mlon")];
  if (marker[0] && marker[1]) return valid(Number(marker[0]), Number(marker[1]));
  return (
    pair(whole.match(new RegExp(`/(?:place|search|dir/[^/]*)/${PAIR}`))) ??
    pair(whole.match(new RegExp(`@${PAIR}`))) ??
    pair(whole.match(new RegExp(`#map=[\\d.]+/${NUMBER}/${NUMBER}`)))
  );
}

function safeDecode(text: string) {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

/** The first link in what was pasted: a phone shares the name of the place along with it. */
export function linkIn(text: string): URL | null {
  const found = text.match(/https?:\/\/[^\s<>"]+/i)?.[0] ?? text.trim().match(/^(?:www\.|maps\.|goo\.gl)[^\s]+$/i)?.[0];
  if (!found) return null;
  try {
    return new URL(/^https?:/i.test(found) ? found : `https://${found}`);
  } catch {
    return null;
  }
}

export function readCoordinates(pasted: string): Coordinates | null {
  if (pasted.length > LONGEST) return null;
  const text = pasted.trim().split(/\s+/).join(" ");
  const link = linkIn(text);
  if (link) return inLink(link);
  const plain = text.replace(/^geo:/i, "").replace(/[()]/g, "").split("?")[0].trim();
  return degrees(plain) ?? pair(plain.match(new RegExp(`^${PAIR}$`)));
}

/** Short links say nothing themselves; the service has to be asked where they lead. */
const MAP_HOSTS = [
  "maps.app.goo.gl",
  "goo.gl",
  "g.co",
  "maps.apple",
  "maps.apple.com",
  "beta.maps.apple.com",
  ...["google.com", "google.com.vn"].flatMap((name) => [name, `www.${name}`, `maps.${name}`, `consent.${name}`]),
];

/** The same address with its host taken from the list above, or null for any other. */
export function mapAddress(url: URL): string | null {
  const host = MAP_HOSTS.find((name) => name === url.hostname);
  return host && url.protocol === "https:" && !url.port && !url.username ? `https://${host}${url.pathname}${url.search}` : null;
}
export const isMapLink = (url: URL) => mapAddress(url) !== null;

const RADIUS = 6371;
const radians = (value: number) => (value * Math.PI) / 180;

/** Kilometres as the crow flies. */
export function distance(a: Coordinates, b: Coordinates): number {
  const x = Math.sin(radians(b.lat - a.lat) / 2) ** 2 + Math.cos(radians(a.lat)) * Math.cos(radians(b.lat)) * Math.sin(radians(b.lng - a.lng) / 2) ** 2;
  return 2 * RADIUS * Math.asin(Math.min(1, Math.sqrt(x)));
}
