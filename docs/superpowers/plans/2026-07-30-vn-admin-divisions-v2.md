# VN Admin Divisions v2 — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Update the administrative division database to reflect Vietnam's post-2025 merger (34 provinces, no districts, ~3,300 wards), wiping old commune data and replacing it with new wards data.

**Architecture:** 
1. **Schema:** Drop `Commune`, add `Ward`. Update `Person` references.
2. **Data:** Seed from a reputable static JSON file or 3rd-party package covering the 34 provinces.
3. **API & UI:** Rename endpoints and picker components to use Wards instead of Communes.

**Tech Stack:** Prisma, TypeScript, Next.js 16.

## Global Constraints

- Data migration deletes existing `commune_id` relationships on the `Person` table.
- Use explicit Prisma migrations (`--create-only` then `migrate deploy` if shadow DB issues occur).
- i18n: Update keys from "Xã/Phường/Thị trấn" to "Phường/Xã".
- Conventional commits in English.

---

## Task 1: Schema Updates

**Files:**
- Modify: `prisma/schema.prisma`
- Create: `apps/api/prisma/migrations/20260730_vn_admin_v2/migration.sql`

**Context:** Rename Commune to Ward and update Person relations.

### Step 1.1: Edit `schema.prisma`

Find the `Commune` model and rename it to `Ward`. Change `@@map("communes")` to `@@map("wards")`.

In `Province`, change `communes Commune[]` to `wards Ward[]`.

In `Person`, change:
```prisma
  birthCommuneId Int? @map("birth_commune_id") @db.SmallInt
  birthCommune   Commune? @relation("PersonBirthCommune", fields: [birthCommuneId], references: [id])
```
To:
```prisma
  birthWardId Int? @map("birth_ward_id") @db.SmallInt
  birthWard   Ward? @relation("PersonBirthWard", fields: [birthWardId], references: [id])
```
(Do the same for `residenceCommuneId` -> `residenceWardId`).

### Step 1.2: Create Migration

Run:
```bash
pnpm prisma migrate dev --name vn_admin_v2 --create-only
```
If that fails (due to shadow DB), manually create the folder and `migration.sql` with:

```sql
-- Drop FKs
ALTER TABLE "persons" DROP CONSTRAINT IF EXISTS "persons_birth_commune_id_fkey";
ALTER TABLE "persons" DROP CONSTRAINT IF EXISTS "persons_residence_commune_id_fkey";

-- Drop Communes
DROP TABLE IF EXISTS "communes";

-- Create Wards
CREATE TABLE "wards" (
    "id" INTEGER NOT NULL,
    "province_id" SMALLINT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    CONSTRAINT "wards_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "wards_province_id_idx" ON "wards"("province_id");
ALTER TABLE "wards" ADD CONSTRAINT "wards_province_id_fkey" FOREIGN KEY ("province_id") REFERENCES "provinces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Rename Person columns
ALTER TABLE "persons" RENAME COLUMN "birth_commune_id" TO "birth_ward_id";
ALTER TABLE "persons" RENAME COLUMN "residence_commune_id" TO "residence_ward_id";

-- Reset data to NULL (since IDs don't match anymore)
UPDATE "persons" SET "birth_ward_id" = NULL, "residence_ward_id" = NULL;

-- Add new FKs
ALTER TABLE "persons" ADD CONSTRAINT "persons_birth_ward_id_fkey" FOREIGN KEY ("birth_ward_id") REFERENCES "wards"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "persons" ADD CONSTRAINT "persons_residence_ward_id_fkey" FOREIGN KEY ("residence_ward_id") REFERENCES "wards"("id") ON DELETE SET NULL ON UPDATE CASCADE;
```

Then run `pnpm prisma migrate deploy`.

### Step 1.3: Generate Prisma Client

Run:
```bash
pnpm prisma generate
```

### Step 1.4: Commit

```bash
git add prisma/schema.prisma prisma/migrations/
git commit -m "feat(db): schema migration for vn admin divisions v2 (communes -> wards)"
```

---

## Task 2: Seed New Data

**Files:**
- Create: `scripts/seed-admin-v2.ts`
- Modify: `package.json` (add seed script)

**Context:** Download the 34 provinces and wards data. 

### Step 2.1: Write Seed Script

Create a script that fetches the static JSON from a reliable URL (or local file if provided) and inserts it into `provinces` and `wards`. Make sure to clear existing `provinces` and `wards` first.

*Note: Since finding the exact 2025 JSON is complex, the script should have a structure ready to accept the JSON array.*

### Step 2.2: Run Seed

Run the seed script against the local DB.

### Step 2.3: Commit

```bash
git add scripts/seed-admin-v2.ts
git commit -m "chore: add seed script for 34 provinces and new wards"
```

---

## Task 3: API & Frontend Updates

**Files:**
- Rename: `app/api/v1/communes/route.ts` -> `app/api/v1/wards/route.ts`
- Modify: `components/LocationPicker.tsx`
- Modify: `components/FamilyDistributionMap.tsx`
- Modify: `types/index.ts`

### Step 3.1: API Route

Rename the folder and update the SQL query to query `wards` instead of `communes`.

### Step 3.2: LocationPicker

In `LocationPicker.tsx`, change fetch calls from `/api/v1/communes?province_id=` to `/api/v1/wards?province_id=`.
Change state variables `communeId` to `wardId`.

### Step 3.3: Map Component

In `FamilyDistributionMap.tsx`, ensure any references to communes are removed or updated to wards. Ensure the GeoJSON layer (if any) is aware that provinces changed (may need a new topojson file).

### Step 3.4: Types

In `types/index.ts`, update `Person` interface to use `birth_ward_id` instead of `birth_commune_id`.

### Step 3.5: Commit

```bash
git add app/api/v1/ components/ types/
git commit -m "feat(ui): update location picker and API to use new wards"
```

---

## Task 4: Fix Tests & i18n

**Files:**
- Delete: `__tests__/api/v1/communes.test.ts`
- Create: `__tests__/api/v1/wards.test.ts`
- Modify: `messages/*.json`

### Step 4.1: Tests

Update the tests to reflect the API rename.

### Step 4.2: i18n

Update all `commune` keys to `ward` keys in vi, en, zh JSON files. Change the label in Vietnamese from "Phường/Xã/Thị trấn" to "Phường/Xã".

### Step 4.3: Commit

```bash
git add __tests__/ messages/
git commit -m "test: update tests and i18n for wards"
```

---

## Self-Review

✓ Schema changes handled cleanly via SQL migration
✓ User data handled explicitly (reset to NULL)
✓ Frontend location picker fully updated
✓ Tests updated to match new route
