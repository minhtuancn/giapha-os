#!/usr/bin/env node
/**
 * Renews data/places/vietnam.json, the list of provinces and communes.
 *
 *   node scripts/update-places.mjs           # download, compare, write
 *   node scripts/update-places.mjs --check   # download and compare only
 *
 * The codes are those of Decision 19/2025/QĐ-TTg. A second, independent list
 * is read as well: the two must hold the same codes in the same provinces.
 */
import { readFileSync, writeFileSync } from "node:fs";

const FILE = new URL("../data/places/vietnam.json", import.meta.url);
const SOURCE = "https://diachiviet.com/wp-content/uploads/dvc/open-data";
const SECOND = "https://provinces.open-api.vn/api/v2/?depth=2";

async function json(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(60_000) });
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return JSON.parse((await response.text()).replace(/^\uFEFF/, "").normalize("NFC"));
}

const [provinces, communes, earlier, second] = await Promise.all([
  json(`${SOURCE}/tinh.json`),
  json(`${SOURCE}/xa.json`),
  json(`${SOURCE}/xa-cu-moi.json`),
  json(SECOND),
]);

const capital = (name) => name.charAt(0).toUpperCase() + name.slice(1);
const wards = communes.dong.map((row) => [Number(row.ma_xa), Number(row.ma_tinh), capital(row.ten)]);
const known = new Set(wards.map(([code]) => code));

const inSecond = new Map(second.flatMap((province) => province.wards.map((ward) => [ward.code, province.code])));
const mismatched = wards.filter(([code, province]) => inSecond.get(code) !== province);
if (mismatched.length || inSecond.size !== wards.length) {
  console.error(`The two lists differ: ${wards.length} and ${inSecond.size} communes, ${mismatched.length} not matching.`);
  process.exit(1);
}

const old = new Map();
for (const row of earlier.dong) {
  const code = Number(row.ma_xa_moi);
  if (!known.has(code)) throw new Error(`Unknown commune ${row.ma_xa_moi}`);
  const key = [row.ten_xa_cu, row.quan_huyen_cu, row.tinh_cu, row.tinh_cu ? "" : row.ma_tinh].join("|");
  const entry = old.get(key) ?? [row.ten_xa_cu, row.quan_huyen_cu, row.tinh_cu, []];
  if (!entry[3].includes(code)) entry[3].push(code);
  old.set(key, entry);
}

const next = {
  source: "Địa Chỉ Việt (diachiviet.com), dữ liệu mở đơn vị hành chính, CC BY 4.0",
  sourceUrl: "https://diachiviet.com/du-lieu-mo/",
  asOf: communes.du_lieu_den.split("/").reverse().join("-"),
  provinces: provinces.dong.map((row) => [Number(row.ma_tinh), row.ten_day_du]),
  wards,
  old: [...old.values()],
};

let before = { wards: [], provinces: [] };
try {
  before = JSON.parse(readFileSync(FILE, "utf8"));
} catch {
  // The first run has nothing to compare with.
}
const names = new Map([...before.provinces, ...before.wards.map(([code, , name]) => [code + 1000, name])]);
const changed = [...next.provinces, ...wards.map(([code, , name]) => [code + 1000, name])].filter(([code, name]) => names.get(code) !== name);
console.log(`${next.provinces.length} provinces, ${wards.length} communes, ${next.old.length} earlier names, as of ${next.asOf}; ${changed.length} new or renamed`);
if (names.size) for (const [code, name] of changed.slice(0, 60)) console.log(`  ${names.get(code) ?? "(new)"} -> ${name}`);

if (!process.argv.includes("--check")) {
  const rows = (list) => `[\n${list.map((row) => JSON.stringify(row)).join(",\n")}\n]`;
  const { provinces: p, wards: w, old: o, ...head } = next;
  writeFileSync(FILE, `${JSON.stringify(head).slice(0, -1)},\n"provinces":${rows(p)},\n"wards":${rows(w)},\n"old":${rows(o)}}\n`);
}
