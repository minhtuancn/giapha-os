# Multi-Family: Plan 1 — Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Lay the database, type, auth, and routing foundation for multi-family support — without breaking any existing `/dashboard/*` routes.

**Architecture:** Add `family_members` and `system_settings` tables + extend `families` table via a SQL migration. Introduce `utils/familyAuth.ts` for family-scoped permission logic (pure helpers + Supabase queries). Scaffold `/app/f/[slug]/layout.tsx` as the new family workspace entry point. Existing `/dashboard/*` routes are untouched.

**Tech Stack:** Next.js 16 App Router, TypeScript strict, Supabase (PostgreSQL + RLS), Jest + ts-jest

---

## File Map

| File | Action | Responsibility |
|---|---|---|
| `docs/migrations/v2.0.0-multi-family.sql` | Create | DB schema changes |
| `types/index.ts` | Modify | Add Family (extended), FamilyMember, FamilyMemberRole, FamilyStatus, SystemSetting types |
| `utils/familyAuth.ts` | Create | Pure role-check helpers + Supabase family queries |
| `app/f/[slug]/layout.tsx` | Create | Family workspace root layout — auth + membership guard |
| `app/f/[slug]/dashboard/page.tsx` | Create | Minimal scaffold page (full content in Plan 2) |
| `app/middleware.ts` | Modify | Allow `/f/*` routes through auth middleware |
| `__tests__/utils/familyAuth.test.ts` | Create | Unit tests for pure functions in familyAuth |

---

## Task 1: DB Migration

**Files:**
- Create: `docs/migrations/v2.0.0-multi-family.sql`

- [ ] **Step 1.1: Create migration file**

```sql
-- docs/migrations/v2.0.0-multi-family.sql
-- Multi-Family Foundation Migration
-- Run on Supabase SQL Editor or via migration tool

-- ── 1. Extend families table ─────────────────────────────────────────────────

-- Add slug: nullable first, generate for existing rows, then set NOT NULL
ALTER TABLE families ADD COLUMN IF NOT EXISTS slug TEXT;
UPDATE families
SET slug = lower(regexp_replace(name, '[^a-zA-Z0-9]+', '-', 'g'))
        || '-' || substr(id::text, 1, 8)
WHERE slug IS NULL;
ALTER TABLE families ALTER COLUMN slug SET NOT NULL;
ALTER TABLE families ADD CONSTRAINT families_slug_unique UNIQUE (slug);

-- Lifecycle status
ALTER TABLE families ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'active'
  CHECK (status IN ('active', 'archived', 'deleted'));
ALTER TABLE families ADD COLUMN IF NOT EXISTS archived_at  TIMESTAMPTZ;
ALTER TABLE families ADD COLUMN IF NOT EXISTS deleted_at   TIMESTAMPTZ;

-- Community template flag + clone tracking
ALTER TABLE families ADD COLUMN IF NOT EXISTS is_template  BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE families ADD COLUMN IF NOT EXISTS cloned_from  UUID REFERENCES families(id);

-- Per-family member limit override (NULL = use plan default)
ALTER TABLE families ADD COLUMN IF NOT EXISTS max_members  INT;

-- ── 2. family_members table ──────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS family_members (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id   UUID NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  user_id     UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  role        TEXT NOT NULL CHECK (role IN ('owner', 'admin', 'editor', 'member')),
  joined_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  invited_by  UUID REFERENCES profiles(id),
  UNIQUE (family_id, user_id)
);

CREATE INDEX IF NOT EXISTS family_members_user_idx ON family_members(user_id);
CREATE INDEX IF NOT EXISTS family_members_family_idx ON family_members(family_id);

-- Seed: make existing families.created_by the owner
INSERT INTO family_members (family_id, user_id, role)
SELECT id, created_by, 'owner'
FROM families
WHERE created_by IS NOT NULL
ON CONFLICT (family_id, user_id) DO NOTHING;

-- ── 3. system_settings table ─────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS system_settings (
  key        TEXT PRIMARY KEY,
  value      JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO system_settings (key, value) VALUES
  ('free_plan_max_families',       '{"count": 2}'),
  ('pro_plan_max_families',        '{"count": 5}'),
  ('enterprise_plan_max_families', '{"count": null}')
ON CONFLICT (key) DO NOTHING;

-- ── 4. RLS Policies ──────────────────────────────────────────────────────────

ALTER TABLE family_members ENABLE ROW LEVEL SECURITY;

-- Users can see memberships in families they belong to
CREATE POLICY "family_members_select" ON family_members
  FOR SELECT USING (
    user_id = auth.uid()
    OR family_id IN (
      SELECT family_id FROM family_members WHERE user_id = auth.uid()
    )
  );

-- Only owner/admin can insert new members (enforced in app layer too)
CREATE POLICY "family_members_insert" ON family_members
  FOR INSERT WITH CHECK (
    family_id IN (
      SELECT family_id FROM family_members
      WHERE user_id = auth.uid() AND role IN ('owner', 'admin')
    )
  );

-- Only owner/admin can delete members
CREATE POLICY "family_members_delete" ON family_members
  FOR DELETE USING (
    family_id IN (
      SELECT family_id FROM family_members
      WHERE user_id = auth.uid() AND role IN ('owner', 'admin')
    )
  );

ALTER TABLE system_settings ENABLE ROW LEVEL SECURITY;

-- Only service role (server-side) can read/write system_settings
-- App reads via API route with SUPABASE_SERVICE_ROLE_KEY
CREATE POLICY "system_settings_service_only" ON system_settings
  FOR ALL USING (false);
```

- [ ] **Step 1.2: Verify migration file exists**

```bash
cat docs/migrations/v2.0.0-multi-family.sql | head -5
```
Expected: first line is `-- docs/migrations/v2.0.0-multi-family.sql`

- [ ] **Step 1.3: Commit**

```bash
git add docs/migrations/v2.0.0-multi-family.sql
git commit -m "feat(db): add multi-family migration v2.0.0"
```

---

## Task 2: TypeScript Types

**Files:**
- Modify: `types/index.ts`

- [ ] **Step 2.1: Add new types to `types/index.ts`**

Add after the existing `UserRole` type definition (around line 9):

```typescript
// ── Multi-family types ────────────────────────────────────────────────────────

export type FamilyStatus = 'active' | 'archived' | 'deleted'
export type FamilyMemberRole = 'owner' | 'admin' | 'editor' | 'member'

export interface Family {
  id: string
  name: string
  description?: string | null
  slug: string
  status: FamilyStatus
  founder_person_id?: string | null
  created_by: string
  is_public: boolean
  is_template: boolean
  cloned_from?: string | null
  max_members?: number | null
  archived_at?: string | null
  deleted_at?: string | null
  created_at: string
  updated_at: string
}

export interface FamilyMember {
  id: string
  family_id: string
  user_id: string
  role: FamilyMemberRole
  joined_at: string
  invited_by?: string | null
}

export interface SystemSetting {
  key: string
  value: Record<string, unknown>
  updated_at: string
}

export type FamilyWithRole = Family & { my_role: FamilyMemberRole }
```

- [ ] **Step 2.2: Verify TypeScript compiles**

```bash
pnpm tsc --noEmit 2>&1 | head -20
```
Expected: No errors related to the new types.

- [ ] **Step 2.3: Commit**

```bash
git add types/index.ts
git commit -m "feat(types): add Family, FamilyMember, FamilyMemberRole, SystemSetting types"
```

---

## Task 3: familyAuth Utilities (TDD)

**Files:**
- Create: `utils/familyAuth.ts`
- Create: `__tests__/utils/familyAuth.test.ts`

- [ ] **Step 3.1: Write failing tests first**

Create `__tests__/utils/familyAuth.test.ts`:

```typescript
import { hasMinRole, checkFamilyLimit, slugify } from '@/utils/familyAuth'
import { FamilyMemberRole } from '@/types'

// ── hasMinRole ────────────────────────────────────────────────────────────────

describe('hasMinRole', () => {
  const cases: [FamilyMemberRole, FamilyMemberRole, boolean][] = [
    ['owner',  'owner',  true],
    ['owner',  'admin',  true],
    ['owner',  'editor', true],
    ['owner',  'member', true],
    ['admin',  'owner',  false],
    ['admin',  'admin',  true],
    ['admin',  'editor', true],
    ['admin',  'member', true],
    ['editor', 'owner',  false],
    ['editor', 'admin',  false],
    ['editor', 'editor', true],
    ['editor', 'member', true],
    ['member', 'owner',  false],
    ['member', 'admin',  false],
    ['member', 'editor', false],
    ['member', 'member', true],
  ]

  it.each(cases)(
    '%s vs minRole %s → %s',
    (userRole, minRole, expected) => {
      expect(hasMinRole(userRole, minRole)).toBe(expected)
    }
  )
})

// ── checkFamilyLimit ──────────────────────────────────────────────────────────

describe('checkFamilyLimit', () => {
  it('allows creation when under limit', () => {
    expect(checkFamilyLimit(1, 2)).toBe(true)
  })

  it('blocks creation when at limit', () => {
    expect(checkFamilyLimit(2, 2)).toBe(false)
  })

  it('blocks creation when over limit', () => {
    expect(checkFamilyLimit(5, 2)).toBe(false)
  })

  it('null limit means unlimited', () => {
    expect(checkFamilyLimit(100, null)).toBe(true)
  })

  it('allows first family when limit is 1', () => {
    expect(checkFamilyLimit(0, 1)).toBe(true)
  })
})

// ── slugify ───────────────────────────────────────────────────────────────────

describe('slugify', () => {
  it('lowercases and replaces spaces with hyphens', () => {
    expect(slugify('Họ Nguyễn Ninh Bình')).toBe('họ-nguyễn-ninh-bình')
  })

  it('collapses multiple spaces/hyphens', () => {
    expect(slugify('Họ   Trần--Nam Định')).toBe('họ-trần-nam-định')
  })

  it('trims leading and trailing hyphens', () => {
    expect(slugify('  Họ Lê  ')).toBe('họ-lê')
  })

  it('handles empty string', () => {
    expect(slugify('')).toBe('')
  })
})
```

- [ ] **Step 3.2: Run tests to verify they fail**

```bash
pnpm test -- --testPathPattern="familyAuth" 2>&1 | tail -10
```
Expected: `Cannot find module '@/utils/familyAuth'`

- [ ] **Step 3.3: Implement `utils/familyAuth.ts`**

```typescript
import { createClient } from '@/utils/supabase/server'
import { cookies } from 'next/headers'
import { Family, FamilyMember, FamilyMemberRole, FamilyWithRole } from '@/types'

// ── Role weights ──────────────────────────────────────────────────────────────

const ROLE_WEIGHTS: Record<FamilyMemberRole, number> = {
  owner:  4,
  admin:  3,
  editor: 2,
  member: 1,
}

// ── Pure helpers (testable without Supabase) ──────────────────────────────────

/**
 * Returns true if userRole meets or exceeds minRole.
 * Example: hasMinRole('admin', 'editor') → true
 */
export function hasMinRole(
  userRole: FamilyMemberRole,
  minRole: FamilyMemberRole
): boolean {
  return ROLE_WEIGHTS[userRole] >= ROLE_WEIGHTS[minRole]
}

/**
 * Returns true if the user can create another family.
 * maxFamilies=null means unlimited.
 */
export function checkFamilyLimit(
  currentCount: number,
  maxFamilies: number | null
): boolean {
  if (maxFamilies === null) return true
  return currentCount < maxFamilies
}

/**
 * Converts a display name to a URL-friendly slug.
 * Preserves Vietnamese characters.
 * Example: "Họ Nguyễn Ninh Bình" → "họ-nguyễn-ninh-bình"
 */
export function slugify(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

// ── Supabase queries ──────────────────────────────────────────────────────────

/** Look up a family by its URL slug. Returns null if not found or archived/deleted. */
export async function getFamilyBySlug(slug: string): Promise<Family | null> {
  const cookieStore = await cookies()
  const supabase = createClient(cookieStore)
  const { data } = await supabase
    .from('families')
    .select('*')
    .eq('slug', slug)
    .eq('status', 'active')
    .single()
  return data ?? null
}

/** Get a user's membership record for a specific family. */
export async function getFamilyMembership(
  userId: string,
  familyId: string
): Promise<FamilyMember | null> {
  const cookieStore = await cookies()
  const supabase = createClient(cookieStore)
  const { data } = await supabase
    .from('family_members')
    .select('*')
    .eq('user_id', userId)
    .eq('family_id', familyId)
    .single()
  return data ?? null
}

/** Get all active families for a user, including the user's role in each. */
export async function getUserFamilies(userId: string): Promise<FamilyWithRole[]> {
  const cookieStore = await cookies()
  const supabase = createClient(cookieStore)
  const { data } = await supabase
    .from('family_members')
    .select('role, families!inner(*)')
    .eq('user_id', userId)
    .eq('families.status', 'active')
  if (!data) return []
  return data
    .filter((d) => d.families)
    .map((d) => ({ ...(d.families as Family), my_role: d.role as FamilyMemberRole }))
}

/** Get the plan-based family limit for a user from system_settings. */
export async function getFamilyLimit(plan: string): Promise<number | null> {
  const cookieStore = await cookies()
  const supabase = createClient(cookieStore)
  const key = `${plan}_plan_max_families`
  const { data } = await supabase
    .from('system_settings')
    .select('value')
    .eq('key', key)
    .single()
  if (!data) return 2 // safe default
  return (data.value as { count: number | null }).count
}
```

- [ ] **Step 3.4: Run tests to verify they pass**

```bash
pnpm test -- --testPathPattern="familyAuth" 2>&1 | tail -15
```
Expected: `Tests: 20 passed, 20 total` (all hasMinRole cases + checkFamilyLimit + slugify)

- [ ] **Step 3.5: Commit**

```bash
git add utils/familyAuth.ts __tests__/utils/familyAuth.test.ts
git commit -m "feat(utils): add familyAuth helpers — hasMinRole, checkFamilyLimit, slugify, Supabase queries"
```

---

## Task 4: Family Workspace Routing Scaffold

**Files:**
- Create: `app/f/[slug]/layout.tsx`
- Create: `app/f/[slug]/dashboard/page.tsx`

- [ ] **Step 4.1: Create directory structure**

```bash
mkdir -p app/f/\[slug\]/dashboard
```

- [ ] **Step 4.2: Create `app/f/[slug]/layout.tsx`**

This layout is the security gate for all `/f/[slug]/*` routes. It verifies the user is authenticated and is a member of the family.

```typescript
import { redirect } from 'next/navigation'
import { getUser } from '@/utils/supabase/queries'
import { getFamilyBySlug, getFamilyMembership } from '@/utils/familyAuth'
import React from 'react'

interface Props {
  children: React.ReactNode
  params: Promise<{ slug: string }>
}

export default async function FamilyLayout({ children, params }: Props) {
  const { slug } = await params

  // 1. Auth check
  const user = await getUser()
  if (!user) {
    redirect('/login')
  }

  // 2. Family exists and is active
  const family = await getFamilyBySlug(slug)
  if (!family) {
    redirect('/families')
  }

  // 3. User is a member of this family
  const membership = await getFamilyMembership(user.id, family.id)
  if (!membership) {
    redirect('/families')
  }

  return <>{children}</>
}
```

- [ ] **Step 4.3: Create `app/f/[slug]/dashboard/page.tsx`**

Minimal scaffold — full dashboard content is built in Plan 2.

```typescript
import { redirect } from 'next/navigation'
import { getUser } from '@/utils/supabase/queries'
import { getFamilyBySlug } from '@/utils/familyAuth'

interface Props {
  params: Promise<{ slug: string }>
}

export default async function FamilyDashboardPage({ params }: Props) {
  const { slug } = await params
  const user = await getUser()
  if (!user) redirect('/login')

  const family = await getFamilyBySlug(slug)
  if (!family) redirect('/families')

  // Scaffold: render family name until Plan 2 builds the full dashboard UI
  return (
    <main className="min-h-screen p-8">
      <h1 className="text-2xl font-bold">{family.name}</h1>
      <p className="text-stone-500 mt-2">Dashboard — Plan 2 sẽ render nội dung đầy đủ tại đây.</p>
    </main>
  )
}
```

- [ ] **Step 4.4: Verify build does not break**

```bash
pnpm build 2>&1 | tail -20
```
Expected: Build succeeds (no type errors on new files).

- [ ] **Step 4.5: Commit**

```bash
git add app/f
git commit -m "feat(routing): scaffold /f/[slug]/layout and /f/[slug]/dashboard"
```

---

## Task 5: Middleware Update

**Files:**
- Modify: `app/middleware.ts`

- [ ] **Step 5.1: Read current middleware to understand the route guards**

```bash
cat app/middleware.ts
```

- [ ] **Step 5.2: Add `/f/` to protected routes**

In `app/middleware.ts`, the `ADMIN_ROUTES` and `EDITOR_ROUTES` arrays guard specific paths. The `/f/[slug]/*` routes need auth but role is checked at the layout level (via `family_members`), not in middleware.

Add `/f` to the auth-required check. Find the section that checks if the route is public and add this guard — `/f/*` routes must never pass through unauthenticated:

Locate the `PUBLIC_ROUTES` array and ensure `/f` is **not** in it (it shouldn't be). Then find where the middleware redirects unauthenticated users and confirm `/f/` routes are covered.

The existing middleware already redirects any non-PUBLIC route to `/login` if unauthenticated, so `/f/*` is automatically protected. No change needed to PUBLIC_ROUTES.

However, add `/families` to the PUBLIC_ROUTES check exception — it needs auth too:

```typescript
// Routes that don't require authentication
const PUBLIC_ROUTES = [
  "/login",
  "/setup",
  "/offline",
  "/missing-db-config",
  "/public",
  "/join",
  "/memorial",
  // NOTE: /families, /f/* are NOT listed here — they require auth
]
```

Verify `/families` is absent from PUBLIC_ROUTES (it should be — it's a new route we'll add in Plan 2 and it requires auth).

- [ ] **Step 5.3: Run full test suite to confirm no regressions**

```bash
pnpm test 2>&1 | tail -20
```
Expected: All existing tests pass.

- [ ] **Step 5.4: Commit middleware (even if no change was needed)**

```bash
git add app/middleware.ts
git commit -m "chore(middleware): confirm /f/* routes are auth-protected (no code change needed)"
```

If middleware was already correct and needed no change, skip the commit.

---

## Task 6: Final Verification

- [ ] **Step 6.1: Run full test suite**

```bash
pnpm test 2>&1 | tail -20
```
Expected: All tests pass including new `familyAuth` tests.

- [ ] **Step 6.2: TypeScript strict check**

```bash
pnpm tsc --noEmit 2>&1 | head -30
```
Expected: 0 errors.

- [ ] **Step 6.3: Lint check**

```bash
pnpm lint 2>&1 | tail -10
```
Expected: 0 errors, 0 warnings.

- [ ] **Step 6.4: Verify new routes are accessible in dev (manual)**

```bash
pnpm dev
```
- Open `http://localhost:3000/f/any-slug/dashboard` while logged out → should redirect to `/login`
- Open while logged in but slug doesn't exist → should redirect to `/families` (which 404s in Plan 1 — that's OK)

- [ ] **Step 6.5: Final commit (if any loose files)**

```bash
git status
```
Commit anything uncommitted with `git commit -m "chore: plan 1 foundation complete"`.

---

## What's Next

- **Plan 2** (`2026-03-30-multi-family-plan2-family-ux.md`) builds:
  - `/families` — My Families page with 3 tabs
  - `/families/new` — Onboarding Wizard (4 steps)
  - `/f/[slug]/settings/delete` — Archive/Delete UI
  - Full `/f/[slug]/dashboard` replacing the scaffold

- **Plan 3** (`2026-03-30-multi-family-plan3-community-admin.md`) builds:
  - `/families/community` — Community Discovery + Clone/Join
  - `/admin/system-settings` — Plan limits + template management
  - `app/api/cron/purge-families` — 30-day hard delete job
