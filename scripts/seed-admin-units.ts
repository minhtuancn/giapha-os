/**
 * Seed Vietnamese administrative units from provinces.open-api.vn.
 * Falls back gracefully if the API is unreachable.
 *
 * Usage:
 *   npx tsx scripts/seed-admin-units.ts
 *
 * Requirements:
 *   DATABASE_URL and DIRECT_URL must be set in .env
 */

import { PrismaClient } from "@prisma/client";
import * as dotenv from "dotenv";
dotenv.config({ path: ".env" });

const prisma = new PrismaClient();

if (!process.env.DATABASE_URL || !process.env.DIRECT_URL) {
  console.error("Missing DATABASE_URL or DIRECT_URL");
  process.exit(1);
}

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

    try {
      await prisma.province.upsert({
        where: { id: prov.code },
        update: { name: prov.name, code: provinceSlug },
        create: { id: prov.code, name: prov.name, code: provinceSlug },
      });
    } catch (error) {
      console.error(`Province ${prov.code} — ${prov.name}: ${(error as Error).message}`);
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
      for (const commune of chunk) {
        try {
          await prisma.ward.upsert({
            where: { id: commune.id },
            update: {
              provinceId: commune.province_id,
              name: commune.name,
              code: commune.code,
              type: commune.type,
            },
            create: {
              id: commune.id,
              provinceId: commune.province_id,
              name: commune.name,
              code: commune.code,
              type: commune.type,
            },
          });
        } catch (error) {
          console.error(`Wards for province ${prov.code}: ${(error as Error).message}`);
        }
      }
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

  const pCount = await prisma.province.count();
  const cCount = await prisma.ward.count();

  console.log(`Final counts: ${pCount} provinces, ${cCount} wards`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
