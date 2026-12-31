#!/usr/bin/env node
/**
 * Renews data/places/cemeteries.json from OpenStreetMap (ODbL), through the
 * public query service of the University of Freiburg: name, kind and place, and
 * where the map draws one, the area, a simplified outline and the object on the
 * map. The workflow "Cemeteries from the open map" runs it every month.
 * It also adds the cemeteries
 * of data/places/cemeteries-known.json: with coordinates when somebody who knows
 * the place gave them, otherwise only the commune is known.
 *
 *   node scripts/update-cemeteries.mjs                 # download and write
 *   node scripts/update-cemeteries.mjs --cache <dir>   # keep the answers there, use those that are
 *
 * The service allows a few minutes of work per hour for each address: a refused
 * question is asked again when it says so, which can take a while.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// The same service at two addresses; QLEVER_URL picks another.
const SERVICES = process.env.QLEVER_URL ? [process.env.QLEVER_URL] : ["https://qlever.dev/api/osm-planet", "https://qlever.cs.uni-freiburg.de/api/osm-planet"];
const AGENT = "giapha-os cemetery list (+https://github.com/minhtuancn/giapha-os)";
const PLACES = new URL("../data/places/vietnam.json", import.meta.url);
const KNOWN = new URL("../data/places/cemeteries-known.json", import.meta.url);
const FILE = new URL("../data/places/cemeteries.json", import.meta.url);
const cache = process.argv.includes("--cache") ? process.argv[process.argv.indexOf("--cache") + 1] : null;
if (cache) mkdirSync(cache, { recursive: true });

const PREFIXES = `PREFIX osmkey: <https://www.openstreetmap.org/wiki/Key:>
PREFIX geo: <http://www.opengis.net/ont/geosparql#>
PREFIX geof: <http://www.opengis.net/def/function/geosparql/>`;
const GRAVES = "[Nn]gh[iĩ]a|[Ll]iệt [Ss]|[ĐđD]ất [Tt]hánh|[Mm]ộ |[Ll]ăng ";
const QUESTIONS = {
  communes: `SELECT ?o ?n ?g WHERE { ?o osmkey:boundary "administrative" ; osmkey:name ?n ; geo:hasGeometry/geo:asWKT ?g . FILTER(REGEX(?n,"^(Xã|Phường|Đặc khu) ")) }`,
  cemeteries: `SELECT ?o ?n (geof:centroid(?g) AS ?c) ?g WHERE { ?o osmkey:landuse "cemetery" ; osmkey:name ?n ; geo:hasGeometry/geo:asWKT ?g . FILTER(REGEX(?n,"${GRAVES}")) }`,
  graveyards: `SELECT ?o ?n (geof:centroid(?g) AS ?c) ?g WHERE { ?o osmkey:amenity "grave_yard" ; osmkey:name ?n ; geo:hasGeometry/geo:asWKT ?g . FILTER(REGEX(?n,"${GRAVES}")) }`,
  tombs: `SELECT ?o ?n (geof:centroid(?g) AS ?c) ?g WHERE { ?o osmkey:historic ?k ; osmkey:name ?n ; geo:hasGeometry/geo:asWKT ?g . FILTER(REGEX(?n,"^(Lăng|Mộ|Khu mộ|Khu lăng|Quần thể lăng|Nghĩa trủng) ")) }`,
};

async function ask(name) {
  const kept = cache && join(cache, `${name}.tsv`);
  if (kept && existsSync(kept)) return rows(readFileSync(kept, "utf8"));
  for (let turn = 0; turn < 20; turn++) {
    const service = SERVICES[turn % SERVICES.length];
    const response = await fetch(service, {
      method: "POST",
      body: new URLSearchParams({ query: `${PREFIXES}\n${QUESTIONS[name]}` }),
      headers: { Accept: "text/tab-separated-values", "User-Agent": AGENT },
      signal: AbortSignal.timeout(300_000),
    });
    const text = await response.text();
    if (response.ok && text.startsWith("?")) {
      if (kept) writeFileSync(kept, text);
      return rows(text);
    }
    const wait = Number(text.match(/retry in (\d+)s/)?.[1] ?? 0);
    if (!wait && turn + 1 < SERVICES.length) {
      console.log(`${name}: ${service} answered HTTP ${response.status}, trying the next address`);
      continue;
    }
    if (!wait) throw new Error(`${name}: HTTP ${response.status} from ${service}. The service may refuse cloud machines: run the workflow on your own runner (variable CEMETERIES_RUNS_ON).`);
    console.log(`${name}: waiting ${wait + 15} s for the service`);
    await new Promise((done) => setTimeout(done, (wait + 15) * 1000));
  }
  throw new Error(`${name}: the service never answered`);
}

const rows = (text) =>
  text
    .normalize("NFC")
    .trim()
    .split("\n")
    .slice(1)
    .map((line) => line.split("\t").map((cell) => cell.replace(/^"|"(@\w+|\^\^.*)?$/g, "")));

const pairs = (text) => [...text.matchAll(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g)].map(([, lng, lat]) => [Number(lng), Number(lat)]);
/** Every ring of the outline; a point is inside when it crosses an odd number of edges. */
const rings = (wkt) => [...wkt.matchAll(/\(([^()]+)\)/g)].map(([, ring]) => pairs(ring));
function inside(shape, lng, lat) {
  if (lng < shape.box[0] || lng > shape.box[2] || lat < shape.box[1] || lat > shape.box[3]) return false;
  let odd = false;
  for (const ring of shape.rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [ax, ay] = ring[i];
      const [bx, by] = ring[j];
      if (ay > lat !== by > lat && lng < ((bx - ax) * (lat - ay)) / (by - ay) + ax) odd = !odd;
    }
  }
  return odd;
}

const plain = (name) =>
  name.toLowerCase().replace(/ - | – |–/g, "-").normalize("NFD").replace(/[\u0300-\u036f]/g, (mark) => ({ "\u0302": "^", "\u0306": "(", "\u031b": "+" })[mark] ?? "").replace(/đ/g, "d_");
/** With the tones, wherever the accent is written: "hoà" and "hòa" are the same. */
const key = (name) =>
  plain(name) + [...name.toLowerCase().normalize("NFD")].filter((letter) => "\u0300\u0301\u0303\u0309\u0323".includes(letter)).join("");

const places = JSON.parse(readFileSync(PLACES, "utf8"));
const far = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;

const answers = {};
// One after the other: the service counts them all together.
for (const name of Object.keys(QUESTIONS)) answers[name] = await ask(name);

const byName = new Map();
for (const [code, province, name] of places.wards) byName.set(key(name), [...(byName.get(key(name)) ?? []), { code, province }]);
const shapes = answers.communes
  .map(([, name, wkt]) => {
    const outline = rings(wkt);
    const points = outline.flat();
    if (!points.length) return null;
    const box = [Infinity, Infinity, -Infinity, -Infinity];
    for (const [x, y] of points) {
      box[0] = Math.min(box[0], x);
      box[1] = Math.min(box[1], y);
      box[2] = Math.max(box[2], x);
      box[3] = Math.max(box[3], y);
    }
    return { name, rings: outline, box, middle: [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2], options: byName.get(key(name)) ?? [] };
  })
  .filter(Boolean);

// Communes that share a name are told apart by the province of their neighbours.
const sure = shapes.filter(({ options }) => options.length === 1);
for (const shape of shapes) {
  if (shape.options.length < 2) {
    shape.code = shape.options[0]?.code ?? null;
    continue;
  }
  const votes = new Map();
  for (const other of sure.toSorted((a, b) => far(a.middle, shape.middle) - far(b.middle, shape.middle)).slice(0, 7)) {
    const { province } = other.options[0];
    votes.set(province, (votes.get(province) ?? 0) + 1);
  }
  const best = shape.options.filter(({ province }) => votes.has(province)).sort((a, b) => votes.get(b.province) - votes.get(a.province));
  shape.code = best[0]?.code ?? null;
}
const round = (value, digits = 5) => Number(value.toFixed(digits));
const communes = new Map();
for (const { code, middle } of shapes) if (code) communes.set(code, [code, round(middle[1], 4), round(middle[0], 4)]);

const bare = (name) => name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/\s+/g, " ");
function kindOf(name, tomb) {
  const text = ` ${bare(name)} `;
  if (/ (liet s[iy]|ls) /.test(text)) return "martyrs";
  if (/ (nghia trung|vo chu|vo danh|dong nhi|mo coi|thai nhi|am linh) /.test(text)) return "unclaimed";
  if (/ (giao xu|giao ho|ho dao|cong giao|dat thanh|tin lanh|cao dai|phat|phat giao|hoi giao|cham|nha tho) |(?<!suoi) chua /.test(text)) return "temple";
  if (tomb || /^ (khu )?lang /.test(text)) return "mausoleum";
  if (/ (thon|lang|xom|ap|ban|xa|khoi|to dan pho) /.test(text)) return "village";
  return "public";
}
/** The tombs of one private family are nobody else's business. */
const PRIVATE = /dòng họ|gia tộc|gia đình|mộ tổ|(?<!\p{L})họ (?!đạo)/iu;
/** Temples of the whale, a lagoon, a flower: "Lăng" is not always a tomb. */
const NOT_A_GRAVE = /nam hải|lăng ông(?! bà chiểu)|lăng cô|bằng lăng|thủy tướng|đài tưởng niệm|nhà bia|đền |nhà tưởng niệm|nhà tang lễ|tượng đài|bia tưởng niệm|^trường |quán/i;

/** Square metres inside a ring of [lng, lat], on a sphere: accurate enough for a cemetery. */
const EARTH = 6_371_008.8;
function ringArea(ring) {
  let sum = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, ay] = ring[j];
    const [bx, by] = ring[i];
    sum += ((bx - ax) * Math.PI) / 180 * (2 + Math.sin((ay * Math.PI) / 180) + Math.sin((by * Math.PI) / 180));
  }
  return Math.abs((sum * EARTH * EARTH) / 2);
}
/** A few corners of an outline that keep its shape (Ramer, Douglas, Peucker), as [lat, lng]. */
const MOST_CORNERS = 16;
function fewCorners(ring) {
  const open = ring.length > 1 && ring[0][0] === ring.at(-1)[0] && ring[0][1] === ring.at(-1)[1] ? ring.slice(0, -1) : ring;
  const away = ([px, py], [ax, ay], [bx, by]) => {
    const [dx, dy] = [bx - ax, by - ay];
    const length = dx * dx + dy * dy;
    const t = length ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / length)) : 0;
    return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
  };
  const keep = (points, tolerance) => {
    if (points.length < 3) return points;
    let [far, at] = [0, 0];
    for (let index = 1; index < points.length - 1; index++) {
      const distance = away(points[index], points[0], points.at(-1));
      if (distance > far) [far, at] = [distance, index];
    }
    return far <= tolerance ? [points[0], points.at(-1)] : [...keep(points.slice(0, at + 1), tolerance).slice(0, -1), ...keep(points.slice(at), tolerance)];
  };
  const closed = [...open, open[0]];
  let tolerance = 0.000005;
  let kept = closed;
  while (kept.length - 1 > MOST_CORNERS) {
    kept = keep(closed, tolerance);
    tolerance *= 2;
  }
  kept = kept.slice(0, -1);
  if (kept.length < 3) return null;
  return kept.map(([lng, lat]) => [round(lat, 6), round(lng, 6)]);
}
/** Each part of a (multi)polygon: its outer ring first, then the holes cut out of it. */
const polygons = (wkt) => [...wkt.matchAll(/\(\s*(\([^()]*\)(?:\s*,\s*\([^()]*\))*)\s*\)/g)].map(([, part]) => rings(part));
const netArea = ([outer, ...holes]) => Math.max(0, ringArea(outer) - holes.reduce((sum, hole) => sum + ringArea(hole), 0));
/**
 * The largest part, its area without its holes, and where it is on the open map.
 * The outline is kept only for a part with no holes: a family's cemetery has one
 * outline, and its area is worked out from it, so a holed one keeps the area alone.
 */
function shapeOf(object, wkt) {
  const osm = /openstreetmap\.org\/((?:way|relation|node)\/\d+)/.exec(object ?? "")?.[1] ?? "";
  if (!/^(MULTI)?POLYGON/.test(wkt ?? "")) return { osm, area: 0, outline: null };
  const largest = polygons(wkt).filter((part) => part[0]?.length >= 4).sort((a, b) => netArea(b) - netArea(a))[0];
  const area = largest ? Math.round(netArea(largest)) : 0;
  return { osm, area, outline: area > 0 && largest.length === 1 ? fewCorners(largest[0]) : null };
}

const found = [];
for (const source of ["cemeteries", "graveyards", "tombs"]) {
  for (const [object, written, point, wkt] of answers[source]) {
    const name = written.replace(/\p{Script=Han}/gu, "").replace(/\s+/g, " ").trim().replace(/(l)iệt s[iỹy](?!\p{L})/giu, "$1iệt sĩ");
    const [at] = pairs(point ?? "");
    if (!at || NOT_A_GRAVE.test(name) || PRIVATE.test(name)) continue;
    const [lng, lat] = at;
    const commune = shapes.find((shape) => shape.code && inside(shape, lng, lat));
    if (!commune) continue;
    // Drawn as an area and marked with a point, or once by each of two people.
    if (found.some((other) => key(other[0]) === key(name) && Math.hypot(other[2] - lat, other[3] - lng) < 0.01)) continue;
    const { osm, area, outline } = shapeOf(object, wkt);
    found.push([name, kindOf(name, source === "tombs"), round(lat), round(lng), commune.code, 0, area, osm, ...(outline ? [outline] : [])]);
  }
}
for (const { name, kind, commune, lat, lng } of JSON.parse(readFileSync(KNOWN, "utf8"))) {
  if (found.some((other) => other[4] === commune && key(other[0]) === key(name))) continue;
  const middle = communes.get(commune);
  if (!middle) throw new Error(`No commune ${commune} for ${name}`);
  found.push(lat && lng ? [name, kind, round(lat), round(lng), commune, 0, 0, ""] : [name, kind, middle[1], middle[2], commune, 1, 0, ""]);
}
found.sort((a, b) => a[4] - b[4] || a[0].localeCompare(b[0], "vi"));

const missing = places.wards.filter(([code]) => !communes.has(code));
console.log(`${found.length} cemeteries, ${found.filter((entry) => entry[1] === "martyrs").length} of martyrs; ${communes.size} of ${places.wards.length} communes on the map`);
if (missing.length) console.log(`Not on the map: ${missing.map(([, , name]) => name).join(", ")}`);
if (communes.size < places.wards.length * 0.98) throw new Error("Too few communes were recognised");

const line = (list) => list.map((entry) => `    ${JSON.stringify(entry)}`).join(",\n");
writeFileSync(
  FILE,
  `{
  "source": "OpenStreetMap contributors, ODbL 1.0",
  "sourceUrl": "https://www.openstreetmap.org/copyright",
  "asOf": "${new Date().toISOString().slice(0, 10)}",
  "communes": [
${line([...communes.values()].sort((a, b) => a[0] - b[0]))}
  ],
  "cemeteries": [
${line(found)}
  ]
}
`,
);
