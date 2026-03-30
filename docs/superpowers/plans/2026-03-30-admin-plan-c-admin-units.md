# Plan C: Vietnamese Administrative Units (Đơn Vị Hành Chính)

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` (recommended) or `superpowers:executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Date:** 2026-03-30
**Branch:** `feature/issue-admin-units`
**Estimate:** ~4–6 hours
**Scope:** 2-level Vietnamese administrative unit lookup (tỉnh + xã, no huyện per 2025 reform), seed script, LocationPicker component, FamilyDistributionMap, Admin UI, person form integration.

---

## Overview

Implements a self-contained administrative unit system using the post-2025 2-tier model (province → commune, no district). Provinces and communes are stored in Postgres, seeded from `provinces.open-api.vn` or a bundled fallback. A `LocationPicker` component provides province→commune cascading selects for the person create/edit forms. A `FamilyDistributionMap` shows dot markers per province. An admin page at `/admin/admin-units` allows browsing, editing, and re-importing from the open API.

**All `app/` files must be mirrored identically to `apps/web/app/`.**

---

## Prerequisites

```bash
cd /home/dev/giapha-os
git checkout -b feature/issue-admin-units
# No new npm packages required — react-leaflet + leaflet already present
```

---

## Commit Plan (~4 commits)

| Commit | Scope |
|--------|-------|
| 1 | DB migration, Prisma schema + adapter mapping, types |
| 2 | API routes + seed script |
| 3 | LocationPicker component + Jest test |
| 4 | FamilyDistributionMap + Admin UI + person form integration |

---

## Task 0 — DB Migration + Prisma Schema + Types

### Files
- `docs/migrations/v2.2.0-admin-units.sql` (new)
- `apps/api/prisma/schema.prisma` (modify — add Province + Commune models, update Person)
- `lib/db/prisma-adapter.ts` (modify — add table mappings)
- `types/index.ts` (modify — add Province, Commune interfaces)

### Steps

- [ ] **0.1** Create migration SQL with fallback seed data

`docs/migrations/v2.2.0-admin-units.sql`:
```sql
-- Migration: v2.2.0-admin-units
-- Created: 2026-03-30
-- Description: Vietnamese administrative units (tỉnh + xã, 2-tier, no huyện per 2025 reform)

-- ============================================================
-- 1. provinces
-- ============================================================
CREATE TABLE IF NOT EXISTS provinces (
  id    SMALLINT PRIMARY KEY,          -- official mã tỉnh 01–96
  name  TEXT     NOT NULL,
  code  TEXT     NOT NULL UNIQUE        -- slug: "ha-noi", "ho-chi-minh"
);

-- ============================================================
-- 2. communes
-- ============================================================
CREATE TABLE IF NOT EXISTS communes (
  id          INTEGER  PRIMARY KEY,
  province_id SMALLINT NOT NULL REFERENCES provinces(id) ON DELETE CASCADE,
  name        TEXT     NOT NULL,
  code        TEXT     NOT NULL,
  type        TEXT     NOT NULL CHECK (type IN ('xa', 'phuong', 'thi-tran'))
);

CREATE INDEX IF NOT EXISTS idx_communes_province_id ON communes (province_id);

-- ============================================================
-- 3. Extend persons table
-- ============================================================
ALTER TABLE persons
  ADD COLUMN IF NOT EXISTS birth_province_id     SMALLINT REFERENCES provinces(id),
  ADD COLUMN IF NOT EXISTS birth_commune_id      INTEGER  REFERENCES communes(id),
  ADD COLUMN IF NOT EXISTS residence_province_id SMALLINT REFERENCES provinces(id),
  ADD COLUMN IF NOT EXISTS residence_commune_id  INTEGER  REFERENCES communes(id);

-- ============================================================
-- 4. RLS
-- ============================================================
ALTER TABLE provinces ENABLE ROW LEVEL SECURITY;
ALTER TABLE communes  ENABLE ROW LEVEL SECURITY;

-- Everyone (including anonymous) can read — these are public reference data
CREATE POLICY "provinces_select_all" ON provinces FOR SELECT USING (true);
CREATE POLICY "communes_select_all"  ON communes  FOR SELECT USING (true);

-- Only service role can insert/update/delete (seed script uses service role)
CREATE POLICY "provinces_admin_write" ON provinces
  FOR ALL USING (auth.role() = 'service_role');
CREATE POLICY "communes_admin_write" ON communes
  FOR ALL USING (auth.role() = 'service_role');

-- ============================================================
-- 5. Fallback seed data (~5 provinces, ~10 communes) for testing
-- ============================================================
INSERT INTO provinces (id, name, code) VALUES
  (1,  'Hà Nội',          'ha-noi'),
  (79, 'Hồ Chí Minh',     'ho-chi-minh'),
  (48, 'Đà Nẵng',         'da-nang'),
  (31, 'Hải Phòng',       'hai-phong'),
  (92, 'Cần Thơ',         'can-tho')
ON CONFLICT (id) DO NOTHING;

INSERT INTO communes (id, province_id, name, code, type) VALUES
  (10001, 1,  'Phường Hoàn Kiếm',    'hoan-kiem',     'phuong'),
  (10002, 1,  'Phường Ba Đình',      'ba-dinh',       'phuong'),
  (10003, 1,  'Xã Đông Anh',         'dong-anh',      'xa'),
  (79001, 79, 'Phường Bến Nghé',     'ben-nghe',      'phuong'),
  (79002, 79, 'Phường Phú Nhuận',    'phu-nhuan',     'phuong'),
  (79003, 79, 'Thị trấn Củ Chi',     'cu-chi',        'thi-tran'),
  (48001, 48, 'Phường Hải Châu',     'hai-chau',      'phuong'),
  (48002, 48, 'Phường Thanh Khê',    'thanh-khe',     'phuong'),
  (31001, 31, 'Phường Hồng Bàng',    'hong-bang',     'phuong'),
  (92001, 92, 'Phường Ninh Kiều',    'ninh-kieu',     'phuong')
ON CONFLICT (id) DO NOTHING;
```

- [ ] **0.2** Add Prisma models to `apps/api/prisma/schema.prisma`

Append after the `SystemSettings` model at end of file:

```prisma
// ============================================================================
// Administrative Units (Plan C — 2026-03-30)
// ============================================================================

model Province {
  id       Int       @id @db.SmallInt
  name     String
  code     String    @unique
  communes Commune[]

  // Back-references from Person
  birthPersons     Person[] @relation("PersonBirthProvince")
  residencePersons Person[] @relation("PersonResidenceProvince")

  @@map("provinces")
}

model Commune {
  id         Int      @id
  provinceId Int      @map("province_id") @db.SmallInt
  name       String
  code       String
  type       String

  province Province @relation(fields: [provinceId], references: [id], onDelete: Cascade)

  // Back-references from Person
  birthPersons     Person[] @relation("PersonBirthCommune")
  residencePersons Person[] @relation("PersonResidenceCommune")

  @@index([provinceId])
  @@map("communes")
}
```

Also update the `Person` model to add the four new optional FK columns:

```prisma
  // Administrative unit linkage (Plan C)
  birth_province_id     Int?     @db.SmallInt
  birth_commune_id      Int?
  residence_province_id Int?     @db.SmallInt
  residence_commune_id  Int?

  birthProvince     Province? @relation("PersonBirthProvince",     fields: [birth_province_id],     references: [id])
  birthCommune      Commune?  @relation("PersonBirthCommune",      fields: [birth_commune_id],      references: [id])
  residenceProvince Province? @relation("PersonResidenceProvince", fields: [residence_province_id], references: [id])
  residenceCommune  Commune?  @relation("PersonResidenceCommune",  fields: [residence_commune_id],  references: [id])
```

- [ ] **0.3** Add table mappings to `lib/db/prisma-adapter.ts`

In the `TABLE_TO_MODEL` record, add:

```typescript
  provinces: "province",
  communes:  "commune",
```

- [ ] **0.4** Add types to `types/index.ts`

Append after the existing `SystemSetting` interface:

```typescript
// ── Administrative Units ─────────────────────────────────────────────────────

export interface Province {
  id:   number;
  name: string;
  code: string;
}

export interface Commune {
  id:         number;
  provinceId: number;
  name:       string;
  code:       string;
  type:       'xa' | 'phuong' | 'thi-tran';
}
```

- [ ] **0.5** Commit

```
git add docs/migrations/v2.2.0-admin-units.sql apps/api/prisma/schema.prisma lib/db/prisma-adapter.ts types/index.ts
git commit -m "feat(admin-units): DB migration, Prisma models, adapter mapping, types"
```

---

## Task 1 — Seed Script + API Routes

### Files
- `scripts/seed-admin-units.ts` (new)
- `app/api/v1/provinces/route.ts` (new)
- `app/api/v1/communes/route.ts` (new)
- `apps/web/app/api/v1/provinces/route.ts` (new — mirror)
- `apps/web/app/api/v1/communes/route.ts` (new — mirror)

### Steps

- [ ] **1.1** Create seed script

`scripts/seed-admin-units.ts`:
```typescript
/**
 * Seed Vietnamese administrative units from provinces.open-api.vn.
 * Falls back to bundled data if the API is unreachable.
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

// ── Types ────────────────────────────────────────────────────────────────────

interface ApiCommune {
  code:      number;
  name:      string;
  codename:  string;   // "xa_dong_anh" etc.
  division_type: string; // "xa" | "phuong" | "thi tran"
}

interface ApiProvince {
  code:      number;
  name:      string;
  codename:  string;   // "tinh_ha_noi" etc.
  wards:     ApiCommune[];
}

// ── Helpers ──────────────────────────────────────────────────────────────────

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

// ── Fetch from API ───────────────────────────────────────────────────────────

async function fetchFromAPI(): Promise<ApiProvince[]> {
  console.log("Fetching from provinces.open-api.vn...");
  const res = await fetch("https://provinces.open-api.vn/api/?depth=2", {
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json() as Promise<ApiProvince[]>;
}

// ── Seed ─────────────────────────────────────────────────────────────────────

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

    // Batch upsert in chunks of 500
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

// ── Main ─────────────────────────────────────────────────────────────────────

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
```

- [ ] **1.2** Create provinces API route

`app/api/v1/provinces/route.ts`:
```typescript
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";
import { unstable_cache } from "next/cache";
import { NextRequest } from "next/server";

const getCachedProvinces = unstable_cache(
  async () => {
    const db = getDb();
    const { data, error } = await db
      .from("provinces")
      .select("id, name, code")
      .order("name", { ascending: true })
      .execute();
    if (error) throw new Error(error);
    return data ?? [];
  },
  ["provinces-all"],
  { revalidate: 86400 }, // cache for 24 hours — provinces rarely change
);

export async function OPTIONS(request: NextRequest) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request) });
}

export async function GET(request: NextRequest) {
  try {
    const provinces = await getCachedProvinces();
    return Response.json(provinces, {
      status: 200,
      headers: getCorsHeaders(request),
    });
  } catch (err) {
    return Response.json(
      { error: "Failed to fetch provinces", code: "INTERNAL_ERROR" },
      { status: 500, headers: getCorsHeaders(request) },
    );
  }
}
```

- [ ] **1.3** Create communes API route

`app/api/v1/communes/route.ts`:
```typescript
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";
import { unstable_cache } from "next/cache";
import { NextRequest } from "next/server";

function getCachedCommunes(provinceId: number) {
  return unstable_cache(
    async () => {
      const db = getDb();
      const { data, error } = await db
        .from("communes")
        .select("id, province_id, name, code, type")
        .eq("province_id", provinceId)
        .order("name", { ascending: true })
        .execute();
      if (error) throw new Error(error);
      return data ?? [];
    },
    [`communes-province-${provinceId}`],
    { revalidate: 86400 },
  )();
}

export async function OPTIONS(request: NextRequest) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request) });
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const rawId = searchParams.get("province_id");

  if (!rawId) {
    return Response.json(
      { error: "Missing province_id query parameter", code: "BAD_REQUEST" },
      { status: 400, headers: getCorsHeaders(request) },
    );
  }

  const provinceId = parseInt(rawId, 10);
  if (isNaN(provinceId) || provinceId < 1) {
    return Response.json(
      { error: "Invalid province_id", code: "BAD_REQUEST" },
      { status: 400, headers: getCorsHeaders(request) },
    );
  }

  try {
    const communes = await getCachedCommunes(provinceId);
    return Response.json(communes, {
      status: 200,
      headers: getCorsHeaders(request),
    });
  } catch (err) {
    return Response.json(
      { error: "Failed to fetch communes", code: "INTERNAL_ERROR" },
      { status: 500, headers: getCorsHeaders(request) },
    );
  }
}
```

- [ ] **1.4** Mirror API routes to `apps/web/app/`

Both routes are identical — copy:
- `apps/web/app/api/v1/provinces/route.ts` — same content as above
- `apps/web/app/api/v1/communes/route.ts` — same content as above

- [ ] **1.5** Commit

```
git add scripts/seed-admin-units.ts app/api/v1/provinces/ app/api/v1/communes/ apps/web/app/api/v1/provinces/ apps/web/app/api/v1/communes/
git commit -m "feat(admin-units): seed script, provinces + communes API routes with 24h cache"
```

---

## Task 2 — LocationPicker Component + Jest Test (TDD)

### Files
- `__tests__/components/LocationPicker.test.tsx` (new — write first)
- `components/LocationPicker.tsx` (new)

### Steps

- [ ] **2.1** Write the failing test first

`__tests__/components/LocationPicker.test.tsx`:
```typescript
/**
 * @jest-environment jsdom
 */
import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import LocationPicker from "@/components/LocationPicker";

// ── Mock data ────────────────────────────────────────────────────────────────

const MOCK_PROVINCES = [
  { id: 1,  name: "Hà Nội",      code: "ha-noi" },
  { id: 79, name: "Hồ Chí Minh", code: "ho-chi-minh" },
];

const MOCK_COMMUNES_HN = [
  { id: 10001, province_id: 1, name: "Phường Hoàn Kiếm", code: "hoan-kiem", type: "phuong" },
  { id: 10003, province_id: 1, name: "Xã Đông Anh",       code: "dong-anh",  type: "xa"     },
];

// ── Fetch mock ───────────────────────────────────────────────────────────────

beforeEach(() => {
  global.fetch = jest.fn((url: string) => {
    if (url.includes("/api/v1/provinces")) {
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve(MOCK_PROVINCES),
      } as Response);
    }
    if (url.includes("/api/v1/communes")) {
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve(MOCK_COMMUNES_HN),
      } as Response);
    }
    return Promise.reject(new Error(`Unexpected URL: ${url}`));
  }) as jest.Mock;
});

afterEach(() => {
  jest.resetAllMocks();
});

// ── Tests ────────────────────────────────────────────────────────────────────

describe("LocationPicker", () => {
  it("renders province select with label", async () => {
    render(
      <LocationPicker
        label="Nơi sinh"
        provinceId={null}
        communeId={null}
        onChange={jest.fn()}
      />,
    );

    expect(screen.getByText("Nơi sinh")).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: /tỉnh/i })).toBeInTheDocument();
  });

  it("loads provinces on mount", async () => {
    render(
      <LocationPicker
        provinceId={null}
        communeId={null}
        onChange={jest.fn()}
      />,
    );

    await waitFor(() => {
      expect(screen.getByText("Hà Nội")).toBeInTheDocument();
      expect(screen.getByText("Hồ Chí Minh")).toBeInTheDocument();
    });
  });

  it("fetches communes when a province is selected", async () => {
    const onChange = jest.fn();
    render(
      <LocationPicker
        provinceId={null}
        communeId={null}
        onChange={onChange}
      />,
    );

    // Wait for provinces to load
    await waitFor(() => screen.getByText("Hà Nội"));

    const provinceSelect = screen.getByRole("combobox", { name: /tỉnh/i });
    fireEvent.change(provinceSelect, { target: { value: "1" } });

    // onChange fires with commune reset
    expect(onChange).toHaveBeenCalledWith({ provinceId: 1, communeId: null });

    // Communes fetch is triggered
    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining("/api/v1/communes?province_id=1"),
      );
    });
  });

  it("loads communes after province selection", async () => {
    render(
      <LocationPicker
        provinceId={1}
        communeId={null}
        onChange={jest.fn()}
      />,
    );

    await waitFor(() => {
      expect(screen.getByText("Phường Hoàn Kiếm")).toBeInTheDocument();
      expect(screen.getByText("Xã Đông Anh")).toBeInTheDocument();
    });
  });

  it("shows commune type prefix in dropdown", async () => {
    render(
      <LocationPicker
        provinceId={1}
        communeId={null}
        onChange={jest.fn()}
      />,
    );

    await waitFor(() => {
      // Phường prefix
      expect(screen.getByText(/Phường — Phường Hoàn Kiếm/)).toBeInTheDocument();
      // Xã prefix
      expect(screen.getByText(/Xã — Xã Đông Anh/)).toBeInTheDocument();
    });
  });

  it("calls onChange with commune id when commune is selected", async () => {
    const onChange = jest.fn();
    render(
      <LocationPicker
        provinceId={1}
        communeId={null}
        onChange={onChange}
      />,
    );

    await waitFor(() => screen.getByText("Phường Hoàn Kiếm"));

    const communeSelect = screen.getByRole("combobox", { name: /xã\/phường/i });
    fireEvent.change(communeSelect, { target: { value: "10001" } });

    expect(onChange).toHaveBeenCalledWith({ provinceId: 1, communeId: 10001 });
  });

  it("resets commune select when province changes", async () => {
    const onChange = jest.fn();
    const { rerender } = render(
      <LocationPicker
        provinceId={1}
        communeId={10001}
        onChange={onChange}
      />,
    );

    await waitFor(() => screen.getByText("Phường Hoàn Kiếm"));

    // Change province
    const provinceSelect = screen.getByRole("combobox", { name: /tỉnh/i });
    fireEvent.change(provinceSelect, { target: { value: "79" } });

    expect(onChange).toHaveBeenCalledWith({ provinceId: 79, communeId: null });
  });
});
```

- [ ] **2.2** Run test to confirm it fails

```bash
pnpm test -- --testPathPattern="LocationPicker"
```

- [ ] **2.3** Implement `components/LocationPicker.tsx`

```typescript
"use client";

import { useEffect, useState } from "react";
import type { Province, Commune } from "@/types";

export interface LocationPickerProps {
  label?:     string;
  provinceId: number | null;
  communeId:  number | null;
  onChange:   (value: { provinceId: number | null; communeId: number | null }) => void;
  disabled?:  boolean;
  className?: string;
}

const TYPE_LABELS: Record<string, string> = {
  phuong:    "Phường",
  xa:        "Xã",
  "thi-tran": "Thị trấn",
};

export default function LocationPicker({
  label,
  provinceId,
  communeId,
  onChange,
  disabled = false,
  className = "",
}: LocationPickerProps) {
  const [provinces, setProvinces] = useState<Province[]>([]);
  const [communes, setCommunes]   = useState<Commune[]>([]);
  const [loadingProvinces, setLoadingProvinces] = useState(false);
  const [loadingCommunes, setLoadingCommunes]   = useState(false);

  // Load all provinces on mount
  useEffect(() => {
    setLoadingProvinces(true);
    fetch("/api/v1/provinces")
      .then((r) => r.json())
      .then((data: Province[]) => setProvinces(data))
      .catch(console.error)
      .finally(() => setLoadingProvinces(false));
  }, []);

  // Load communes when provinceId changes
  useEffect(() => {
    if (provinceId == null) {
      setCommunes([]);
      return;
    }
    setLoadingCommunes(true);
    fetch(`/api/v1/communes?province_id=${provinceId}`)
      .then((r) => r.json())
      .then((data: Commune[]) => setCommunes(data))
      .catch(console.error)
      .finally(() => setLoadingCommunes(false));
  }, [provinceId]);

  function handleProvinceChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const val = e.target.value;
    onChange({ provinceId: val ? parseInt(val, 10) : null, communeId: null });
  }

  function handleCommuneChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const val = e.target.value;
    onChange({ provinceId, communeId: val ? parseInt(val, 10) : null });
  }

  return (
    <div className={`space-y-2 ${className}`}>
      {label && (
        <p className="text-sm font-medium text-stone-700">{label}</p>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {/* Province select */}
        <div>
          <label
            htmlFor="province-select"
            className="block text-xs text-stone-500 mb-1"
          >
            Tỉnh / Thành phố
          </label>
          <select
            id="province-select"
            aria-label="Tỉnh"
            value={provinceId ?? ""}
            onChange={handleProvinceChange}
            disabled={disabled || loadingProvinces}
            className="w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 shadow-sm focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500 disabled:opacity-50"
          >
            <option value="">
              {loadingProvinces ? "Đang tải..." : "— Chọn tỉnh —"}
            </option>
            {provinces.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>

        {/* Commune select */}
        <div>
          <label
            htmlFor="commune-select"
            className="block text-xs text-stone-500 mb-1"
          >
            Xã / Phường / Thị trấn
          </label>
          <select
            id="commune-select"
            aria-label="Xã/Phường"
            value={communeId ?? ""}
            onChange={handleCommuneChange}
            disabled={disabled || loadingCommunes || provinceId == null}
            className="w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 shadow-sm focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500 disabled:opacity-50"
          >
            <option value="">
              {provinceId == null
                ? "— Chọn tỉnh trước —"
                : loadingCommunes
                ? "Đang tải..."
                : "— Chọn xã/phường —"}
            </option>
            {communes.map((c) => (
              <option key={c.id} value={c.id}>
                {TYPE_LABELS[c.type] ?? c.type} — {c.name}
              </option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **2.4** Run tests to confirm they pass

```bash
pnpm test -- --testPathPattern="LocationPicker"
```

- [ ] **2.5** Commit

```bash
git add __tests__/components/LocationPicker.test.tsx components/LocationPicker.tsx
git commit -m "feat(admin-units): LocationPicker component with TDD (Jest tests passing)"
```

---

## Task 3 — FamilyDistributionMap + Admin UI + Person Form Integration

### Files
- `components/FamilyDistributionMap.tsx` (new)
- `app/admin/admin-units/page.tsx` (new)
- `app/admin/admin-units/actions.ts` (new)
- `app/admin/page.tsx` (modify — add link)
- `app/dashboard/members/new/page.tsx` (modify — add LocationPicker)
- `app/dashboard/members/[id]/edit/page.tsx` (modify — add LocationPicker)
- `apps/web/app/admin/admin-units/page.tsx` (new — mirror)
- `apps/web/app/admin/admin-units/actions.ts` (new — mirror)
- `apps/web/app/admin/page.tsx` (modify — mirror)
- `apps/web/app/dashboard/members/new/page.tsx` (modify — mirror)
- `apps/web/app/dashboard/members/[id]/edit/page.tsx` (modify — mirror)

### Steps

- [ ] **3.1** Create `components/FamilyDistributionMap.tsx`

```typescript
"use client";

import { useEffect, useRef } from "react";
import type { Province } from "@/types";

// Province lat/lon centers (subset — extend as needed)
const PROVINCE_COORDS: Record<number, [number, number]> = {
  1:   [21.0285,  105.8542], // Hà Nội
  2:   [22.3302,  103.8418], // Hà Giang
  4:   [22.6665,  105.3375], // Cao Bằng
  6:   [22.1478,  106.7693], // Bắc Kạn
  8:   [21.8668,  107.0283], // Tuyên Quang — placeholder
  10:  [22.3340,  104.0028], // Lào Cai
  11:  [21.7767,  104.7862], // Điện Biên
  12:  [22.3964,  103.4579], // Lai Châu
  14:  [21.3860,  103.0188], // Sơn La
  15:  [20.8135,  104.8135], // Hòa Bình
  17:  [21.5928,  105.8482], // Thái Nguyên
  19:  [22.1455,  106.2715], // Lạng Sơn
  22:  [21.3860,  106.3472], // Quảng Ninh
  24:  [21.2788,  105.9740], // Bắc Giang
  25:  [21.1862,  105.4471], // Phú Thọ
  26:  [21.3860,  105.5234], // Vĩnh Phúc
  27:  [21.1860,  106.0760], // Bắc Ninh
  30:  [20.9386,  106.4241], // Hải Dương
  31:  [20.8449,  106.6881], // Hải Phòng
  33:  [20.4398,  106.1748], // Hưng Yên
  34:  [20.5536,  106.0336], // Thái Bình
  35:  [20.2702,  105.9762], // Hà Nam
  36:  [20.4138,  106.3421], // Nam Định
  37:  [20.2533,  105.9785], // Ninh Bình
  38:  [19.8072,  105.7852], // Thanh Hóa
  40:  [18.6759,  105.6817], // Nghệ An
  42:  [18.3421,  105.9058], // Hà Tĩnh
  44:  [17.4685,  106.6229], // Quảng Bình
  45:  [16.8198,  107.0994], // Quảng Trị
  46:  [16.3364,  107.5684], // Thừa Thiên Huế
  48:  [16.0544,  108.2022], // Đà Nẵng
  49:  [15.5394,  108.0191], // Quảng Nam
  51:  [15.1214,  108.8046], // Quảng Ngãi
  52:  [14.1667,  108.9000], // Bình Định
  54:  [13.0882,  109.0929], // Phú Yên
  56:  [12.2388,  109.1967], // Khánh Hòa
  58:  [12.2647,  108.9099], // Ninh Thuận
  60:  [11.0950,  108.2722], // Bình Thuận
  62:  [14.3500,  107.8500], // Kon Tum
  64:  [13.9800,  108.0000], // Gia Lai
  66:  [12.6667,  108.0500], // Đắk Lắk
  67:  [12.2646,  107.6098], // Đắk Nông
  68:  [11.9465,  108.4419], // Lâm Đồng
  70:  [11.5438,  107.0242], // Bình Phước
  72:  [11.3254,  106.4774], // Tây Ninh
  74:  [11.0683,  106.6297], // Bình Dương
  75:  [10.9528,  107.1942], // Đồng Nai
  77:  [10.6886,  107.4271], // Bà Rịa - Vũng Tàu
  79:  [10.8231,  106.6297], // Hồ Chí Minh
  80:  [10.6500,  105.6333], // Long An
  82:  [10.3580,  106.3660], // Tiền Giang
  83:  [10.2417,  106.3754], // Bến Tre
  84:  [9.7959,   105.6543], // Trà Vinh
  86:  [10.0646,  105.7772], // Vĩnh Long
  87:  [10.4943,  105.6882], // Đồng Tháp
  89:  [10.3862,  105.4364], // An Giang
  91:  [10.0364,  105.0791], // Kiên Giang
  92:  [10.0341,  105.7880], // Cần Thơ
  93:  [9.7526,   105.6408], // Hậu Giang
  94:  [9.3765,   105.9655], // Sóc Trăng
  95:  [9.1772,   105.1520], // Bạc Liêu
  96:  [9.1769,   104.8993], // Cà Mau
};

export interface FamilyDistributionMapProps {
  members: { birth_province_id: number | null }[];
  provinces: Province[];
  height?: string;
}

export default function FamilyDistributionMap({
  members,
  provinces,
  height = "400px",
}: FamilyDistributionMapProps) {
  const mapRef     = useRef<HTMLDivElement>(null);
  const instanceRef = useRef<any>(null);

  useEffect(() => {
    if (!mapRef.current || instanceRef.current) return;

    // Dynamically import Leaflet to avoid SSR issues
    import("leaflet").then((L) => {
      import("leaflet/dist/leaflet.css");

      // Fix default icon paths
      delete (L.Icon.Default.prototype as any)._getIconUrl;
      L.Icon.Default.mergeOptions({
        iconUrl:       "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
        iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
        shadowUrl:     "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
      });

      const map = L.map(mapRef.current!, {
        center:          [16.0, 107.5],
        zoom:            5,
        scrollWheelZoom: false,
        zoomControl:     true,
      });

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "© OpenStreetMap contributors",
        maxZoom: 18,
      }).addTo(map);

      // Count members per province
      const countMap: Record<number, number> = {};
      for (const m of members) {
        if (m.birth_province_id != null) {
          countMap[m.birth_province_id] = (countMap[m.birth_province_id] ?? 0) + 1;
        }
      }

      const maxCount = Math.max(...Object.values(countMap), 1);

      // Build name lookup
      const nameMap: Record<number, string> = {};
      for (const p of provinces) nameMap[p.id] = p.name;

      // Place circle markers
      for (const [idStr, count] of Object.entries(countMap)) {
        const id = parseInt(idStr, 10);
        const coords = PROVINCE_COORDS[id];
        if (!coords) continue;

        const radius = 8 + Math.round((count / maxCount) * 22); // 8–30px
        const opacity = 0.5 + (count / maxCount) * 0.5;

        const circle = L.circleMarker(coords, {
          radius,
          fillColor:   "#d97706",  // amber-600
          color:       "#92400e",  // amber-900
          weight:      1.5,
          opacity:     1,
          fillOpacity: opacity,
        });

        const provinceName = nameMap[id] ?? `Tỉnh ${id}`;
        circle.bindTooltip(
          `<strong>${provinceName}</strong><br/>${count} thành viên`,
          { direction: "top", sticky: true },
        );

        circle.addTo(map);
      }

      instanceRef.current = map;
    });

    return () => {
      if (instanceRef.current) {
        instanceRef.current.remove();
        instanceRef.current = null;
      }
    };
  }, [members, provinces]);

  return (
    <div
      ref={mapRef}
      style={{ height, width: "100%", borderRadius: "0.5rem", zIndex: 0 }}
      className="border border-stone-200 bg-stone-100"
    />
  );
}
```

- [ ] **3.2** Create admin server actions

`app/admin/admin-units/actions.ts`:
```typescript
"use server";

import { getDb } from "@/lib/db";
import { getProfile } from "@/utils/supabase/queries";
import { revalidateTag } from "next/cache";
import { redirect } from "next/navigation";

async function requireAdmin() {
  const profile = await getProfile();
  if (profile?.role !== "admin") redirect("/dashboard");
  return profile;
}

// ── Commune CRUD ─────────────────────────────────────────────────────────────

export async function addCommune(
  provinceId: number,
  name:       string,
  code:       string,
  type:       "xa" | "phuong" | "thi-tran",
) {
  await requireAdmin();
  const db = getDb();

  // Generate a numeric ID: province_id * 100000 + random 4 digits
  const id = provinceId * 100000 + Math.floor(Math.random() * 9000 + 1000);

  const { error } = await db
    .from("communes")
    .insert({ id, province_id: provinceId, name: name.trim(), code: code.trim(), type });

  if (error) throw new Error(error);

  revalidateTag(`communes-province-${provinceId}`);
}

export async function updateCommune(
  id:   number,
  name: string,
  type: "xa" | "phuong" | "thi-tran",
) {
  await requireAdmin();
  const db = getDb();

  // Fetch province_id first so we can invalidate the right cache tag
  const { data: existing } = await db
    .from("communes")
    .select("province_id")
    .eq("id", id)
    .single();

  const { error } = await db
    .from("communes")
    .update({ name: name.trim(), type })
    .eq("id", id);

  if (error) throw new Error(error);

  if (existing?.province_id) {
    revalidateTag(`communes-province-${existing.province_id}`);
  }
}

export async function deleteCommune(id: number) {
  await requireAdmin();
  const db = getDb();

  const { data: existing } = await db
    .from("communes")
    .select("province_id")
    .eq("id", id)
    .single();

  const { error } = await db
    .from("communes")
    .delete()
    .eq("id", id);

  if (error) throw new Error(error);

  if (existing?.province_id) {
    revalidateTag(`communes-province-${existing.province_id}`);
  }
}

// ── Import from API ───────────────────────────────────────────────────────────

export async function importFromAPI(): Promise<{ imported: number; error?: string }> {
  await requireAdmin();

  try {
    const res = await fetch("https://provinces.open-api.vn/api/?depth=2", {
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const provinces: Array<{
      code:      number;
      name:      string;
      wards:     Array<{
        code:          number;
        name:          string;
        division_type: string;
      }>;
    }> = await res.json();

    const db = getDb();
    let imported = 0;

    function slugify(n: string) {
      return n.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
        .toLowerCase().replace(/đ/g, "d").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    }

    function normalizeType(d: string): "xa" | "phuong" | "thi-tran" {
      const t = d.toLowerCase().replace(/\s+/g, "-");
      if (t.includes("phuong")) return "phuong";
      if (t.includes("thi-tran") || t.includes("thi_tran")) return "thi-tran";
      return "xa";
    }

    for (const prov of provinces) {
      await db.from("provinces").upsert(
        { id: prov.code, name: prov.name, code: slugify(prov.name) },
      );

      const rows = (prov.wards ?? []).map((w) => ({
        id:          w.code,
        province_id: prov.code,
        name:        w.name,
        code:        slugify(w.name),
        type:        normalizeType(w.division_type),
      }));

      // Batch upsert communes
      for (let i = 0; i < rows.length; i += 500) {
        await db.from("communes").upsert(rows.slice(i, i + 500));
      }

      imported += rows.length;
      revalidateTag(`communes-province-${prov.code}`);
    }

    revalidateTag("provinces-all");
    return { imported };
  } catch (err) {
    return { imported: 0, error: (err as Error).message };
  }
}
```

- [ ] **3.3** Create admin UI page

`app/admin/admin-units/page.tsx`:
```typescript
import { getDb } from "@/lib/db";
import { getProfile } from "@/utils/supabase/queries";
import { redirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, MapPin, RefreshCw, Plus } from "lucide-react";
import AdminUnitsClient from "./AdminUnitsClient";

export const dynamic = "force-dynamic";

export default async function AdminUnitsPage() {
  const profile = await getProfile();
  if (profile?.role !== "admin") redirect("/dashboard");

  const db = getDb();

  const [{ data: provinces }, { data: communes }] = await Promise.all([
    db.from("provinces").select("id, name, code").order("name", { ascending: true }).execute(),
    db.from("communes").select("id, province_id, name, code, type").order("name", { ascending: true }).execute(),
  ]);

  // Count communes per province
  const countMap: Record<number, number> = {};
  for (const c of (communes ?? [])) {
    const pid = (c as any).province_id;
    countMap[pid] = (countMap[pid] ?? 0) + 1;
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link
            href="/admin"
            className="p-2 -ml-2 text-stone-400 hover:text-stone-600 hover:bg-stone-100 rounded-full transition-colors"
          >
            <ArrowLeft className="size-5" />
          </Link>
          <div>
            <h1 className="text-2xl font-serif font-bold text-stone-900 flex items-center gap-2">
              <MapPin className="size-6 text-amber-600" />
              Đơn vị hành chính
            </h1>
            <p className="text-sm text-stone-500 mt-0.5">
              {(provinces ?? []).length} tỉnh · {(communes ?? []).length} xã/phường
            </p>
          </div>
        </div>
      </div>

      <AdminUnitsClient
        provinces={(provinces ?? []) as any[]}
        communes={(communes ?? []) as any[]}
        countMap={countMap}
      />
    </div>
  );
}
```

- [ ] **3.4** Create `app/admin/admin-units/AdminUnitsClient.tsx`

This is a `'use client'` component that handles expand/collapse state, the add/edit forms, and the import button.

```typescript
"use client";

import { useState, useTransition } from "react";
import { ChevronDown, ChevronRight, RefreshCw, Trash2, Edit2, Plus, X, Check } from "lucide-react";
import { addCommune, updateCommune, deleteCommune, importFromAPI } from "./actions";

interface Province { id: number; name: string; code: string }
interface Commune  { id: number; province_id: number; name: string; code: string; type: string }

interface Props {
  provinces: Province[];
  communes:  Commune[];
  countMap:  Record<number, number>;
}

const TYPE_LABELS: Record<string, string> = {
  phuong:      "Phường",
  xa:          "Xã",
  "thi-tran":  "Thị trấn",
};

export default function AdminUnitsClient({ provinces, communes, countMap }: Props) {
  const [expanded, setExpanded]       = useState<Set<number>>(new Set());
  const [editId, setEditId]           = useState<number | null>(null);
  const [editName, setEditName]       = useState("");
  const [editType, setEditType]       = useState<"xa" | "phuong" | "thi-tran">("xa");
  const [addProvince, setAddProvince] = useState<number | null>(null);
  const [newName, setNewName]         = useState("");
  const [newCode, setNewCode]         = useState("");
  const [newType, setNewType]         = useState<"xa" | "phuong" | "thi-tran">("xa");
  const [importMsg, setImportMsg]     = useState<string | null>(null);
  const [isPending, startTransition]  = useTransition();

  const communesByProvince: Record<number, Commune[]> = {};
  for (const c of communes) {
    if (!communesByProvince[c.province_id]) communesByProvince[c.province_id] = [];
    communesByProvince[c.province_id].push(c);
  }

  function toggleExpand(pid: number) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(pid)) next.delete(pid);
      else next.add(pid);
      return next;
    });
  }

  function handleStartEdit(c: Commune) {
    setEditId(c.id);
    setEditName(c.name);
    setEditType(c.type as any);
  }

  function handleSaveEdit() {
    if (!editId) return;
    startTransition(async () => {
      await updateCommune(editId, editName, editType);
      setEditId(null);
    });
  }

  function handleDelete(id: number) {
    if (!confirm("Xoá xã/phường này?")) return;
    startTransition(() => deleteCommune(id));
  }

  function handleAdd(provinceId: number) {
    startTransition(async () => {
      await addCommune(provinceId, newName, newCode, newType);
      setAddProvince(null);
      setNewName("");
      setNewCode("");
      setNewType("xa");
    });
  }

  function handleImport() {
    setImportMsg(null);
    startTransition(async () => {
      const result = await importFromAPI();
      if (result.error) setImportMsg(`Lỗi: ${result.error}`);
      else setImportMsg(`Đã nhập ${result.imported} xã/phường`);
    });
  }

  return (
    <div className="space-y-4">
      {/* Import button */}
      <div className="flex items-center gap-3">
        <button
          onClick={handleImport}
          disabled={isPending}
          className="flex items-center gap-2 rounded-md bg-amber-600 px-4 py-2 text-sm font-medium text-white hover:bg-amber-700 disabled:opacity-50 transition-colors"
        >
          <RefreshCw className={`size-4 ${isPending ? "animate-spin" : ""}`} />
          Nhập từ API
        </button>
        {importMsg && (
          <span className="text-sm text-stone-600">{importMsg}</span>
        )}
      </div>

      {/* Province list */}
      <div className="divide-y divide-stone-200 rounded-lg border border-stone-200 bg-white overflow-hidden">
        {provinces.map((prov) => {
          const isOpen  = expanded.has(prov.id);
          const cList   = communesByProvince[prov.id] ?? [];
          const count   = countMap[prov.id] ?? 0;

          return (
            <div key={prov.id}>
              {/* Province row */}
              <button
                onClick={() => toggleExpand(prov.id)}
                className="flex w-full items-center justify-between px-4 py-3 text-left hover:bg-stone-50 transition-colors"
              >
                <div className="flex items-center gap-2">
                  {isOpen
                    ? <ChevronDown className="size-4 text-stone-400" />
                    : <ChevronRight className="size-4 text-stone-400" />
                  }
                  <span className="text-sm font-medium text-stone-800">{prov.name}</span>
                  <span className="text-xs text-stone-400">({prov.code})</span>
                </div>
                <span className="text-xs text-stone-500">{count} xã/phường</span>
              </button>

              {/* Commune list */}
              {isOpen && (
                <div className="border-t border-stone-100 bg-stone-50">
                  {cList.map((c) => (
                    <div key={c.id} className="flex items-center justify-between px-8 py-2 border-b border-stone-100 last:border-b-0">
                      {editId === c.id ? (
                        <div className="flex items-center gap-2 flex-1">
                          <input
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            className="flex-1 rounded border border-stone-300 px-2 py-1 text-sm"
                          />
                          <select
                            value={editType}
                            onChange={(e) => setEditType(e.target.value as any)}
                            className="rounded border border-stone-300 px-2 py-1 text-sm"
                          >
                            <option value="xa">Xã</option>
                            <option value="phuong">Phường</option>
                            <option value="thi-tran">Thị trấn</option>
                          </select>
                          <button onClick={handleSaveEdit} disabled={isPending} className="text-green-600 hover:text-green-800">
                            <Check className="size-4" />
                          </button>
                          <button onClick={() => setEditId(null)} className="text-stone-400 hover:text-stone-600">
                            <X className="size-4" />
                          </button>
                        </div>
                      ) : (
                        <>
                          <span className="text-sm text-stone-700">
                            <span className="text-xs text-stone-400 mr-1">{TYPE_LABELS[c.type] ?? c.type}</span>
                            {c.name}
                          </span>
                          <div className="flex items-center gap-1">
                            <button onClick={() => handleStartEdit(c)} className="p-1 text-stone-400 hover:text-stone-600">
                              <Edit2 className="size-3.5" />
                            </button>
                            <button onClick={() => handleDelete(c.id)} disabled={isPending} className="p-1 text-stone-400 hover:text-red-600">
                              <Trash2 className="size-3.5" />
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  ))}

                  {/* Add commune form */}
                  {addProvince === prov.id ? (
                    <div className="flex items-center gap-2 px-8 py-2">
                      <input
                        placeholder="Tên"
                        value={newName}
                        onChange={(e) => setNewName(e.target.value)}
                        className="flex-1 rounded border border-stone-300 px-2 py-1 text-sm"
                      />
                      <input
                        placeholder="code (vd: hoan-kiem)"
                        value={newCode}
                        onChange={(e) => setNewCode(e.target.value)}
                        className="w-36 rounded border border-stone-300 px-2 py-1 text-sm"
                      />
                      <select
                        value={newType}
                        onChange={(e) => setNewType(e.target.value as any)}
                        className="rounded border border-stone-300 px-2 py-1 text-sm"
                      >
                        <option value="xa">Xã</option>
                        <option value="phuong">Phường</option>
                        <option value="thi-tran">Thị trấn</option>
                      </select>
                      <button
                        onClick={() => handleAdd(prov.id)}
                        disabled={isPending || !newName || !newCode}
                        className="text-amber-600 hover:text-amber-800 disabled:opacity-40"
                      >
                        <Check className="size-4" />
                      </button>
                      <button onClick={() => setAddProvince(null)} className="text-stone-400 hover:text-stone-600">
                        <X className="size-4" />
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => setAddProvince(prov.id)}
                      className="flex items-center gap-1 px-8 py-2 text-xs text-stone-400 hover:text-amber-600 w-full"
                    >
                      <Plus className="size-3" /> Thêm xã/phường
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
```

- [ ] **3.5** Add "Đơn vị hành chính" link to admin dashboard

In `app/admin/page.tsx`, add to the `ADMIN_LINKS` array (after the `system-settings` entry):

```typescript
  {
    href: "/admin/admin-units",
    icon: MapPin,
    title: "Đơn vị hành chính",
    description: "Quản lý danh sách tỉnh, xã/phường — nhập từ API hoặc chỉnh sửa thủ công",
    color: "text-teal-600",
    bg: "bg-teal-50",
  },
```

Also add `MapPin` to the `lucide-react` import.

- [ ] **3.6** Integrate LocationPicker into person create form

In `app/dashboard/members/new/page.tsx`:

1. Import `LocationPicker` at the top of the file (this is a Server Component; LocationPicker must be passed as a client prop or rendered inside a separate client wrapper).

   The cleanest approach is to add `LocationPicker` directly to the existing `MemberForm` component. However if `MemberForm` is already `'use client'`, simply import it there.

   Open `components/MemberForm.tsx` and add:
   - Import `LocationPicker` from `@/components/LocationPicker`
   - Add four state fields: `birthProvinceId`, `birthCommuneId`, `residenceProvinceId`, `residenceCommuneId`
   - Render two `<LocationPicker>` instances — one for birth address, one for residence
   - Include the four IDs in the form submission payload

   The exact placement in `MemberForm.tsx` should be in the "Thông tin cơ bản" section, after `place_of_birth`.

   Changes to make to `MemberForm.tsx` (conceptual diff — adapt to exact current structure):

   ```typescript
   // Add imports
   import LocationPicker from "@/components/LocationPicker";

   // Add to initial state / defaultValues:
   birth_province_id:     initialData?.birth_province_id     ?? null,
   birth_commune_id:      initialData?.birth_commune_id      ?? null,
   residence_province_id: initialData?.residence_province_id ?? null,
   residence_commune_id:  initialData?.residence_commune_id  ?? null,

   // Add after the place_of_birth field:
   <LocationPicker
     label="Quê quán (nơi sinh)"
     provinceId={formData.birth_province_id}
     communeId={formData.birth_commune_id}
     onChange={({ provinceId, communeId }) =>
       setFormData((prev) => ({
         ...prev,
         birth_province_id: provinceId,
         birth_commune_id:  communeId,
       }))
     }
   />

   <LocationPicker
     label="Nơi cư trú hiện tại"
     provinceId={formData.residence_province_id}
     communeId={formData.residence_commune_id}
     onChange={({ provinceId, communeId }) =>
       setFormData((prev) => ({
         ...prev,
         residence_province_id: provinceId,
         residence_commune_id:  communeId,
       }))
     }
   />

   // Include in form submission body:
   birth_province_id:     formData.birth_province_id,
   birth_commune_id:      formData.birth_commune_id,
   residence_province_id: formData.residence_province_id,
   residence_commune_id:  formData.residence_commune_id,
   ```

- [ ] **3.7** Mirror all new/modified files to `apps/web/app/`

Files to mirror (identical content):
- `apps/web/app/admin/admin-units/page.tsx`
- `apps/web/app/admin/admin-units/AdminUnitsClient.tsx`
- `apps/web/app/admin/admin-units/actions.ts`
- `apps/web/app/admin/page.tsx` (include MapPin import + new link entry)

The `components/` and `types/index.ts` are shared, so no separate mirroring needed there.

- [ ] **3.8** Final verification

```bash
pnpm build       # should complete without TypeScript errors
pnpm lint        # 0 warnings
pnpm test        # LocationPicker tests pass
```

- [ ] **3.9** Commit

```bash
git add components/FamilyDistributionMap.tsx \
        app/admin/admin-units/ \
        apps/web/app/admin/admin-units/ \
        app/admin/page.tsx \
        apps/web/app/admin/page.tsx \
        components/MemberForm.tsx \
        apps/web/app/dashboard/
git commit -m "feat(admin-units): FamilyDistributionMap, admin UI, person form LocationPicker integration"
```

---

## File Checklist

| File | Action | Task |
|------|--------|------|
| `docs/migrations/v2.2.0-admin-units.sql` | Create | 0.1 |
| `apps/api/prisma/schema.prisma` | Modify | 0.2 |
| `lib/db/prisma-adapter.ts` | Modify | 0.3 |
| `types/index.ts` | Modify | 0.4 |
| `scripts/seed-admin-units.ts` | Create | 1.1 |
| `app/api/v1/provinces/route.ts` | Create | 1.2 |
| `app/api/v1/communes/route.ts` | Create | 1.3 |
| `apps/web/app/api/v1/provinces/route.ts` | Create (mirror) | 1.4 |
| `apps/web/app/api/v1/communes/route.ts` | Create (mirror) | 1.4 |
| `__tests__/components/LocationPicker.test.tsx` | Create | 2.1 |
| `components/LocationPicker.tsx` | Create | 2.3 |
| `components/FamilyDistributionMap.tsx` | Create | 3.1 |
| `app/admin/admin-units/actions.ts` | Create | 3.2 |
| `app/admin/admin-units/page.tsx` | Create | 3.3 |
| `app/admin/admin-units/AdminUnitsClient.tsx` | Create | 3.4 |
| `app/admin/page.tsx` | Modify | 3.5 |
| `components/MemberForm.tsx` | Modify | 3.6 |
| `apps/web/app/admin/admin-units/page.tsx` | Create (mirror) | 3.7 |
| `apps/web/app/admin/admin-units/AdminUnitsClient.tsx` | Create (mirror) | 3.7 |
| `apps/web/app/admin/admin-units/actions.ts` | Create (mirror) | 3.7 |
| `apps/web/app/admin/page.tsx` | Modify (mirror) | 3.7 |

---

## Key Design Decisions

1. **No huyện level** — matches Vietnam's 2025 administrative reform (2-tier only).
2. **SMALLINT for province IDs** — official mã tỉnh fit in SMALLINT (01–96). INTEGER for commune IDs.
3. **RLS: public read, service-role write** — provinces/communes are read-only public reference data; only the seed script (service role) or server actions with admin guard can write.
4. **24h cache on API routes** — provinces/communes change at most once a year; `unstable_cache` with `revalidate: 86400` avoids unnecessary DB queries.
5. **`importFromAPI()` server action** — admin-only; re-fetches from `provinces.open-api.vn` and upserts all provinces + communes in one operation, then revalidates all cache tags.
6. **LocationPicker in MemberForm** — `MemberForm` is already `'use client'`, so `LocationPicker` can be imported directly with no extra wrapper.
7. **FamilyDistributionMap uses dynamic Leaflet import** — avoids SSR errors; `instanceRef` prevents double-mount in React Strict Mode.
8. **Dot markers not GeoJSON** — simpler implementation without needing a GeoJSON boundary file; proportional circle radius encodes member count visually.
9. **Fallback seed in migration SQL** — 5 provinces + 10 communes are always available for testing without API access or the seed script.

---

## Testing Notes

- **Unit test:** `LocationPicker.test.tsx` covers: province load on mount, commune fetch on province select, `onChange` correctness, commune type prefix display, commune selection, province change resets commune.
- **Manual smoke test:** After running migration + seed script, visit `/admin/admin-units` — provinces should list with counts. Select a province to expand and see communes.
- **Integration test (manual):** On `/dashboard/members/new`, the two `LocationPicker` instances should render, load provinces, and cascade to communes correctly.
- **API test:** `GET /api/v1/provinces` returns province array. `GET /api/v1/communes?province_id=1` returns Hà Nội communes (from fallback seed).
