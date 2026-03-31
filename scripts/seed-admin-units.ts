/**
 * Seed Vietnamese administrative units from provinces.open-api.vn.
 * Falls back gracefully if the API is unreachable.
 *
 * Usage:
 *   npx tsx scripts/seed-admin-units.ts
 *
 * Requirements:
 *   SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set in .env
 */

import { createClient } from "@supabase/supabase-js";
import * as dotenv from "dotenv";
dotenv.config({ path: ".env" });

const SUPABASE_URL = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const SERVICE_KEY  = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";

if (!SUPABASE_URL || !SERVICE_KEY) {
  console.error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SERVICE_KEY);

interface ApiCommune {
  code:          number;
  name:          string;
  codename:      string;
  division_type: string;
}

interface ApiProvince {
  code:     number;
  name:     string;
  codename: string;
  wards:    ApiCommune[];
}

function slugify(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function normalizeType(divisionType: string): "xa" | "phuong" | "thi-tran" {
  const t = divisionType.toLowerCase().replace(/\s+/g, "-");
  if (t.includes("phuong") || t.includes("phường")) return "phuong";
  if (t.includes("thi-tran") || t.includes("thị-trấn") || t.includes("thi_tran")) return "thi-tran";
  return "xa";
}

async function fetchFromAPI(): Promise<ApiProvince[]> {
  console.log("Fetching from provinces.open-api.vn...");
  const res = await fetch("https://provinces.open-api.vn/api/?depth=2", {
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json() as Promise<ApiProvince[]>;
}

async function seed(provinces: ApiProvince[]): Promise<void> {
  console.log(`Seeding ${provinces.length} provinces...`);

  for (const prov of provinces) {
    const provinceSlug = slugify(prov.name);

    const { error: pErr } = await supabase
      .from("provinces")
      .upsert({ id: prov.code, name: prov.name, code: provinceSlug }, { onConflict: "id" });

    if (pErr) {
      console.error(`Province ${prov.code} — ${prov.name}: ${pErr.message}`);
      continue;
    }

    const communeRows = (prov.wards ?? []).map((w) => ({
      id:          w.code,
      province_id: prov.code,
      name:        w.name,
      code:        slugify(w.name),
      type:        normalizeType(w.division_type),
    }));

    if (communeRows.length === 0) continue;

    for (let i = 0; i < communeRows.length; i += 500) {
      const chunk = communeRows.slice(i, i + 500);
      const { error: cErr } = await supabase
        .from("communes")
        .upsert(chunk, { onConflict: "id" });
      if (cErr) console.error(`Communes for province ${prov.code}: ${cErr.message}`);
    }

    process.stdout.write(".");
  }

  console.log("\nDone.");
}

async function main(): Promise<void> {
  let provinces: ApiProvince[];
  try {
    provinces = await fetchFromAPI();
  } catch (err) {
    console.warn(`API fetch failed (${(err as Error).message}). No fallback JSON bundled — run migration SQL for minimal seed data.`);
    process.exit(0);
  }

  await seed(provinces);

  const { count: pCount } = await supabase
    .from("provinces")
    .select("*", { count: "exact", head: true });
  const { count: cCount } = await supabase
    .from("communes")
    .select("*", { count: "exact", head: true });

  console.log(`Final counts: ${pCount} provinces, ${cCount} communes`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
