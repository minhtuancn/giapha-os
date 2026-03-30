# Admin Plan B — Kinship Terms Editor Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build an admin UI that allows kinship term labels (e.g. "Bố"/"Ba", "Mẹ"/"Má") to be configured per region (Bắc/Trung/Nam) and persisted in the database, so that `computeKinship()` uses region-aware terms at runtime.

**Architecture:** A `kinship_terms` table stores configurable leaf terms keyed by `(region, term_key)`. A cached server utility (`lib/kinship/terms.ts`) reads those terms and exposes a `KinshipTermsMap`. `computeKinship()` accepts an optional `termsMap` parameter; when provided it replaces hardcoded leaf-term strings. The Admin UI is a Server Component page with a `'use client'` sub-component and server actions.

**Tech Stack:** Next.js 16 App Router, TypeScript strict, Supabase (PostgreSQL + RLS), Tailwind CSS 4, `next/cache` (`unstable_cache` + `revalidateTag`), Prisma (for `apps/api`), pnpm workspaces.

---

## File Map

| Status | Path | Responsibility |
|--------|------|----------------|
| Create | `docs/migrations/v2.2.0-kinship-terms.sql` | DB migration: `kinship_terms` table + column additions + seed data |
| Modify | `apps/api/prisma/schema.prisma` | Add `KinshipTerm` Prisma model |
| Modify | `lib/db/prisma-adapter.ts` | Add `kinship_terms` → `kinshipTerm` mapping |
| Create | `lib/kinship/terms.ts` | `getKinshipTerms()`, `resolveKinshipRegion()`, types |
| Modify | `types/index.ts` | Add `KinshipRegion`, `KinshipTermsMap` types |
| Modify | `utils/kinshipHelpers.ts` | Add optional `termsMap` param to `computeKinship()` |
| Create | `app/admin/kinship-terms/page.tsx` | Server Component: load terms, guard admin |
| Create | `app/admin/kinship-terms/KinshipTermsClient.tsx` | `'use client'` tab UI + inline edit table |
| Create | `app/admin/kinship-terms/actions.ts` | `upsertKinshipTerm()`, `resetRegionTerms()` |
| Modify | `app/admin/page.tsx` | Add Kinship Terms link to `ADMIN_LINKS` |
| Mirror | `apps/web/app/admin/kinship-terms/page.tsx` | Same as `app/admin/kinship-terms/page.tsx` |
| Mirror | `apps/web/app/admin/kinship-terms/KinshipTermsClient.tsx` | Same as above |
| Mirror | `apps/web/app/admin/kinship-terms/actions.ts` | Same as above |
| Mirror | `apps/web/app/admin/page.tsx` | Same as `app/admin/page.tsx` |
| Modify | `__tests__/utils/kinshipHelpers.test.ts` | Add `termsMap` regression tests |
| Create | `__tests__/lib/kinship/terms.test.ts` | Tests for `resolveKinshipRegion()` |

---

## Task 1: DB Migration and Prisma Schema

**Files:**
- Create: `docs/migrations/v2.2.0-kinship-terms.sql`
- Modify: `apps/api/prisma/schema.prisma`
- Modify: `lib/db/prisma-adapter.ts`

- [ ] **Step 1: Write the migration SQL file**

Create `/home/dev/giapha-os/docs/migrations/v2.2.0-kinship-terms.sql` with the following content:

```sql
-- v2.2.0-kinship-terms.sql
-- Migration: Add kinship_terms table and region columns

-- 1. kinship_terms table
CREATE TABLE IF NOT EXISTS kinship_terms (
  id          UUID        DEFAULT gen_random_uuid() PRIMARY KEY,
  region      TEXT        NOT NULL CHECK (region IN ('bac', 'trung', 'nam', 'default')),
  term_key    TEXT        NOT NULL,
  male_term   TEXT        NOT NULL,
  female_term TEXT        NOT NULL,
  description TEXT,
  example     TEXT,
  updated_at  TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (region, term_key)
);

-- 2. Add kinship_region to user_preferences
ALTER TABLE user_preferences
  ADD COLUMN IF NOT EXISTS kinship_region TEXT DEFAULT NULL
    CHECK (kinship_region IN ('bac', 'trung', 'nam') OR kinship_region IS NULL);

-- 3. Add kinship_region to families
ALTER TABLE families
  ADD COLUMN IF NOT EXISTS kinship_region TEXT NOT NULL DEFAULT 'bac'
    CHECK (kinship_region IN ('bac', 'trung', 'nam'));

-- 4. Enable RLS
ALTER TABLE kinship_terms ENABLE ROW LEVEL SECURITY;

-- Admins can manage all terms
CREATE POLICY "Admin manages kinship_terms"
  ON kinship_terms FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Anyone authenticated can read
CREATE POLICY "Authenticated can read kinship_terms"
  ON kinship_terms FOR SELECT
  USING (auth.uid() IS NOT NULL);

-- 5. Default seed data (region = 'default') — Bắc fallback
INSERT INTO kinship_terms (region, term_key, male_term, female_term, description) VALUES
  ('default', 'father',                 'Bố',        'Bố',        'Bố (miền Bắc)'),
  ('default', 'mother',                 'Mẹ',        'Mẹ',        'Mẹ (miền Bắc)'),
  ('default', 'paternal_grandfather',   'Ông nội',   'Ông nội',   'Ông nội'),
  ('default', 'paternal_grandmother',   'Bà nội',    'Bà nội',    'Bà nội'),
  ('default', 'maternal_grandfather',   'Ông ngoại', 'Ông ngoại', 'Ông ngoại'),
  ('default', 'maternal_grandmother',   'Bà ngoại',  'Bà ngoại',  'Bà ngoại'),
  ('default', 'son',                    'Con trai',  'Con trai',  'Con trai'),
  ('default', 'daughter',               'Con gái',   'Con gái',   'Con gái'),
  ('default', 'grandson',               'Cháu trai', 'Cháu trai', 'Cháu trai'),
  ('default', 'granddaughter',          'Cháu gái',  'Cháu gái',  'Cháu gái'),
  ('default', 'elder_brother',          'Anh',       'Anh',       'Anh'),
  ('default', 'elder_sister',           'Chị',       'Chị',       'Chị'),
  ('default', 'younger_sibling_male',   'Em trai',   'Em trai',   'Em trai'),
  ('default', 'younger_sibling_female', 'Em gái',    'Em gái',    'Em gái'),
  ('default', 'paternal_uncle_senior',  'Bác',       'Bác',       'Anh/Chị lớn của bố'),
  ('default', 'paternal_uncle_junior',  'Chú',       'Chú',       'Em trai của bố'),
  ('default', 'paternal_aunt',          'Cô',        'Cô',        'Em gái của bố'),
  ('default', 'maternal_uncle',         'Cậu',       'Cậu',       'Anh/Em trai của mẹ'),
  ('default', 'maternal_aunt',          'Dì',        'Dì',        'Chị/Em gái của mẹ'),
  ('default', 'nephew',                 'Cháu trai', 'Cháu trai', 'Cháu trai'),
  ('default', 'niece',                  'Cháu gái',  'Cháu gái',  'Cháu gái')
ON CONFLICT (region, term_key) DO NOTHING;

-- 6. Nam region overrides
INSERT INTO kinship_terms (region, term_key, male_term, female_term, description) VALUES
  ('nam', 'father', 'Ba',  'Ba',  'Ba (miền Nam)'),
  ('nam', 'mother', 'Má',  'Má',  'Má (miền Nam)')
ON CONFLICT (region, term_key) DO NOTHING;

-- 7. Trung region overrides
INSERT INTO kinship_terms (region, term_key, male_term, female_term, description) VALUES
  ('trung', 'father', 'Ba',  'Ba',  'Ba (miền Trung)'),
  ('trung', 'mother', 'Mạ',  'Mạ',  'Mạ (miền Trung)')
ON CONFLICT (region, term_key) DO NOTHING;
```

- [ ] **Step 2: Add Prisma model**

Open `/home/dev/giapha-os/apps/api/prisma/schema.prisma`. Find the last model definition (near the end of the file) and append:

```prisma
model KinshipTerm {
  id          String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  region      String
  termKey     String   @map("term_key")
  maleTerm    String   @map("male_term")
  femaleTerm  String   @map("female_term")
  description String?
  example     String?
  updatedAt   DateTime @default(now()) @map("updated_at") @db.Timestamptz

  @@unique([region, termKey])
  @@map("kinship_terms")
}
```

- [ ] **Step 3: Add prisma-adapter table mapping**

Open `/home/dev/giapha-os/lib/db/prisma-adapter.ts`. In the `TABLE_TO_MODEL` object, add the entry after `system_settings`:

```typescript
  kinship_terms: "kinshipTerm",
```

- [ ] **Step 4: Regenerate Prisma client**

```bash
cd /home/dev/giapha-os/apps/api && npx prisma generate
```

Expected output: `✔ Generated Prisma Client` (no errors).

- [ ] **Step 5: Commit**

```bash
cd /home/dev/giapha-os
git add docs/migrations/v2.2.0-kinship-terms.sql \
        apps/api/prisma/schema.prisma \
        lib/db/prisma-adapter.ts
git commit -m "feat(db): add kinship_terms table, region columns, Prisma model"
```

---

## Task 2: Types and Core Library

**Files:**
- Modify: `types/index.ts`
- Create: `lib/kinship/terms.ts`

- [ ] **Step 1: Write failing tests for `resolveKinshipRegion`**

Create `/home/dev/giapha-os/__tests__/lib/kinship/terms.test.ts`:

```typescript
/**
 * Tests for lib/kinship/terms.ts — resolveKinshipRegion (pure function)
 */
import { resolveKinshipRegion } from '@/lib/kinship/terms'
import type { KinshipRegion } from '@/lib/kinship/terms'

describe('resolveKinshipRegion', () => {
  test('returns user preference when valid', () => {
    expect(resolveKinshipRegion('nam', 'bac')).toBe<KinshipRegion>('nam')
    expect(resolveKinshipRegion('trung', 'bac')).toBe<KinshipRegion>('trung')
    expect(resolveKinshipRegion('bac', 'nam')).toBe<KinshipRegion>('bac')
  })

  test('returns family default when user preference is null', () => {
    expect(resolveKinshipRegion(null, 'nam')).toBe<KinshipRegion>('nam')
    expect(resolveKinshipRegion(null, 'trung')).toBe<KinshipRegion>('trung')
  })

  test('returns family default when user preference is undefined', () => {
    expect(resolveKinshipRegion(undefined, 'nam')).toBe<KinshipRegion>('nam')
  })

  test('returns family default when user preference is invalid string', () => {
    expect(resolveKinshipRegion('invalid', 'nam')).toBe<KinshipRegion>('nam')
    expect(resolveKinshipRegion('', 'bac')).toBe<KinshipRegion>('bac')
  })

  test('returns "bac" when family default is also invalid', () => {
    expect(resolveKinshipRegion(null, 'unknown')).toBe<KinshipRegion>('bac')
    expect(resolveKinshipRegion(null, '')).toBe<KinshipRegion>('bac')
  })

  test('is case-sensitive — rejects uppercase', () => {
    // Our valid values are lowercase: 'bac', 'trung', 'nam'
    expect(resolveKinshipRegion('BAC', 'bac')).toBe<KinshipRegion>('bac')
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
cd /home/dev/giapha-os && pnpm test -- --testPathPattern="__tests__/lib/kinship/terms"
```

Expected: FAIL with `Cannot find module '@/lib/kinship/terms'`.

- [ ] **Step 3: Add types to `types/index.ts`**

Open `/home/dev/giapha-os/types/index.ts` and add after the last `export type` line near the top (after `UserRole`):

```typescript
// ── Kinship terms types ───────────────────────────────────────────────────────

export type KinshipRegion = 'bac' | 'trung' | 'nam' | 'default'
export type KinshipTermsMap = Record<string, { male: string; female: string }>
```

- [ ] **Step 4: Create `lib/kinship/` directory and `terms.ts`**

First, verify the directory doesn't exist yet:

```bash
ls /home/dev/giapha-os/lib/kinship 2>/dev/null || echo "directory does not exist"
```

Create `/home/dev/giapha-os/lib/kinship/terms.ts`:

```typescript
// lib/kinship/terms.ts
// Server-side only — uses unstable_cache for 1-hour caching.

import { unstable_cache } from 'next/cache'
import { getDb } from '@/lib/db'
import type { KinshipRegion, KinshipTermsMap } from '@/types'

export type { KinshipRegion, KinshipTermsMap }

const VALID_REGIONS: ReadonlySet<string> = new Set(['bac', 'trung', 'nam', 'default'])

/**
 * Returns the effective KinshipRegion given a user preference and a family default.
 * Priority: userPreference > familyDefault > 'bac'
 * Falls back to next option when a value is null/undefined/invalid.
 */
export function resolveKinshipRegion(
  userPreference: string | null | undefined,
  familyDefault: string,
): KinshipRegion {
  // Exclude 'default' from user-facing regions — it is an internal fallback key
  const userRegions: ReadonlySet<string> = new Set(['bac', 'trung', 'nam'])
  if (userPreference && userRegions.has(userPreference)) {
    return userPreference as KinshipRegion
  }
  if (familyDefault && userRegions.has(familyDefault)) {
    return familyDefault as KinshipRegion
  }
  return 'bac'
}

/**
 * Loads kinship terms for a region from the database.
 * Falls back to 'default' region when the requested region has no rows.
 * Results are cached per region for 1 hour and tagged with 'kinship-terms'.
 */
export const getKinshipTerms = unstable_cache(
  async (region: KinshipRegion): Promise<KinshipTermsMap> => {
    const db = getDb()

    const { data: rows } = await db
      .from('kinship_terms')
      .select('term_key,male_term,female_term')
      .eq('region', region)
      .execute()

    // If no rows found for this region, fall back to 'default'
    const source = rows && rows.length > 0 ? rows : await (async () => {
      const { data: defaultRows } = await db
        .from('kinship_terms')
        .select('term_key,male_term,female_term')
        .eq('region', 'default')
        .execute()
      return defaultRows ?? []
    })()

    const map: KinshipTermsMap = {}
    for (const row of source ?? []) {
      map[row.term_key as string] = {
        male: row.male_term as string,
        female: row.female_term as string,
      }
    }
    return map
  },
  ['kinship-terms'],
  { revalidate: 3600, tags: ['kinship-terms'] },
)
```

- [ ] **Step 5: Run tests to verify they pass**

```bash
cd /home/dev/giapha-os && pnpm test -- --testPathPattern="__tests__/lib/kinship/terms"
```

Expected: All 6 tests PASS.

- [ ] **Step 6: Commit**

```bash
cd /home/dev/giapha-os
git add types/index.ts lib/kinship/terms.ts __tests__/lib/kinship/terms.test.ts
git commit -m "feat(kinship): add KinshipRegion types, getKinshipTerms cache, resolveKinshipRegion"
```

---

## Task 3: Refactor `computeKinship` to accept optional `termsMap`

**Files:**
- Modify: `utils/kinshipHelpers.ts`
- Modify: `__tests__/utils/kinshipHelpers.test.ts`

- [ ] **Step 1: Write failing tests for `termsMap` override**

Open `/home/dev/giapha-os/__tests__/utils/kinshipHelpers.test.ts`. Add a new `describe` block at the bottom of the file (after all existing tests):

```typescript
// ── termsMap override ─────────────────────────────────────────────────────────

describe('computeKinship with custom termsMap', () => {
  test('uses termsMap father/mother terms instead of hardcoded defaults', () => {
    const father = makePerson({ id: 'father', full_name: 'Bố', gender: 'male' })
    const son = makePerson({ id: 'son', full_name: 'Con', gender: 'male' })
    const persons = [father, son]
    const rels = [{ type: 'biological_child', person_a: 'father', person_b: 'son' }]

    const termsMap = {
      father: { male: 'Ba', female: 'Ba' },
      mother: { male: 'Má', female: 'Má' },
    }

    const result = computeKinship(father, son, persons, rels, termsMap)
    expect(result).not.toBeNull()
    // son calls father "Ba" (from termsMap, not "Bố")
    expect(result!.bCallsA).toBe('Ba')
  })

  test('uses termsMap mother term when person is female', () => {
    const mother = makePerson({ id: 'mother', full_name: 'Mẹ', gender: 'female' })
    const son = makePerson({ id: 'son', full_name: 'Con', gender: 'male' })
    const persons = [mother, son]
    const rels = [{ type: 'biological_child', person_a: 'mother', person_b: 'son' }]

    const termsMap = {
      father: { male: 'Ba', female: 'Ba' },
      mother: { male: 'Má', female: 'Má' },
    }

    const result = computeKinship(mother, son, persons, rels, termsMap)
    expect(result).not.toBeNull()
    // son calls mother "Má"
    expect(result!.bCallsA).toBe('Má')
  })

  test('falls back to default term when key not in termsMap', () => {
    const father = makePerson({ id: 'father', full_name: 'Bố', gender: 'male' })
    const son = makePerson({ id: 'son', full_name: 'Con', gender: 'male' })
    const persons = [father, son]
    const rels = [{ type: 'biological_child', person_a: 'father', person_b: 'son' }]

    // Empty termsMap — all terms fall back to hardcoded defaults
    const result = computeKinship(father, son, persons, rels, {})
    expect(result).not.toBeNull()
    expect(result!.bCallsA).toBe('Bố')
  })

  test('computeKinship without termsMap behaves exactly as before (regression)', () => {
    const father = makePerson({ id: 'father', full_name: 'Bố', gender: 'male' })
    const son = makePerson({ id: 'son', full_name: 'Con', gender: 'male' })
    const persons = [father, son]
    const rels = [{ type: 'biological_child', person_a: 'father', person_b: 'son' }]

    const result = computeKinship(father, son, persons, rels)
    expect(result).not.toBeNull()
    expect(result!.bCallsA).toBe('Bố')
    expect(result!.aCallsB).toBe('Con')
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
cd /home/dev/giapha-os && pnpm test -- --testPathPattern="__tests__/utils/kinshipHelpers"
```

Expected: The new `termsMap` tests fail (extra argument is ignored, so "Ba" test fails with "Bố").

- [ ] **Step 3: Modify `computeKinship` signature and update `getDirectAncestorTerm`**

Open `/home/dev/giapha-os/utils/kinshipHelpers.ts`.

**3a.** Find the `export function computeKinship(` signature (currently line ~576). Change it to accept the optional `termsMap` parameter and thread it through the call to `findBloodKinship`:

Replace:
```typescript
export function computeKinship(
  personA: PersonNode,
  personB: PersonNode,
  persons: PersonNode[],
  relationships: RelEdge[],
): KinshipResult | null {
```

With:
```typescript
export type KinshipTermsMap = Record<string, { male: string; female: string }>

export function computeKinship(
  personA: PersonNode,
  personB: PersonNode,
  persons: PersonNode[],
  relationships: RelEdge[],
  termsMap?: KinshipTermsMap,
): KinshipResult | null {
```

**3b.** Inside `computeKinship`, find the call to `findBloodKinship`:
```typescript
  const blood = findBloodKinship(personA, personB, personsMap, parentMap);
```
Replace with:
```typescript
  const blood = findBloodKinship(personA, personB, personsMap, parentMap, termsMap);
```

Also update the in-law lookup loop (the two calls inside the `for (const sId of spousesA)` block and the `for (const sId of spousesB)` block):
```typescript
    const res = findBloodKinship(spouseA, personB, personsMap, parentMap);
```
Replace each with:
```typescript
    const res = findBloodKinship(spouseA, personB, personsMap, parentMap, termsMap);
```

**3c.** Update `findBloodKinship` signature (currently line ~337) to accept and thread through `termsMap`:

Replace:
```typescript
function findBloodKinship(
  personA: PersonNode,
  personB: PersonNode,
  personsMap: Map<string, PersonNode>,
  parentMap: Map<string, string[]>,
): KinshipResult | null {
```

With:
```typescript
function findBloodKinship(
  personA: PersonNode,
  personB: PersonNode,
  personsMap: Map<string, PersonNode>,
  parentMap: Map<string, string[]>,
  termsMap?: KinshipTermsMap,
): KinshipResult | null {
```

**3d.** Inside `findBloodKinship`, find the call to `resolveBloodTerms`:
```typescript
  const [aCallsB, bCallsA, description] = resolveBloodTerms(
    dataA.depth,
    dataB.depth,
    personA,
    personB,
    dataA.path,
    dataB.path,
  );
```
Replace with:
```typescript
  const [aCallsB, bCallsA, description] = resolveBloodTerms(
    dataA.depth,
    dataB.depth,
    personA,
    personB,
    dataA.path,
    dataB.path,
    termsMap,
  );
```

**3e.** Update `resolveBloodTerms` signature (currently line ~123) to accept and use `termsMap`:

Replace:
```typescript
function resolveBloodTerms(
  depthA: number,
  depthB: number,
  personA: PersonNode,
  personB: PersonNode,
  pathA: PersonNode[], // Từ A lên tới LCA (không bao gồm LCA)
  pathB: PersonNode[], // Từ B lên tới LCA (không bao gồm LCA)
): [string, string, string] {
```

With:
```typescript
function resolveBloodTerms(
  depthA: number,
  depthB: number,
  personA: PersonNode,
  personB: PersonNode,
  pathA: PersonNode[], // Từ A lên tới LCA (không bao gồm LCA)
  pathB: PersonNode[], // Từ B lên tới LCA (không bao gồm LCA)
  termsMap?: KinshipTermsMap,
): [string, string, string] {
```

**3f.** Update `getDirectAncestorTerm` to accept an optional `termsMap` and use it for depth 1 (father/mother):

Replace the entire `getDirectAncestorTerm` function:
```typescript
function getDirectAncestorTerm(
  depth: number,
  gender: "male" | "female" | "other",
  isPaternal: boolean,
): string {
  if (depth === 1) return gender === "female" ? "Mẹ" : "Bố";
  if (depth === 2) {
```

With:
```typescript
function getDirectAncestorTerm(
  depth: number,
  gender: "male" | "female" | "other",
  isPaternal: boolean,
  termsMap?: KinshipTermsMap,
): string {
  if (depth === 1) {
    if (gender === "female") {
      return termsMap?.["mother"]?.female ?? "Mẹ";
    }
    return termsMap?.["father"]?.male ?? "Bố";
  }
  if (depth === 2) {
```

**3g.** Update both calls to `getDirectAncestorTerm` inside `resolveBloodTerms` to pass `termsMap`:

Find (appears twice):
```typescript
    const bCallsA = getDirectAncestorTerm(depthB, genderA, isPaternal);
```
And:
```typescript
    const aCallsB = getDirectAncestorTerm(depthA, genderB, isPaternal);
```
And also the recursive calls inside `resolveBloodTerms` that call it again — search for all 2 occurrences and replace each with:
```typescript
    const bCallsA = getDirectAncestorTerm(depthB, genderA, isPaternal, termsMap);
```
and:
```typescript
    const aCallsB = getDirectAncestorTerm(depthA, genderB, isPaternal, termsMap);
```

Also update the two recursive calls to `resolveBloodTerms` inside itself (the `depthA === 1 && depthB > 1` and `depthA > 1 && depthB > 1` cases). Find:
```typescript
    const [bCallsA, aCallsB, desc] = resolveBloodTerms(
      depthB,
      depthA,
      personB,
      personA,
      pathB,
      pathA,
    );
```
Replace with (both occurrences):
```typescript
    const [bCallsA, aCallsB, desc] = resolveBloodTerms(
      depthB,
      depthA,
      personB,
      personA,
      pathB,
      pathA,
      termsMap,
    );
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
cd /home/dev/giapha-os && pnpm test -- --testPathPattern="__tests__/utils/kinshipHelpers"
```

Expected: All tests PASS, including the 4 new `termsMap` tests.

- [ ] **Step 5: Run lint to catch type errors**

```bash
cd /home/dev/giapha-os && pnpm lint
```

Expected: 0 errors, 0 warnings.

- [ ] **Step 6: Commit**

```bash
cd /home/dev/giapha-os
git add utils/kinshipHelpers.ts __tests__/utils/kinshipHelpers.test.ts
git commit -m "feat(kinship): add optional termsMap to computeKinship, thread through resolveBloodTerms"
```

---

## Task 4: Server Actions and Admin Page

**Files:**
- Create: `app/admin/kinship-terms/actions.ts`
- Create: `app/admin/kinship-terms/KinshipTermsClient.tsx`
- Create: `app/admin/kinship-terms/page.tsx`
- Modify: `app/admin/page.tsx`
- Mirror all to `apps/web/app/admin/kinship-terms/` and `apps/web/app/admin/page.tsx`

- [ ] **Step 1: Create server actions**

Create `/home/dev/giapha-os/app/admin/kinship-terms/actions.ts`:

```typescript
// app/admin/kinship-terms/actions.ts
'use server'

import { getIsAdmin } from '@/utils/supabase/queries'
import { getDb } from '@/lib/db'
import { revalidateTag } from 'next/cache'
import type { KinshipRegion } from '@/types'

export async function upsertKinshipTerm(
  region: KinshipRegion,
  termKey: string,
  maleTerm: string,
  femaleTerm: string,
): Promise<{ error?: string }> {
  const isAdmin = await getIsAdmin()
  if (!isAdmin) return { error: 'Unauthorized' }

  if (!['bac', 'trung', 'nam', 'default'].includes(region)) {
    return { error: 'Invalid region' }
  }
  if (!termKey.trim() || !maleTerm.trim() || !femaleTerm.trim()) {
    return { error: 'termKey, maleTerm, and femaleTerm are required' }
  }

  const db = getDb()
  const { error } = await db
    .from('kinship_terms')
    .upsert(
      {
        region,
        term_key: termKey,
        male_term: maleTerm.trim(),
        female_term: femaleTerm.trim(),
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'region,term_key' },
    )
    .execute()

  if (error) return { error }
  revalidateTag('kinship-terms')
  return {}
}

export async function resetRegionTerms(
  region: KinshipRegion,
): Promise<{ error?: string }> {
  const isAdmin = await getIsAdmin()
  if (!isAdmin) return { error: 'Unauthorized' }

  if (!['bac', 'trung', 'nam'].includes(region)) {
    return { error: 'Can only reset bac, trung, or nam — not default' }
  }

  const db = getDb()
  const { error } = await db
    .from('kinship_terms')
    .delete()
    .eq('region', region)
    .execute()

  if (error) return { error }
  revalidateTag('kinship-terms')
  return {}
}
```

- [ ] **Step 2: Create the client component**

Create `/home/dev/giapha-os/app/admin/kinship-terms/KinshipTermsClient.tsx`:

```typescript
// app/admin/kinship-terms/KinshipTermsClient.tsx
'use client'

import { useState, useTransition } from 'react'
import { upsertKinshipTerm, resetRegionTerms } from './actions'
import { Save, Loader2, RotateCcw } from 'lucide-react'
import type { KinshipRegion } from '@/types'

export type KinshipTermRow = {
  term_key: string
  male_term: string
  female_term: string
  description: string | null
}

interface Props {
  initialTermsByRegion: Record<KinshipRegion, KinshipTermRow[]>
  defaultTerms: KinshipTermRow[]
}

const REGION_LABELS: Record<string, string> = {
  bac: 'Bắc',
  trung: 'Trung',
  nam: 'Nam',
}

const EDITABLE_REGIONS: KinshipRegion[] = ['bac', 'trung', 'nam']

export default function KinshipTermsClient({ initialTermsByRegion, defaultTerms }: Props) {
  const [activeRegion, setActiveRegion] = useState<KinshipRegion>('bac')

  return (
    <div>
      {/* Region tabs */}
      <div className="flex gap-1 border-b border-stone-200 dark:border-stone-700 mb-6">
        {EDITABLE_REGIONS.map((region) => (
          <button
            key={region}
            type="button"
            onClick={() => setActiveRegion(region)}
            className={`px-4 py-2 text-sm font-medium transition-colors border-b-2 -mb-px ${
              activeRegion === region
                ? 'border-amber-500 text-amber-700 dark:text-amber-400'
                : 'border-transparent text-stone-500 hover:text-stone-700 dark:hover:text-stone-300'
            }`}
          >
            Miền {REGION_LABELS[region]}
          </button>
        ))}
      </div>

      <RegionTermsTab
        key={activeRegion}
        region={activeRegion}
        regionTerms={initialTermsByRegion[activeRegion] ?? []}
        defaultTerms={defaultTerms}
      />
    </div>
  )
}

// ── Per-region tab ────────────────────────────────────────────────────────────

interface RegionTabProps {
  region: KinshipRegion
  regionTerms: KinshipTermRow[]
  defaultTerms: KinshipTermRow[]
}

function RegionTermsTab({ region, regionTerms, defaultTerms }: RegionTabProps) {
  // Merge: start with default terms, overlay region-specific overrides
  const merged: KinshipTermRow[] = defaultTerms.map((dt) => {
    const override = regionTerms.find((r) => r.term_key === dt.term_key)
    return override ?? dt
  })

  const [rows, setRows] = useState<KinshipTermRow[]>(merged)
  const [saving, setSaving] = useState<string | null>(null) // currently saving term_key
  const [message, setMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(null)
  const [isPending, startTransition] = useTransition()

  function handleChange(termKey: string, field: 'male_term' | 'female_term', value: string) {
    setRows((prev) =>
      prev.map((r) => (r.term_key === termKey ? { ...r, [field]: value } : r)),
    )
  }

  async function handleSaveRow(termKey: string) {
    const row = rows.find((r) => r.term_key === termKey)
    if (!row) return
    setSaving(termKey)
    setMessage(null)
    const result = await upsertKinshipTerm(region, termKey, row.male_term, row.female_term)
    setSaving(null)
    if (result.error) {
      setMessage({ type: 'error', text: result.error })
    } else {
      setMessage({ type: 'success', text: `Đã lưu "${termKey}"` })
    }
  }

  function handleReset() {
    startTransition(async () => {
      setMessage(null)
      const result = await resetRegionTerms(region)
      if (result.error) {
        setMessage({ type: 'error', text: result.error })
      } else {
        // Revert to default terms
        setRows(defaultTerms)
        setMessage({ type: 'success', text: 'Đã reset về mặc định' })
      }
    })
  }

  return (
    <div className="space-y-4">
      {message && (
        <div
          className={`rounded-lg px-4 py-3 text-sm font-medium ${
            message.type === 'error'
              ? 'bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-400'
              : 'bg-green-50 text-green-700 dark:bg-green-900/30 dark:text-green-400'
          }`}
        >
          {message.text}
        </div>
      )}

      <div className="flex justify-between items-center">
        <p className="text-sm text-stone-500">
          Chỉnh sửa trực tiếp rồi nhấn{' '}
          <span className="font-medium text-stone-700">Lưu</span> từng dòng.
        </p>
        <button
          type="button"
          onClick={handleReset}
          disabled={isPending}
          className="flex items-center gap-1.5 text-sm text-stone-500 hover:text-red-600 disabled:opacity-50 transition-colors"
        >
          {isPending ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <RotateCcw className="size-4" />
          )}
          Reset về mặc định
        </button>
      </div>

      <div className="overflow-x-auto rounded-xl border border-stone-200 dark:border-stone-700">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-stone-50 dark:bg-stone-800 border-b border-stone-200 dark:border-stone-700">
              <th className="text-left px-4 py-3 font-medium text-stone-600 dark:text-stone-400 w-1/3">
                Từ khóa
              </th>
              <th className="text-left px-4 py-3 font-medium text-stone-600 dark:text-stone-400 w-1/4">
                Nam (male_term)
              </th>
              <th className="text-left px-4 py-3 font-medium text-stone-600 dark:text-stone-400 w-1/4">
                Nữ (female_term)
              </th>
              <th className="px-4 py-3 w-16" />
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100 dark:divide-stone-700">
            {rows.map((row) => (
              <tr key={row.term_key} className="hover:bg-stone-50/50 dark:hover:bg-stone-800/50">
                <td className="px-4 py-2.5">
                  <span className="font-mono text-xs text-stone-500">{row.term_key}</span>
                  {row.description && (
                    <p className="text-xs text-stone-400 mt-0.5">{row.description}</p>
                  )}
                </td>
                <td className="px-4 py-2.5">
                  <input
                    type="text"
                    value={row.male_term}
                    onChange={(e) => handleChange(row.term_key, 'male_term', e.target.value)}
                    className="w-full rounded-lg border border-stone-200 dark:border-stone-600 bg-white dark:bg-stone-900 px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
                    aria-label={`Nam term for ${row.term_key}`}
                  />
                </td>
                <td className="px-4 py-2.5">
                  <input
                    type="text"
                    value={row.female_term}
                    onChange={(e) => handleChange(row.term_key, 'female_term', e.target.value)}
                    className="w-full rounded-lg border border-stone-200 dark:border-stone-600 bg-white dark:bg-stone-900 px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
                    aria-label={`Nữ term for ${row.term_key}`}
                  />
                </td>
                <td className="px-4 py-2.5 text-right">
                  <button
                    type="button"
                    onClick={() => handleSaveRow(row.term_key)}
                    disabled={saving === row.term_key}
                    className="flex items-center gap-1 rounded-lg bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white px-2.5 py-1.5 text-xs font-medium transition-colors"
                    aria-label={`Lưu ${row.term_key}`}
                  >
                    {saving === row.term_key ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Save className="size-3.5" />
                    )}
                    Lưu
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
```

- [ ] **Step 3: Create the server page component**

Create `/home/dev/giapha-os/app/admin/kinship-terms/page.tsx`:

```typescript
// app/admin/kinship-terms/page.tsx
import { getIsAdmin } from '@/utils/supabase/queries'
import { createServiceRoleClient } from '@/utils/supabase/api'
import { redirect } from 'next/navigation'
import { Languages } from 'lucide-react'
import KinshipTermsClient from './KinshipTermsClient'
import type { KinshipRegion } from '@/types'
import type { KinshipTermRow } from './KinshipTermsClient'

async function fetchTermsForRegion(region: KinshipRegion): Promise<KinshipTermRow[]> {
  const db = createServiceRoleClient()
  const { data } = await db
    .from('kinship_terms')
    .select('term_key, male_term, female_term, description')
    .eq('region', region)
    .order('term_key')
  return (data ?? []) as KinshipTermRow[]
}

export default async function KinshipTermsPage() {
  const isAdmin = await getIsAdmin()
  if (!isAdmin) redirect('/dashboard')

  const [bacTerms, trungTerms, namTerms, defaultTerms] = await Promise.all([
    fetchTermsForRegion('bac'),
    fetchTermsForRegion('trung'),
    fetchTermsForRegion('nam'),
    fetchTermsForRegion('default'),
  ])

  const initialTermsByRegion: Record<KinshipRegion, KinshipTermRow[]> = {
    bac: bacTerms,
    trung: trungTerms,
    nam: namTerms,
    default: defaultTerms,
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6 px-4 sm:px-6 py-8">
      <div className="flex items-center gap-3">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-teal-50 dark:bg-teal-900/30">
          <Languages className="size-5 text-teal-600" />
        </div>
        <div>
          <h1 className="text-2xl font-serif font-bold text-stone-900 dark:text-stone-100">
            Danh xưng quan hệ
          </h1>
          <p className="text-sm text-stone-500 dark:text-stone-400 mt-0.5">
            Cấu hình từ xưng hô theo vùng miền (Bắc / Trung / Nam)
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 p-6">
        <KinshipTermsClient
          initialTermsByRegion={initialTermsByRegion}
          defaultTerms={defaultTerms}
        />
      </div>
    </div>
  )
}
```

- [ ] **Step 4: Add Kinship Terms link to admin page**

Open `/home/dev/giapha-os/app/admin/page.tsx`. Add `Languages` to the Lucide import and add a new entry to `ADMIN_LINKS`:

Replace:
```typescript
import { Cpu, CreditCard, BarChart3, Bell, ChevronRight, Settings } from "lucide-react";
```
With:
```typescript
import { Cpu, CreditCard, BarChart3, Bell, ChevronRight, Settings, Languages } from "lucide-react";
```

In the `ADMIN_LINKS` array, add before the `disabled` analytics entry:
```typescript
  {
    href: "/admin/kinship-terms",
    icon: Languages,
    title: "Kinship Terms",
    description: "Cấu hình từ xưng hô theo vùng miền — Bắc / Trung / Nam",
    color: "text-teal-600",
    bg: "bg-teal-50",
  },
```

- [ ] **Step 5: Mirror files to `apps/web/`**

```bash
cp /home/dev/giapha-os/app/admin/kinship-terms/actions.ts \
   /home/dev/giapha-os/apps/web/app/admin/kinship-terms/actions.ts

cp /home/dev/giapha-os/app/admin/kinship-terms/KinshipTermsClient.tsx \
   /home/dev/giapha-os/apps/web/app/admin/kinship-terms/KinshipTermsClient.tsx

cp /home/dev/giapha-os/app/admin/kinship-terms/page.tsx \
   /home/dev/giapha-os/apps/web/app/admin/kinship-terms/page.tsx

cp /home/dev/giapha-os/app/admin/page.tsx \
   /home/dev/giapha-os/apps/web/app/admin/page.tsx
```

Note: The `mkdir` for the target directory is needed first:
```bash
mkdir -p /home/dev/giapha-os/apps/web/app/admin/kinship-terms
```

- [ ] **Step 6: Run lint**

```bash
cd /home/dev/giapha-os && pnpm lint
```

Expected: 0 errors, 0 warnings.

- [ ] **Step 7: Run all tests**

```bash
cd /home/dev/giapha-os && pnpm test
```

Expected: All tests pass, coverage ≥ 70%.

- [ ] **Step 8: Commit**

```bash
cd /home/dev/giapha-os
git add \
  app/admin/kinship-terms/actions.ts \
  app/admin/kinship-terms/KinshipTermsClient.tsx \
  app/admin/kinship-terms/page.tsx \
  app/admin/page.tsx \
  apps/web/app/admin/kinship-terms/actions.ts \
  apps/web/app/admin/kinship-terms/KinshipTermsClient.tsx \
  apps/web/app/admin/kinship-terms/page.tsx \
  apps/web/app/admin/page.tsx
git commit -m "feat(admin): add Kinship Terms editor page with per-region inline edit and reset"
```

---

## Self-Review

**Spec coverage check:**

| Spec requirement | Task |
|---|---|
| `kinship_terms` table DDL | Task 1 |
| All 21 term keys seeded | Task 1 |
| Nam/Trung overrides seeded | Task 1 |
| `user_preferences.kinship_region` column | Task 1 |
| `families.kinship_region` column | Task 1 |
| RLS policies | Task 1 |
| `KinshipRegion` / `KinshipTermsMap` types | Task 2 |
| `getKinshipTerms` cached server utility | Task 2 |
| `resolveKinshipRegion` function | Task 2 |
| `resolveKinshipRegion` tests | Task 2 |
| `computeKinship` optional `termsMap` param | Task 3 |
| `termsMap` regression tests | Task 3 |
| Server actions `upsertKinshipTerm` + `resetRegionTerms` | Task 4 |
| Admin page with Bắc/Trung/Nam tabs | Task 4 |
| Inline edit table | Task 4 |
| "Reset về mặc định" button | Task 4 |
| Admin index page link | Task 4 |
| `apps/web/` mirror | Task 4 |
| Prisma model `KinshipTerm` | Task 1 |
| `prisma-adapter.ts` mapping | Task 1 |

**Placeholder scan:** No TBD/TODO present in task steps.

**Type consistency check:**
- `KinshipRegion` defined in `types/index.ts` (Task 2), re-exported from `lib/kinship/terms.ts`, used in actions and page — consistent.
- `KinshipTermsMap` defined in `types/index.ts` (Task 2), also declared inline in `kinshipHelpers.ts` for local export — this is intentional to avoid importing `types/` in a pure utility file.
- `KinshipTermRow` type is declared in `KinshipTermsClient.tsx` and exported — page.tsx imports it from there — consistent.
- `upsertKinshipTerm` / `resetRegionTerms` are imported in `KinshipTermsClient.tsx` from `./actions` — consistent.
- `createServiceRoleClient` is imported from `@/utils/supabase/api` — matches the pattern used in `app/admin/system-settings/page.tsx`.

**Note on `getKinshipTerms` usage:** This plan wires up the DB/types/cache layer and the admin CRUD UI. Integration of `getKinshipTerms` into actual page-level kinship calculations (e.g. the public tree page or kinship route) is a follow-on step outside this plan's scope, as it requires knowing which family/user is viewing and resolving their region preference. The `resolveKinshipRegion` utility is ready for that integration.
