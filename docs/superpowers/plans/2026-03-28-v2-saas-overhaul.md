# Gia Phả OS v2 SaaS Overhaul — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Transform Gia Phả OS into a SaaS platform with tuổi mụ display, sinh phần graves, marketing homepage, extended CRUD, avatar resize, free tier limits, full dark mode, and UI standardization.

**Architecture:** Big Bang refactor — all changes in one pass. Foundation layer first (DB migration, utils, types), then API endpoints, then UI components, then dark mode sweep, then i18n and cleanup. Each task is independently testable.

**Tech Stack:** Next.js 16, React 19, TypeScript, Supabase, Tailwind CSS 4, sharp (image resize), next-intl

---

## Task 1: Database Migration

**Files:**
- Create: `docs/migrations/v1.9.3_overhaul.sql`

- [ ] **Step 1: Write migration SQL**

```sql
-- v1.9.3: SaaS Overhaul

-- 1. Grave type for sinh phần
ALTER TABLE grave_records ADD COLUMN IF NOT EXISTS grave_type TEXT DEFAULT 'standard';

-- 2. Extended person fields
ALTER TABLE persons ADD COLUMN IF NOT EXISTS occupation_detail TEXT;
ALTER TABLE persons ADD COLUMN IF NOT EXISTS company TEXT;
ALTER TABLE persons ADD COLUMN IF NOT EXISTS "position" TEXT;
ALTER TABLE persons ADD COLUMN IF NOT EXISTS education_level TEXT;
ALTER TABLE persons ADD COLUMN IF NOT EXISTS school_name TEXT;
ALTER TABLE persons ADD COLUMN IF NOT EXISTS achievements JSONB DEFAULT '[]';
ALTER TABLE persons ADD COLUMN IF NOT EXISTS hobbies TEXT;
ALTER TABLE persons ADD COLUMN IF NOT EXISTS last_words TEXT;
ALTER TABLE persons ADD COLUMN IF NOT EXISTS social_links JSONB DEFAULT '{}';
ALTER TABLE persons ADD COLUMN IF NOT EXISTS address TEXT;
ALTER TABLE persons ADD COLUMN IF NOT EXISTS email TEXT;

-- 3. Plan tier setting
INSERT INTO family_settings (setting_key, setting_value)
VALUES ('plan_tier', 'free') ON CONFLICT (setting_key) DO NOTHING;

-- 4. Indexes
CREATE INDEX IF NOT EXISTS idx_persons_email ON persons(email) WHERE email IS NOT NULL;

-- 5. Data cleanup
DELETE FROM persons WHERE full_name LIKE '%Playwright%' OR full_name LIKE '%E2E%';

-- 6. Privacy defaults
UPDATE persons SET privacy_level = 'public' WHERE is_deceased = true AND privacy_level = 'masked';
```

Save to `docs/migrations/v1.9.3_overhaul.sql`.

- [ ] **Step 2: Apply migration to Supabase**

Run via Supabase MCP `execute_sql` tool with project_id `sogzlwwdejxhrxdmugil`.

- [ ] **Step 3: Commit**

```bash
git add docs/migrations/v1.9.3_overhaul.sql
git commit -m "chore(db): add v1.9.3 migration — extended fields, grave type, plan tier"
```

---

## Task 2: Age Helper Utils (tuổi mụ)

**Files:**
- Create: `utils/ageHelpers.ts`
- Create: `__tests__/utils/ageHelpers.test.ts`

- [ ] **Step 1: Write failing tests**

```typescript
// __tests__/utils/ageHelpers.test.ts
import { calcTuoiMu, calcTuoiHienTai, calcSoNamMat, formatAgeCard, formatAgeDetail } from "@/utils/ageHelpers";

describe("ageHelpers", () => {
  describe("calcTuoiMu", () => {
    it("returns death_year - birth_year + 1", () => {
      expect(calcTuoiMu(1920, 1985)).toBe(66);
    });
    it("returns null if either year is null", () => {
      expect(calcTuoiMu(null, 1985)).toBeNull();
      expect(calcTuoiMu(1920, null)).toBeNull();
    });
  });

  describe("calcTuoiHienTai", () => {
    it("returns currentYear - birth_year + 1", () => {
      const currentYear = new Date().getFullYear();
      expect(calcTuoiHienTai(1980)).toBe(currentYear - 1980 + 1);
    });
    it("returns null if birth_year is null", () => {
      expect(calcTuoiHienTai(null)).toBeNull();
    });
  });

  describe("calcSoNamMat", () => {
    it("returns currentYear - death_year", () => {
      const currentYear = new Date().getFullYear();
      expect(calcSoNamMat(1985)).toBe(currentYear - 1985);
    });
    it("returns null if death_year is null", () => {
      expect(calcSoNamMat(null)).toBeNull();
    });
  });

  describe("formatAgeCard", () => {
    it("formats deceased person with tuổi mụ", () => {
      const person = { birth_year: 1920, death_year: 1985, is_deceased: true };
      const result = formatAgeCard(person);
      expect(result).toContain("1920");
      expect(result).toContain("1985");
      expect(result).toContain("HT 66");
    });
    it("formats living person with current age", () => {
      const person = { birth_year: 1980, death_year: null, is_deceased: false };
      const result = formatAgeCard(person);
      expect(result).toContain("1980");
      expect(result).toContain("tuổi");
      expect(result).not.toContain("HT");
    });
    it("returns 'Chưa rõ' when no birth year", () => {
      const person = { birth_year: null, death_year: null, is_deceased: false };
      expect(formatAgeCard(person)).toBe("Chưa rõ");
    });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
pnpm test -- --testPathPattern="ageHelpers"
```

Expected: FAIL — module not found.

- [ ] **Step 3: Write implementation**

```typescript
// utils/ageHelpers.ts

/**
 * Vietnamese "tuổi mụ" (lunar age) — always +1 compared to Western age.
 * Used for deceased persons: death_year - birth_year + 1
 */
export function calcTuoiMu(
  birthYear: number | null | undefined,
  deathYear: number | null | undefined,
): number | null {
  if (birthYear == null || deathYear == null) return null;
  return deathYear - birthYear + 1;
}

/**
 * Current tuổi mụ for living persons: currentYear - birth_year + 1
 */
export function calcTuoiHienTai(birthYear: number | null | undefined): number | null {
  if (birthYear == null) return null;
  return new Date().getFullYear() - birthYear + 1;
}

/**
 * Years since death: currentYear - death_year
 */
export function calcSoNamMat(deathYear: number | null | undefined): number | null {
  if (deathYear == null) return null;
  return new Date().getFullYear() - deathYear;
}

interface AgeInput {
  birth_year?: number | null;
  death_year?: number | null;
  is_deceased?: boolean;
}

/**
 * Compact format for PersonCard:
 * - Deceased: "1920-1985 · HT 66 tuổi · 41 năm"
 * - Living:   "1980 · 47 tuổi"
 * - Unknown:  "Chưa rõ"
 */
export function formatAgeCard(person: AgeInput): string {
  const { birth_year, death_year, is_deceased } = person;

  if (!birth_year) return "Chưa rõ";

  if (is_deceased && death_year) {
    const tuoiMu = calcTuoiMu(birth_year, death_year);
    const soNam = calcSoNamMat(death_year);
    return `${birth_year}-${death_year} · HT ${tuoiMu} tuổi · ${soNam} năm`;
  }

  if (is_deceased && !death_year) {
    return `${birth_year} · Đã mất`;
  }

  const tuoi = calcTuoiHienTai(birth_year);
  return `${birth_year} · ${tuoi} tuổi`;
}

/**
 * Full format for detail view:
 * - Deceased: { huongTho: "66 tuổi", soNamMat: "41 năm", birthYear: 1920, deathYear: 1985 }
 * - Living:   { tuoiHienTai: "47 tuổi", birthYear: 1980 }
 */
export function formatAgeDetail(person: AgeInput): {
  huongTho?: string;
  soNamMat?: string;
  tuoiHienTai?: string;
  birthYear: number | null;
  deathYear: number | null;
} {
  const { birth_year = null, death_year = null, is_deceased } = person;

  if (is_deceased && birth_year && death_year) {
    const tuoiMu = calcTuoiMu(birth_year, death_year)!;
    const soNam = calcSoNamMat(death_year)!;
    return {
      huongTho: `${tuoiMu} tuổi`,
      soNamMat: `${soNam} năm`,
      birthYear: birth_year,
      deathYear: death_year,
    };
  }

  return {
    tuoiHienTai: birth_year ? `${calcTuoiHienTai(birth_year)} tuổi` : undefined,
    birthYear: birth_year,
    deathYear: death_year,
  };
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
pnpm test -- --testPathPattern="ageHelpers"
```

Expected: ALL PASS

- [ ] **Step 5: Commit**

```bash
git add utils/ageHelpers.ts __tests__/utils/ageHelpers.test.ts
git commit -m "feat: add tuổi mụ (Vietnamese lunar age) helper utils with tests"
```

---

## Task 3: Plan Tier Utils (free tier enforcement)

**Files:**
- Create: `lib/plan/limits.ts`
- Create: `lib/plan/index.ts`

- [ ] **Step 1: Create limits constants**

```typescript
// lib/plan/limits.ts
export const FREE_LIMITS = {
  maxGenerations: 5,
  maxMembers: 50,
} as const;

export const PRO_FEATURES = [
  "ai_chat",
  "bot_reminders",
  "export_pdf",
  "photo_gallery",
] as const;

export type ProFeature = (typeof PRO_FEATURES)[number];
export type PlanTier = "free" | "pro";
```

- [ ] **Step 2: Create plan check functions**

```typescript
// lib/plan/index.ts
import { getDb } from "@/lib/db";
import { FREE_LIMITS, PRO_FEATURES, type PlanTier, type ProFeature } from "./limits";

export async function getPlanTier(): Promise<PlanTier> {
  const db = getDb();
  const { data } = await db
    .from("family_settings")
    .select("setting_value")
    .eq("setting_key", "plan_tier")
    .maybeSingle();
  return (data?.setting_value as PlanTier) || "free";
}

export async function checkMemberLimit(): Promise<{ allowed: boolean; current: number; max: number }> {
  const tier = await getPlanTier();
  if (tier === "pro") return { allowed: true, current: 0, max: Infinity };

  const db = getDb();
  const { count } = await db
    .from("persons")
    .select("id", { count: "exact", head: true })
    .execute();

  const current = count ?? 0;
  return {
    allowed: current < FREE_LIMITS.maxMembers,
    current,
    max: FREE_LIMITS.maxMembers,
  };
}

export async function checkGenerationLimit(generation: number): Promise<{ allowed: boolean; max: number }> {
  const tier = await getPlanTier();
  if (tier === "pro") return { allowed: true, max: Infinity };
  return {
    allowed: generation <= FREE_LIMITS.maxGenerations,
    max: FREE_LIMITS.maxGenerations,
  };
}

export async function isProFeature(feature: ProFeature): Promise<boolean> {
  const tier = await getPlanTier();
  return tier === "free" && PRO_FEATURES.includes(feature);
}
```

- [ ] **Step 3: Commit**

```bash
git add lib/plan/limits.ts lib/plan/index.ts
git commit -m "feat: add plan tier utils — free limits (5 gen, 50 members) + pro feature gates"
```

---

## Task 4: Update Person Types

**Files:**
- Modify: `types/index.ts` (Person interface, around line 53-110)

- [ ] **Step 1: Add new fields to Person interface**

In `types/index.ts`, find the Person interface and add after the existing fields (before the closing `}`):

```typescript
  // Extended fields (v1.9.3)
  occupation_detail?: string | null;
  company?: string | null;
  position?: string | null;
  education_level?: string | null;
  school_name?: string | null;
  achievements?: string[] | null; // JSONB
  hobbies?: string | null;
  last_words?: string | null;
  social_links?: { facebook?: string; zalo?: string; tiktok?: string } | null; // JSONB
  address?: string | null;
  email?: string | null;
```

- [ ] **Step 2: Commit**

```bash
git add types/index.ts
git commit -m "feat(types): add extended person fields — occupation, education, social links"
```

---

## Task 5: Install sharp + Avatar Upload API

**Files:**
- Modify: `package.json`
- Create: `app/api/v1/upload/avatar/route.ts`

- [ ] **Step 1: Install sharp**

```bash
pnpm add -w sharp
```

- [ ] **Step 2: Create avatar upload endpoint**

```typescript
// app/api/v1/upload/avatar/route.ts
import { NextRequest, NextResponse } from "next/server";
import { verifyAuth } from "@/utils/api/auth";
import { getStorage } from "@/lib/storage";
import sharp from "sharp";

export async function POST(request: NextRequest) {
  const auth = await verifyAuth(request);
  if (!auth.valid) {
    return NextResponse.json(
      { error: auth.error ?? "Unauthorized", code: "UNAUTHORIZED" },
      { status: 401 }
    );
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json(
        { error: "No file provided", code: "MISSING_FILE" },
        { status: 400 }
      );
    }

    if (!file.type.startsWith("image/")) {
      return NextResponse.json(
        { error: "File must be an image", code: "INVALID_TYPE" },
        { status: 400 }
      );
    }

    // Read file buffer and resize
    const buffer = Buffer.from(await file.arrayBuffer());
    const resized = await sharp(buffer)
      .resize(600, 600, { fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 85 })
      .toBuffer();

    // Generate unique filename
    const filename = `${auth.userId}-${Date.now()}.jpg`;
    const storage = getStorage();

    const { url, error } = await storage.upload("avatars", filename, resized, {
      contentType: "image/jpeg",
    });

    if (error) {
      return NextResponse.json(
        { error: "Upload failed", code: "UPLOAD_ERROR" },
        { status: 500 }
      );
    }

    return NextResponse.json({ url }, { status: 200 });
  } catch (err) {
    console.error("Avatar upload error:", err);
    return NextResponse.json(
      { error: "Internal server error", code: "INTERNAL_ERROR" },
      { status: 500 }
    );
  }
}
```

- [ ] **Step 3: Commit**

```bash
git add package.json pnpm-lock.yaml app/api/v1/upload/avatar/route.ts
git commit -m "feat(api): add avatar upload endpoint with sharp resize ≤600x600"
```

---

## Task 6: Update Persons API — Extended Fields + Plan Limits

**Files:**
- Modify: `app/api/v1/persons/route.ts` (ALLOWED_FIELDS + POST handler)
- Modify: `app/api/v1/persons/[id]/route.ts` (ALLOWED_FIELDS)

- [ ] **Step 1: Update ALLOWED_FIELDS in both files**

Add these to the ALLOWED_FIELDS array in both `app/api/v1/persons/route.ts` and `app/api/v1/persons/[id]/route.ts`:

```typescript
  "occupation_detail", "company", "position",
  "education_level", "school_name", "achievements",
  "hobbies", "last_words", "social_links",
  "address", "email",
```

- [ ] **Step 2: Add plan limit check to POST handler**

In `app/api/v1/persons/route.ts`, add at the top of the POST handler (after auth check, before body parsing):

```typescript
import { checkMemberLimit, checkGenerationLimit } from "@/lib/plan";

// Inside POST handler, after auth check:
const memberLimit = await checkMemberLimit();
if (!memberLimit.allowed) {
  return errorResponse(
    request,
    `Member limit reached (${memberLimit.current}/${memberLimit.max}). Upgrade to Pro.`,
    "PLAN_LIMIT",
    403
  );
}
```

And after parsing body, before creating person:

```typescript
if (personData.generation) {
  const genLimit = await checkGenerationLimit(personData.generation as number);
  if (!genLimit.allowed) {
    return errorResponse(
      request,
      `Generation limit reached (max ${genLimit.max}). Upgrade to Pro.`,
      "PLAN_LIMIT",
      403
    );
  }
}
```

- [ ] **Step 3: Commit**

```bash
git add app/api/v1/persons/route.ts app/api/v1/persons/[id]/route.ts
git commit -m "feat(api): extended person fields + free tier plan limits on create"
```

---

## Task 7: PersonCard — Tuổi mụ Display

**Files:**
- Modify: `components/PersonCard.tsx`

- [ ] **Step 1: Replace date display with formatAgeCard**

In `components/PersonCard.tsx`, add import:

```typescript
import { formatAgeCard } from "@/utils/ageHelpers";
```

Find the date display section (around lines 96-133) that uses `formatDisplayDate()`. Replace the entire birth/death date display block with:

```tsx
<span className="text-xs text-stone-500 dark:text-stone-400 font-medium truncate">
  {formatAgeCard(person)}
</span>
```

Remove the import of `formatDisplayDate` if no longer used elsewhere in this file.

- [ ] **Step 2: Verify build**

```bash
pnpm build 2>&1 | tail -5
```

Expected: Build succeeds.

- [ ] **Step 3: Commit**

```bash
git add components/PersonCard.tsx
git commit -m "feat: display tuổi mụ on PersonCard — 'HT X tuổi · Y năm'"
```

---

## Task 8: MemberDetailModal — Full Age Detail + Sinh Phần Badge

**Files:**
- Modify: `components/MemberDetailModal.tsx`

- [ ] **Step 1: Add age detail and sinh phần display**

Add imports:

```typescript
import { formatAgeDetail } from "@/utils/ageHelpers";
```

In the detail view section, find where birth/death years are displayed. Add after:

```tsx
{(() => {
  const age = formatAgeDetail(person);
  return (
    <div className="flex flex-wrap gap-2 text-sm">
      {age.huongTho && (
        <span className="px-2 py-1 bg-purple-50 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 rounded-lg text-xs font-medium">
          Hưởng thọ {age.huongTho}
        </span>
      )}
      {age.soNamMat && (
        <span className="px-2 py-1 bg-stone-100 dark:bg-stone-700 text-stone-600 dark:text-stone-300 rounded-lg text-xs font-medium">
          Đã mất {age.soNamMat}
        </span>
      )}
      {age.tuoiHienTai && (
        <span className="px-2 py-1 bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 rounded-lg text-xs font-medium">
          {age.tuoiHienTai}
        </span>
      )}
    </div>
  );
})()}
```

For sinh phần badge, find where grave info is shown and add:

```tsx
{person.grave_type === "prepared" && (
  <span className="px-2 py-1 bg-teal-50 dark:bg-teal-900/30 text-teal-700 dark:text-teal-300 rounded-lg text-xs font-medium">
    Sinh phần
  </span>
)}
```

- [ ] **Step 2: Commit**

```bash
git add components/MemberDetailModal.tsx
git commit -m "feat: add tuổi mụ detail + sinh phần badge to MemberDetailModal"
```

---

## Task 9: Member Detail Page — Sinh Phần Logic

**Files:**
- Modify: `app/dashboard/members/[id]/page.tsx`
- Modify: `app/dashboard/members/[id]/grave/actions.ts`

- [ ] **Step 1: Update grave section to allow sinh phần**

In `app/dashboard/members/[id]/page.tsx`, find line 46-55 where isDeceased controls grave fetch. Change to:

```typescript
// Always fetch grave record (supports sinh phần for living persons)
const { data: graveData } = await db
  .from("grave_records")
  .select("*")
  .eq("person_id", id)
  .maybeSingle();
const graveRecord = graveData;
const isDeceased = person.is_deceased;
```

- [ ] **Step 2: Update grave actions for sinh phần auto-type**

In `app/dashboard/members/[id]/grave/actions.ts`, in the `upsertGraveRecord` function, add before the upsert call:

```typescript
// Auto-set grave_type based on person status
const person = await db.from("persons").select("is_deceased").eq("id", personId).single();
if (!data.grave_type) {
  data.grave_type = person.data?.is_deceased ? "standard" : "prepared";
}
```

- [ ] **Step 3: Commit**

```bash
git add app/dashboard/members/[id]/page.tsx app/dashboard/members/[id]/grave/actions.ts
git commit -m "feat: allow sinh phần (prepared graves) for living persons"
```

---

## Task 10: Marketing Homepage

**Files:**
- Create: `components/MarketingHomepage.tsx`
- Create: `components/PricingTable.tsx`
- Rewrite: `app/page.tsx`
- Modify: `components/PublicHeader.tsx`
- Delete: `components/LandingHero.tsx`

- [ ] **Step 1: Create PricingTable component**

```typescript
// components/PricingTable.tsx
import { Check, X } from "lucide-react";
import Link from "next/link";

interface PricingTableProps {
  t: (key: string) => string;
}

export default function PricingTable({ t }: PricingTableProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 max-w-3xl mx-auto">
      {/* Free */}
      <div className="bg-white dark:bg-stone-800 rounded-2xl border-2 border-amber-400 p-8 shadow-sm relative">
        <div className="absolute -top-3 left-6 px-3 py-1 bg-amber-500 text-white text-xs font-bold rounded-full">
          {t("popular")}
        </div>
        <h3 className="text-xl font-bold text-stone-800 dark:text-stone-100">{t("freeTitle")}</h3>
        <div className="mt-2 mb-6">
          <span className="text-4xl font-bold text-stone-900 dark:text-stone-100">0đ</span>
          <span className="text-stone-500 dark:text-stone-400 text-sm"> / {t("forever")}</span>
        </div>
        <ul className="space-y-3 mb-8 text-sm">
          {[
            { text: t("freeGen"), ok: true },
            { text: t("freeMembers"), ok: true },
            { text: t("freeAvatar"), ok: true },
            { text: t("freeTree"), ok: true },
            { text: t("freeStats"), ok: true },
            { text: t("freeDarkI18n"), ok: true },
            { text: t("proAI"), ok: false },
            { text: t("proBot"), ok: false },
            { text: t("proExport"), ok: false },
            { text: t("proGallery"), ok: false },
          ].map((item, i) => (
            <li key={i} className="flex items-center gap-2">
              {item.ok ? (
                <Check className="size-4 text-emerald-500 shrink-0" />
              ) : (
                <X className="size-4 text-stone-300 dark:text-stone-600 shrink-0" />
              )}
              <span className={item.ok ? "text-stone-700 dark:text-stone-200" : "text-stone-400 dark:text-stone-500"}>
                {item.text}
              </span>
            </li>
          ))}
        </ul>
        <Link
          href="/register"
          className="block w-full text-center py-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold transition-colors"
        >
          {t("startFree")}
        </Link>
      </div>

      {/* Pro */}
      <div className="bg-white dark:bg-stone-800 rounded-2xl border border-stone-200 dark:border-stone-700 p-8 shadow-sm">
        <h3 className="text-xl font-bold text-stone-800 dark:text-stone-100">{t("proTitle")}</h3>
        <div className="mt-2 mb-6">
          <span className="text-4xl font-bold text-stone-900 dark:text-stone-100">—</span>
          <span className="text-stone-500 dark:text-stone-400 text-sm"> {t("comingSoon")}</span>
        </div>
        <ul className="space-y-3 mb-8 text-sm">
          {[
            t("proUnlimitedGen"),
            t("proUnlimitedMembers"),
            t("proAI"),
            t("proBot"),
            t("proExport"),
            t("proGallery"),
            t("proPriority"),
          ].map((text, i) => (
            <li key={i} className="flex items-center gap-2">
              <Check className="size-4 text-emerald-500 shrink-0" />
              <span className="text-stone-700 dark:text-stone-200">{text}</span>
            </li>
          ))}
        </ul>
        <button
          disabled
          className="block w-full text-center py-3 rounded-xl bg-stone-100 dark:bg-stone-700 text-stone-400 dark:text-stone-500 font-bold cursor-not-allowed"
        >
          {t("comingSoon")}
        </button>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Create MarketingHomepage component**

```typescript
// components/MarketingHomepage.tsx
import { ArrowRight, BarChart2, Bell, Network, Users } from "lucide-react";
import Link from "next/link";
import PricingTable from "./PricingTable";

interface MarketingHomepageProps {
  t: (key: string) => string;
  tp: (key: string) => string;
}

const FEATURES = [
  { icon: Network, colorClass: "text-amber-600", bgClass: "bg-amber-50 dark:bg-amber-900/30" },
  { icon: Users, colorClass: "text-blue-600", bgClass: "bg-blue-50 dark:bg-blue-900/30" },
  { icon: Bell, colorClass: "text-rose-600", bgClass: "bg-rose-50 dark:bg-rose-900/30" },
  { icon: BarChart2, colorClass: "text-purple-600", bgClass: "bg-purple-50 dark:bg-purple-900/30" },
];

const STEPS = [
  { num: "1", colorClass: "bg-amber-500" },
  { num: "2", colorClass: "bg-blue-500" },
  { num: "3", colorClass: "bg-emerald-500" },
];

export default function MarketingHomepage({ t, tp }: MarketingHomepageProps) {
  return (
    <div className="space-y-24 py-12 sm:py-20">
      {/* Hero */}
      <section className="max-w-4xl mx-auto text-center px-4 space-y-8">
        <h1 className="text-4xl sm:text-5xl md:text-6xl font-serif font-bold text-stone-900 dark:text-stone-100 tracking-tight leading-tight">
          {t("heroTitle1")} <span className="text-amber-600">{t("heroHighlight1")}</span>
          <br className="hidden sm:block" />
          {t("heroTitle2")} <span className="text-amber-600">{t("heroHighlight2")}</span>
        </h1>
        <p className="text-lg text-stone-500 dark:text-stone-400 max-w-2xl mx-auto">
          {t("heroDescription")}
        </p>
        <Link
          href="/register"
          className="inline-flex items-center gap-2 px-8 py-4 text-base font-bold text-white bg-amber-500 hover:bg-amber-600 rounded-2xl shadow-lg shadow-amber-500/20 hover:-translate-y-0.5 transition-all"
        >
          {tp("startFree")}
          <ArrowRight className="size-5" />
        </Link>
      </section>

      {/* Features */}
      <section className="max-w-5xl mx-auto px-4">
        <h2 className="text-2xl sm:text-3xl font-serif font-bold text-stone-900 dark:text-stone-100 text-center mb-12">
          {t("allFeaturesTitle")}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          {FEATURES.map((f, i) => (
            <div
              key={i}
              className="bg-white dark:bg-stone-800 p-6 rounded-2xl border border-stone-200 dark:border-stone-700 shadow-sm hover:shadow-md transition-shadow"
            >
              <div className={`size-12 rounded-xl ${f.bgClass} flex items-center justify-center mb-4`}>
                <f.icon className={`size-6 ${f.colorClass}`} />
              </div>
              <h3 className="font-bold text-stone-800 dark:text-stone-100 mb-2">
                {t(`feature${i + 1}Title`)}
              </h3>
              <p className="text-sm text-stone-500 dark:text-stone-400">
                {t(`feature${i + 1}Desc`)}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="max-w-4xl mx-auto px-4">
        <h2 className="text-2xl sm:text-3xl font-serif font-bold text-stone-900 dark:text-stone-100 text-center mb-12">
          {t("deployTitle")}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-8">
          {STEPS.map((s, i) => (
            <div key={i} className="text-center space-y-4">
              <div className={`size-14 ${s.colorClass} text-white font-bold text-xl rounded-2xl flex items-center justify-center mx-auto shadow-lg`}>
                {s.num}
              </div>
              <h3 className="font-bold text-stone-800 dark:text-stone-100">
                {t(`step${i + 1}Title`)}
              </h3>
              <p className="text-sm text-stone-500 dark:text-stone-400">
                {t(`step${i + 1}Desc`)}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Pricing */}
      <section className="max-w-5xl mx-auto px-4">
        <h2 className="text-2xl sm:text-3xl font-serif font-bold text-stone-900 dark:text-stone-100 text-center mb-12">
          {tp("title")}
        </h2>
        <PricingTable t={tp} />
      </section>
    </div>
  );
}
```

- [ ] **Step 3: Rewrite app/page.tsx**

```typescript
// app/page.tsx
import Footer from "@/components/Footer";
import MarketingHomepage from "@/components/MarketingHomepage";
import PublicHeader from "@/components/PublicHeader";
import { getTranslations } from "next-intl/server";
import config from "./config";

export default async function HomePage() {
  const t = await getTranslations("landing");
  const tp = await getTranslations("pricing");

  return (
    <div className="min-h-screen bg-[#fafaf9] dark:bg-stone-900 flex flex-col">
      <PublicHeader siteName={config.siteName} />
      <main className="flex-1">
        <MarketingHomepage t={(key) => t(key)} tp={(key) => tp(key)} />
      </main>
      <Footer />
    </div>
  );
}
```

- [ ] **Step 4: Update PublicHeader — remove excess CTAs**

In `components/PublicHeader.tsx`, remove the "Trang chủ" / "Home" nav link. Keep only "Giới thiệu" + "Đăng nhập".

- [ ] **Step 5: Delete LandingHero**

```bash
rm components/LandingHero.tsx
```

- [ ] **Step 6: Commit**

```bash
git add components/MarketingHomepage.tsx components/PricingTable.tsx app/page.tsx components/PublicHeader.tsx
git rm components/LandingHero.tsx
git commit -m "feat: marketing homepage with pricing table, remove old landing page"
```

---

## Task 11: i18n — Add All New Translation Keys

**Files:**
- Modify: `messages/vi.json`
- Modify: `messages/en.json`
- Modify: `messages/zh.json`

- [ ] **Step 1: Add pricing namespace to all 3 locales**

Add to `messages/vi.json`:
```json
"pricing": {
  "title": "Bảng giá",
  "popular": "Phổ biến",
  "freeTitle": "Miễn phí",
  "proTitle": "Pro",
  "forever": "mãi mãi",
  "comingSoon": "Sắp ra mắt",
  "startFree": "Tạo gia phả miễn phí",
  "freeGen": "5 thế hệ",
  "freeMembers": "50 thành viên",
  "freeAvatar": "Ảnh đại diện (≤600x600)",
  "freeTree": "Cây gia phả đầy đủ",
  "freeStats": "Thống kê & Timeline",
  "freeDarkI18n": "Dark mode & 3 ngôn ngữ",
  "proAI": "AI Chat gia phả",
  "proBot": "Bot nhắc giỗ Telegram/Zalo",
  "proExport": "Xuất PDF/ảnh",
  "proGallery": "Thư viện ảnh không giới hạn",
  "proUnlimitedGen": "Không giới hạn thế hệ",
  "proUnlimitedMembers": "Không giới hạn thành viên",
  "proPriority": "Hỗ trợ ưu tiên",
  "limitReached": "Đạt giới hạn",
  "upgradeTitle": "Nâng cấp Pro",
  "upgradeDesc": "Mở khóa toàn bộ tính năng cho dòng họ của bạn.",
  "maxMembers": "Đã đạt giới hạn {max} thành viên",
  "maxGenerations": "Đã đạt giới hạn {max} thế hệ",
  "proFeature": "Tính năng Pro"
}
```

Add to `messages/en.json`:
```json
"pricing": {
  "title": "Pricing",
  "popular": "Popular",
  "freeTitle": "Free",
  "proTitle": "Pro",
  "forever": "forever",
  "comingSoon": "Coming soon",
  "startFree": "Create free family tree",
  "freeGen": "5 generations",
  "freeMembers": "50 members",
  "freeAvatar": "Avatar photos (≤600x600)",
  "freeTree": "Full family tree",
  "freeStats": "Statistics & Timeline",
  "freeDarkI18n": "Dark mode & 3 languages",
  "proAI": "AI Family Chat",
  "proBot": "Telegram/Zalo reminder bot",
  "proExport": "Export PDF/images",
  "proGallery": "Unlimited photo gallery",
  "proUnlimitedGen": "Unlimited generations",
  "proUnlimitedMembers": "Unlimited members",
  "proPriority": "Priority support",
  "limitReached": "Limit reached",
  "upgradeTitle": "Upgrade to Pro",
  "upgradeDesc": "Unlock all features for your family.",
  "maxMembers": "Reached limit of {max} members",
  "maxGenerations": "Reached limit of {max} generations",
  "proFeature": "Pro feature"
}
```

Add to `messages/zh.json`:
```json
"pricing": {
  "title": "价格",
  "popular": "热门",
  "freeTitle": "免费",
  "proTitle": "专业版",
  "forever": "永久",
  "comingSoon": "即将推出",
  "startFree": "免费创建家谱",
  "freeGen": "5代",
  "freeMembers": "50名成员",
  "freeAvatar": "头像照片 (≤600x600)",
  "freeTree": "完整家谱",
  "freeStats": "统计与时间线",
  "freeDarkI18n": "暗色模式 & 3种语言",
  "proAI": "AI家谱对话",
  "proBot": "Telegram/Zalo提醒机器人",
  "proExport": "导出PDF/图片",
  "proGallery": "无限照片库",
  "proUnlimitedGen": "无限代数",
  "proUnlimitedMembers": "无限成员",
  "proPriority": "优先支持",
  "limitReached": "已达上限",
  "upgradeTitle": "升级到专业版",
  "upgradeDesc": "为您的家族解锁所有功能。",
  "maxMembers": "已达{max}名成员上限",
  "maxGenerations": "已达{max}代上限",
  "proFeature": "专业版功能"
}
```

- [ ] **Step 2: Add age/grave keys to members and graves namespaces**

Add to all 3 locales in `members` namespace:

vi: `"huongTho": "Hưởng thọ", "soNamMat": "Đã mất", "tuoi": "tuổi", "nam": "năm", "chuaRo": "Chưa rõ"`

en: `"huongTho": "Lived to", "soNamMat": "Passed", "tuoi": "years old", "nam": "years", "chuaRo": "Unknown"`

zh: `"huongTho": "享年", "soNamMat": "去世", "tuoi": "岁", "nam": "年", "chuaRo": "未知"`

Add to `graves` namespace:

vi: `"prepared": "Sinh phần", "sinhPhan": "Sinh phần (đã chuẩn bị)"`

en: `"prepared": "Prepared", "sinhPhan": "Prepared grave"`

zh: `"prepared": "预备墓", "sinhPhan": "预备墓（已准备）"`

Add extended field keys to `members` namespace in all 3 locales:

vi: `"occupationDetail": "Nghề nghiệp chi tiết", "company": "Công ty", "position": "Chức vụ", "educationLevel": "Trình độ học vấn", "schoolName": "Trường học", "achievements": "Thành tích", "hobbies": "Sở thích", "lastWords": "Di ngôn / Lời dặn", "socialLinks": "Mạng xã hội", "address": "Địa chỉ", "personalEmail": "Email cá nhân"`

en: `"occupationDetail": "Occupation detail", "company": "Company", "position": "Position", "educationLevel": "Education level", "schoolName": "School", "achievements": "Achievements", "hobbies": "Hobbies", "lastWords": "Last words / Testament", "socialLinks": "Social media", "address": "Address", "personalEmail": "Personal email"`

zh: `"occupationDetail": "职业详情", "company": "公司", "position": "职位", "educationLevel": "学历", "schoolName": "学校", "achievements": "成就", "hobbies": "爱好", "lastWords": "遗言", "socialLinks": "社交媒体", "address": "地址", "personalEmail": "个人邮箱"`

- [ ] **Step 3: Update landing feature keys for new marketing homepage**

Update `landing` namespace `feature1Title` through `feature4Title` and `feature1Desc` through `feature4Desc` in all 3 locales. Also update `step1Title` through `step3Title` (3 steps instead of 4):

vi:
```json
"feature1Title": "Cây gia phả trực quan",
"feature1Desc": "Sơ đồ phả hệ hiện đại, tìm kiếm nhanh, xem theo nhánh.",
"feature2Title": "Hồ sơ thành viên đầy đủ",
"feature2Desc": "Tiểu sử, hình ảnh, nghề nghiệp, mộ phần và trang tưởng niệm.",
"feature3Title": "Nhắc nhở tự động",
"feature3Desc": "Bot nhắc lịch giỗ, sinh nhật qua Telegram và Zalo.",
"feature4Title": "Thống kê gia phả",
"feature4Desc": "Biểu đồ phân bố giới tính, thế hệ, độ tuổi và hôn nhân.",
"step1Title": "Đăng ký miễn phí",
"step1Desc": "Tạo tài khoản trong 30 giây, không cần thẻ tín dụng.",
"step2Title": "Thêm thành viên",
"step2Desc": "Nhập tổ tiên đầu tiên, kết nối các mối quan hệ.",
"step3Title": "Chia sẻ gia đình",
"step3Desc": "Mời con cháu, bật trang công khai hoặc cài bot nhắc giỗ."
```

en/zh: Corresponding translations.

- [ ] **Step 4: Commit**

```bash
git add messages/vi.json messages/en.json messages/zh.json
git commit -m "feat(i18n): add pricing, age, grave, extended field keys to all 3 locales"
```

---

## Task 12: UpgradePrompt Component

**Files:**
- Create: `components/UpgradePrompt.tsx`

- [ ] **Step 1: Create component**

```typescript
// components/UpgradePrompt.tsx
"use client";

import { useTranslations } from "next-intl";
import { Crown, X } from "lucide-react";
import Link from "next/link";

interface UpgradePromptProps {
  type: "members" | "generations" | "feature";
  max?: number;
  featureName?: string;
  onClose: () => void;
}

export default function UpgradePrompt({ type, max, featureName, onClose }: UpgradePromptProps) {
  const t = useTranslations("pricing");

  const message = type === "members"
    ? t("maxMembers", { max })
    : type === "generations"
      ? t("maxGenerations", { max })
      : `${featureName} — ${t("proFeature")}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="bg-white dark:bg-stone-800 rounded-2xl shadow-xl max-w-md w-full p-8 relative">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-stone-400 hover:text-stone-600 dark:hover:text-stone-300"
        >
          <X className="size-5" />
        </button>
        <div className="text-center space-y-4">
          <div className="size-16 bg-amber-50 dark:bg-amber-900/30 rounded-2xl flex items-center justify-center mx-auto">
            <Crown className="size-8 text-amber-500" />
          </div>
          <h3 className="text-xl font-bold text-stone-800 dark:text-stone-100">
            {t("upgradeTitle")}
          </h3>
          <p className="text-sm text-stone-500 dark:text-stone-400">{message}</p>
          <p className="text-sm text-stone-500 dark:text-stone-400">{t("upgradeDesc")}</p>
          <div className="flex gap-3 pt-2">
            <button
              onClick={onClose}
              className="flex-1 py-3 rounded-xl border border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-300 font-medium hover:bg-stone-50 dark:hover:bg-stone-700 transition-colors"
            >
              {t("comingSoon")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add components/UpgradePrompt.tsx
git commit -m "feat: add UpgradePrompt modal for free tier limit display"
```

---

## Task 13: MemberForm — Extended Fields with Collapsible Sections

**Files:**
- Modify: `components/MemberForm.tsx`

- [ ] **Step 1: Add collapsible section component and new fields**

This is a large edit. In `components/MemberForm.tsx`:

1. Add a `CollapsibleSection` helper at the top of the file (after imports):

```tsx
function CollapsibleSection({ title, defaultOpen = false, children }: { title: string; defaultOpen?: boolean; children: React.ReactNode }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border border-stone-200 dark:border-stone-700 rounded-xl overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-4 py-3 bg-stone-50 dark:bg-stone-800 text-sm font-semibold text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-700 transition-colors"
      >
        {title}
        <span className={`transform transition-transform ${open ? "rotate-180" : ""}`}>▼</span>
      </button>
      {open && <div className="p-4 space-y-4 bg-white dark:bg-stone-800">{children}</div>}
    </div>
  );
}
```

2. Add state for new fields in the component (after existing state declarations).

3. Wrap existing basic fields in `<CollapsibleSection title="Thông tin cơ bản" defaultOpen>`.

4. Add 4 new collapsed sections after the basic section:

- **Nghề nghiệp & Học vấn**: `occupation_detail`, `company`, `position`, `education_level`, `school_name`
- **Cá nhân**: `hobbies`, `achievements` (textarea), `last_words` (textarea)
- **Liên hệ & MXH**: `phone`, `email`, `address`, `social_links.facebook`, `social_links.zalo`, `social_links.tiktok`
- **Ảnh**: Avatar upload (existing) + gallery note (Pro feature)

5. Include new fields in the form submission data.

This is a mechanical edit — add input fields with proper labels, following the same pattern as existing fields in the form.

- [ ] **Step 2: Build and verify**

```bash
pnpm build 2>&1 | tail -5
```

- [ ] **Step 3: Commit**

```bash
git add components/MemberForm.tsx
git commit -m "feat: add collapsible sections + extended fields to MemberForm"
```

---

## Task 14: Dark Mode Full Sweep

**Files:**
- Modify: ~67 files (see list in spec Section 7.2)

- [ ] **Step 1: Apply dark mode tokens to all files**

This is mechanical work — for each file in the list, find every `bg-white` that lacks a `dark:` variant and add the appropriate dark class per the token table:

| Pattern | Add |
|---------|-----|
| `bg-white` (cards/containers) | `dark:bg-stone-800` |
| `bg-white/70` or `bg-white/50` | `dark:bg-stone-800/70` |
| `bg-stone-50` | `dark:bg-stone-900` |
| `bg-stone-100` | `dark:bg-stone-700` |
| `text-stone-900` (without dark:) | `dark:text-stone-100` |
| `text-stone-700` (without dark:) | `dark:text-stone-200` |
| `text-stone-500` (without dark:) | `dark:text-stone-400` |
| `border-stone-200` (without dark:) | `dark:border-stone-700` |

Use parallel agents — split the 67 files into 4 groups:
- Group A: `components/` A-G (ActivityFeed through GraveSection)
- Group B: `components/` K-P (KinshipFinder through PublicDashboardSettings)
- Group C: `components/` R-Z (RelationshipManager through ZaloBotSettings)
- Group D: `app/` files (dashboard pages, public pages, admin, join, etc.)

Each agent reads the file, finds all `bg-white` without `dark:`, and adds the corresponding dark token using the Edit tool.

- [ ] **Step 2: Build and verify**

```bash
pnpm build 2>&1 | tail -5
```

- [ ] **Step 3: Commit**

```bash
git add -A
git commit -m "feat(dark): apply dark mode tokens to all 67 remaining files"
```

---

## Task 15: UI Standardization

**Files:**
- Modify: `app/globals.css`
- Modify: `app/dashboard/layout.tsx`

- [ ] **Step 1: Add utility classes to globals.css**

```css
/* UI Standard classes */
.card-base {
  @apply bg-white dark:bg-stone-800 rounded-2xl border border-stone-200 dark:border-stone-700 shadow-sm;
}

.input-base {
  @apply bg-white dark:bg-stone-700 text-stone-900 dark:text-stone-100 border border-stone-200 dark:border-stone-600 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400/50 focus:border-amber-400 transition-colors placeholder-stone-400 dark:placeholder-stone-500;
}

.heading-base {
  @apply text-2xl sm:text-3xl font-serif font-bold text-stone-800 dark:text-stone-100;
}
```

- [ ] **Step 2: Standardize dashboard layout padding**

In `app/dashboard/layout.tsx`, ensure main content area uses consistent padding:

```tsx
<main className="flex-1 p-4 sm:p-6 lg:p-8">
```

- [ ] **Step 3: Commit**

```bash
git add app/globals.css app/dashboard/layout.tsx
git commit -m "chore: add UI standard utility classes and consistent dashboard padding"
```

---

## Task 16: Data Cleanup + Public Page Fixes

**Files:**
- SQL cleanup via Supabase MCP
- Modify: `app/public/[token]/page.tsx`

- [ ] **Step 1: Run data cleanup SQL**

Via Supabase MCP `execute_sql`:
```sql
-- Remove test data
DELETE FROM persons WHERE full_name LIKE '%Playwright%' OR full_name LIKE '%E2E%';
-- Fix privacy defaults
UPDATE persons SET privacy_level = 'public' WHERE is_deceased = true AND privacy_level = 'masked';
```

- [ ] **Step 2: Update public page with tuổi mụ + grave filter**

In `app/public/[token]/page.tsx`, add `formatAgeCard` import and use it for member display. Filter grave records to only show `standard` type (not `prepared`).

- [ ] **Step 3: Commit**

```bash
git add app/public/[token]/page.tsx
git commit -m "feat: add tuổi mụ to public page, filter prepared graves from public view"
```

---

## Task 17: Build, Test, Verify

- [ ] **Step 1: Rebuild production**

```bash
pkill -f "next-server" 2>/dev/null
pnpm build 2>&1 | tail -10
```

Expected: Build succeeds with no errors.

- [ ] **Step 2: Start server and run E2E tests**

```bash
PORT=3501 nohup pnpm start > /tmp/giapha-3501.log 2>&1 &
sleep 4
npx playwright test e2e/comprehensive-test.spec.ts --workers=1 --reporter=line
```

Expected: 37/37 pass.

- [ ] **Step 3: Run unit tests**

```bash
pnpm test
```

Expected: 290+ tests pass (including new ageHelpers tests).

- [ ] **Step 4: Visual review**

Check each page in both light and dark mode:
- Homepage (marketing)
- Login page
- Dashboard
- Members (list, tree, mindmap)
- Member detail modal
- Stats, Timeline, Kinship
- Settings, Users
- Public share page

- [ ] **Step 5: Final commit and push**

```bash
git push origin main
```

---

## Verification Checklist

- [ ] PersonCard shows `HT {X} tuổi · {Y} năm` for deceased
- [ ] PersonCard shows `{birth_year} · {X} tuổi` for living
- [ ] Sinh phần can be created for living persons
- [ ] Sinh phần not visible on public pages
- [ ] Homepage: 1 main CTA, pricing table, no excess login buttons
- [ ] MemberForm has 5 collapsible sections
- [ ] Avatar upload resizes to ≤600x600
- [ ] Free tier blocks at >50 members or >5 generations
- [ ] Dark mode works on ALL pages (67 files fixed)
- [ ] 37+ E2E tests pass
- [ ] 290+ unit tests pass
- [ ] No test data in production DB
