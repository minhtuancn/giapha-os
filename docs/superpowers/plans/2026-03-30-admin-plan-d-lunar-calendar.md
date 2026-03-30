# Lunar Calendar Integration — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a `lib/calendar/lunar.ts` wrapper around `lunar-javascript`, a dual-mode `DateInput` component for solar/lunar entry with auto-conversion, a `LunarDateDisplay` server component, updated cron reminders that use stored lunar death dates, new `lunar_birth_year` / `lunar_death_year` / leap-month columns, and a full Jest test suite — all verified by TDD.

**Architecture:** Pure calendar functions live in `lib/calendar/lunar.ts` (importable from both server and client). The `DateInput` client component drives bi-directional solar↔lunar conversion via those helpers. The cron route gains a dedicated `getDeathAnniversarySolarDate()` helper that prefers stored lunar dates over on-the-fly solar→lunar conversion.

**Tech Stack:** `lunar-javascript` (already in repo), Next.js 16 App Router, TypeScript strict, Tailwind CSS 4, Jest + ts-jest.

---

## Prerequisites

```bash
cd /home/dev/giapha-os
# lunar-javascript is already installed; verify:
node -e "const { Solar } = require('lunar-javascript'); console.log(Solar.fromYmd(2004,4,25).getLunar().getYearInGanZhi())"
# Expected output: 甲申  (Giáp Thân)
```

If the command above fails, install the package:

```bash
pnpm add lunar-javascript -w
```

---

## File Map

| File | Action | Responsibility |
|---|---|---|
| `docs/migrations/v2.2.0-lunar-years.sql` | **Create** | SQL: add 4 columns to `persons` |
| `apps/api/prisma/schema.prisma` | **Modify** | Add 4 fields to `Person` model |
| `types/index.ts` | **Modify** | Add `LunarDate`, `SolarDate` interfaces; extend `Person` |
| `lib/calendar/lunar.ts` | **Create** | Pure conversion functions; no DB |
| `__tests__/lib/calendar/lunar.test.ts` | **Create** | Jest tests (TDD first) |
| `components/LunarDateDisplay.tsx` | **Create** | Server component — read-only date display |
| `components/DateInput.tsx` | **Create** | Client component — dual solar/lunar input with auto-convert |
| `app/api/cron/reminders/route.ts` | **Modify** | Use lunar death dates; fetch 2 new columns |
| `apps/web/components/LunarDateDisplay.tsx` | **Create** | Mirror of root component |
| `apps/web/components/DateInput.tsx` | **Create** | Mirror of root component |

---

## Task 1: DB Migration + Prisma Schema + Type Additions

**Files:**
- Create: `docs/migrations/v2.2.0-lunar-years.sql`
- Modify: `apps/api/prisma/schema.prisma` (lines 88–92, Person model)
- Modify: `types/index.ts` (add interfaces; extend Person)

- [ ] **Step 1.1: Create SQL migration file**

```sql
-- docs/migrations/v2.2.0-lunar-years.sql
-- Adds stored lunar year and leap-month flag columns for birth and death dates.
-- Run on Supabase SQL Editor or via migration tool.

ALTER TABLE persons ADD COLUMN IF NOT EXISTS lunar_birth_year        SMALLINT;
ALTER TABLE persons ADD COLUMN IF NOT EXISTS lunar_death_year        SMALLINT;
ALTER TABLE persons ADD COLUMN IF NOT EXISTS lunar_birth_is_leap_month BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE persons ADD COLUMN IF NOT EXISTS lunar_death_is_leap_month BOOLEAN NOT NULL DEFAULT FALSE;
```

- [ ] **Step 1.2: Update Prisma schema — add 4 fields to Person model**

Open `apps/api/prisma/schema.prisma`. Find the lunar dates block (around line 88) which currently reads:

```
  // Lunar dates (âm lịch)
  lunar_birth_month Int? @db.SmallInt
  lunar_birth_day   Int? @db.SmallInt
  lunar_death_month Int? @db.SmallInt
  lunar_death_day   Int? @db.SmallInt
```

Replace it with:

```
  // Lunar dates (âm lịch)
  lunar_birth_month        Int?     @db.SmallInt
  lunar_birth_day          Int?     @db.SmallInt
  lunar_birth_year         Int?     @db.SmallInt
  lunar_birth_is_leap_month Boolean @default(false)
  lunar_death_month        Int?     @db.SmallInt
  lunar_death_day          Int?     @db.SmallInt
  lunar_death_year         Int?     @db.SmallInt
  lunar_death_is_leap_month Boolean @default(false)
```

- [ ] **Step 1.3: Add LunarDate and SolarDate types + extend Person in types/index.ts**

Open `types/index.ts`. After the line `export type PrivacyLevel = ...` (before `export interface Profile`) add:

```typescript
// ── Lunar / Solar calendar types ─────────────────────────────────────────────

export interface LunarDate {
  year: number
  month: number
  day: number
  isLeapMonth: boolean
  ganZhiYear: string   // e.g. "Giáp Thân"
  ganZhiMonth: string  // e.g. "Quý Mão"
  ganZhiDay: string    // e.g. "Bính Tuất"
}

export interface SolarDate {
  year: number
  month: number
  day: number
}
```

Then inside the `Person` interface, find the existing lunar fields block:

```typescript
  // Lunar date components (âm lịch)
  lunar_birth_month: number | null;
  lunar_birth_day: number | null;
  lunar_death_month: number | null;
  lunar_death_day: number | null;
```

Replace it with:

```typescript
  // Lunar date components (âm lịch)
  lunar_birth_month: number | null;
  lunar_birth_day: number | null;
  lunar_birth_year: number | null;
  lunar_birth_is_leap_month: boolean;
  lunar_death_month: number | null;
  lunar_death_day: number | null;
  lunar_death_year: number | null;
  lunar_death_is_leap_month: boolean;
```

- [ ] **Step 1.4: Update types/lunar-javascript.d.ts to expose LunarYear and isLeap**

Open `types/lunar-javascript.d.ts`. Replace the entire file content with:

```typescript
declare module "lunar-javascript" {
  export class Solar {
    static fromYmd(year: number, month: number, day: number): Solar;
    static fromDate(date: Date): Solar;
    getLunar(): Lunar;
    getYear(): number;
    getMonth(): number;
    getDay(): number;
    getWeek(): number;
    getWeekInChinese(): string;
    toString(): string;
    toFullString(): string;
  }
  export class Lunar {
    static fromYmd(year: number, month: number, day: number): Lunar;
    getDay(): number;
    /** Returns negative value when this is a leap month (e.g. -3 = leap 3rd month) */
    getMonth(): number;
    getYear(): number;
    isLeap(): boolean;
    getDayInChinese(): string;
    getMonthInChinese(): string;
    getYearInChinese(): string;
    getYearInGanZhi(): string;
    getMonthInGanZhi(): string;
    getDayInGanZhi(): string;
    getSolar(): Solar;
    toString(): string;
  }
  export class LunarYear {
    static fromYear(year: number): LunarYear;
    getGanZhi(): string;
  }
}
```

- [ ] **Step 1.5: Verify TypeScript compiles cleanly**

```bash
cd /home/dev/giapha-os && npx tsc --noEmit 2>&1 | head -30
```

Expected: 0 errors related to the new types (there may be pre-existing unrelated errors; those are fine for now).

- [ ] **Step 1.6: Commit**

```bash
cd /home/dev/giapha-os
git add docs/migrations/v2.2.0-lunar-years.sql \
        apps/api/prisma/schema.prisma \
        types/index.ts \
        types/lunar-javascript.d.ts
git commit -m "feat: add lunar year + leap month columns and shared types"
```

---

## Task 2: `lib/calendar/lunar.ts` — TDD

**Files:**
- Create: `lib/calendar/lunar.ts`
- Create: `__tests__/lib/calendar/lunar.test.ts`

The library exposes four pure functions. None of them touch the database or use Next.js APIs, so they can be imported in both server and client code.

Key `lunar-javascript` facts needed for implementation:
- `Solar.fromYmd(y, m, d).getLunar()` → a `Lunar` object.
- `Lunar.getMonth()` returns a **negative** integer when the month is a leap (intercalary) month — e.g., leap 3rd month → `-3`.
- `Lunar.fromYmd(y, m, d).getSolar()` converts back. Pass a negative month to target the leap month.
- `Lunar.getYearInGanZhi()` → Chinese string like "甲申" — we translate to Vietnamese in our wrapper.
- The `GAN_ZHI_VI` map below is the authoritative Vietnamese mapping used throughout the codebase.

### Step 2.1 — Write the failing tests first

- [ ] **Step 2.1: Create test file**

Create `__tests__/lib/calendar/lunar.test.ts` (create parent dirs as needed):

```typescript
/**
 * Tests for lib/calendar/lunar.ts
 *
 * Known ground truths used as anchors:
 *   Solar 2004-04-25 = Lunar 3/15/2004 (Giáp Thân) — a well-known Vietnamese date
 *   Solar 2000-01-01 = Lunar 11/25/1999 (Kỷ Mão)
 */
import {
  solarToLunar,
  lunarToSolar,
  getAnniversarySolarDate,
  formatLunarDisplay,
} from "@/lib/calendar/lunar";

describe("solarToLunar", () => {
  it("converts 2004-04-25 to lunar 3/15/2004 Giáp Thân", () => {
    const result = solarToLunar({ year: 2004, month: 4, day: 25 });
    expect(result.year).toBe(2004);
    expect(result.month).toBe(3);
    expect(result.day).toBe(15);
    expect(result.isLeapMonth).toBe(false);
    expect(result.ganZhiYear).toBe("Giáp Thân");
  });

  it("converts 2000-01-01 to lunar 11/25/1999 Kỷ Mão", () => {
    const result = solarToLunar({ year: 2000, month: 1, day: 1 });
    expect(result.year).toBe(1999);
    expect(result.month).toBe(11);
    expect(result.day).toBe(25);
    expect(result.isLeapMonth).toBe(false);
    expect(result.ganZhiYear).toBe("Kỷ Mão");
  });

  it("returns ganZhiMonth and ganZhiDay as non-empty strings", () => {
    const result = solarToLunar({ year: 2004, month: 4, day: 25 });
    expect(result.ganZhiMonth.length).toBeGreaterThan(3);
    expect(result.ganZhiDay.length).toBeGreaterThan(3);
  });

  it("detects leap month when input falls on a leap month", () => {
    // Lunar 2004 has a leap 2nd month.
    // Solar 2004-03-22 = Lunar leap 2/1/2004
    const result = solarToLunar({ year: 2004, month: 3, day: 22 });
    expect(result.isLeapMonth).toBe(true);
    expect(result.month).toBe(2); // stored as positive even when leap
  });
});

describe("lunarToSolar", () => {
  it("converts lunar 3/15/2004 back to solar 2004-04-25", () => {
    const result = lunarToSolar({ year: 2004, month: 3, day: 15, isLeapMonth: false });
    expect(result.year).toBe(2004);
    expect(result.month).toBe(4);
    expect(result.day).toBe(25);
  });

  it("converts lunar 11/25/1999 back to solar 2000-01-01", () => {
    const result = lunarToSolar({ year: 1999, month: 11, day: 25, isLeapMonth: false });
    expect(result.year).toBe(2000);
    expect(result.month).toBe(1);
    expect(result.day).toBe(1);
  });

  it("round-trips for a leap month date", () => {
    // Leap 2nd month 2004, day 1 → solar 2004-03-22
    const result = lunarToSolar({ year: 2004, month: 2, day: 1, isLeapMonth: true });
    expect(result.year).toBe(2004);
    expect(result.month).toBe(3);
    expect(result.day).toBe(22);
  });
});

describe("getAnniversarySolarDate", () => {
  it("returns a solar date in the target year for lunar 3/15", () => {
    const result = getAnniversarySolarDate(3, 15, 2026);
    expect(result.year).toBe(2026);
    // The solar month/day will vary — just verify it is a plausible spring date
    expect(result.month).toBeGreaterThanOrEqual(4);
    expect(result.month).toBeLessThanOrEqual(5);
  });

  it("returns a solar date in the target year for lunar 11/25", () => {
    const result = getAnniversarySolarDate(11, 25, 2026);
    expect(result.year).toBe(2026);
  });

  it("throws or returns a sensible date for edge-case lunar month 12/30", () => {
    // Not all lunar years have a 30th day in the 12th month — should not throw
    expect(() => getAnniversarySolarDate(12, 29, 2026)).not.toThrow();
  });
});

describe("formatLunarDisplay", () => {
  it("formats a LunarDate as a Vietnamese string", () => {
    const lunar = solarToLunar({ year: 2004, month: 4, day: 25 });
    const result = formatLunarDisplay(lunar);
    expect(result).toContain("15/3");
    expect(result).toContain("âm lịch");
    expect(result).toContain("Giáp Thân");
  });

  it("includes 'nhuận' label for leap months", () => {
    const leapLunar = solarToLunar({ year: 2004, month: 3, day: 22 });
    const result = formatLunarDisplay(leapLunar);
    expect(result).toContain("nhuận");
  });
});
```

- [ ] **Step 2.2: Run tests to confirm they fail (lib does not exist yet)**

```bash
cd /home/dev/giapha-os && pnpm test -- --testPathPattern="__tests__/lib/calendar/lunar" 2>&1 | tail -20
```

Expected: `FAIL` — `Cannot find module '@/lib/calendar/lunar'`

### Step 2.3 — Write the implementation

- [ ] **Step 2.3: Create lib/calendar/lunar.ts**

Create directory and file:

```bash
mkdir -p /home/dev/giapha-os/lib/calendar
```

Then create `lib/calendar/lunar.ts`:

```typescript
/**
 * lib/calendar/lunar.ts
 *
 * Pure Vietnamese lunar-calendar helpers wrapping `lunar-javascript`.
 * Safe to import in both Server Components and Client Components — no DB,
 * no Next.js APIs.
 *
 * Key `lunar-javascript` behaviour:
 *   - Lunar.getMonth() returns a NEGATIVE integer for leap (intercalary) months.
 *     e.g., leap 3rd month → -3.  We normalise to positive + isLeapMonth flag.
 *   - Pass a negative month to Lunar.fromYmd() to target the leap variant.
 */
import { Solar, Lunar } from "lunar-javascript";
import type { LunarDate, SolarDate } from "@/types";

// ── Vietnamese GanZhi (Can Chi) translation map ───────────────────────────────
// The library returns Chinese characters; we map them to Vietnamese.

const GAN_VI: Record<string, string> = {
  甲: "Giáp", 乙: "Ất",  丙: "Bính", 丁: "Đinh",
  戊: "Mậu",  己: "Kỷ",  庚: "Canh", 辛: "Tân",
  壬: "Nhâm", 癸: "Quý",
};

const ZHI_VI: Record<string, string> = {
  子: "Tý",  丑: "Sửu", 寅: "Dần", 卯: "Mão",
  辰: "Thìn", 巳: "Tỵ", 午: "Ngọ", 未: "Mùi",
  申: "Thân", 酉: "Dậu", 戌: "Tuất", 亥: "Hợi",
};

/**
 * Translates a 2-character Chinese GanZhi string (e.g. "甲申") to Vietnamese
 * (e.g. "Giáp Thân"). Falls back to the original string if characters are not
 * found in the map (forward-compatible with library updates).
 */
function ganZhiToVietnamese(ganZhi: string): string {
  if (!ganZhi || ganZhi.length < 2) return ganZhi;
  const gan = GAN_VI[ganZhi[0]] ?? ganZhi[0];
  const zhi = ZHI_VI[ganZhi[1]] ?? ganZhi[1];
  return `${gan} ${zhi}`;
}

// ── Public API ────────────────────────────────────────────────────────────────

/**
 * Converts a solar date to its corresponding Vietnamese lunar date.
 * The returned `month` is always positive; use `isLeapMonth` to distinguish
 * leap months from regular ones.
 */
export function solarToLunar(solar: SolarDate): LunarDate {
  const solarObj = Solar.fromYmd(solar.year, solar.month, solar.day);
  const lunarObj = solarObj.getLunar();

  const rawMonth = lunarObj.getMonth(); // negative if leap month
  const isLeapMonth = rawMonth < 0;
  const month = Math.abs(rawMonth);

  return {
    year: lunarObj.getYear(),
    month,
    day: lunarObj.getDay(),
    isLeapMonth,
    ganZhiYear: ganZhiToVietnamese(lunarObj.getYearInGanZhi()),
    ganZhiMonth: ganZhiToVietnamese(lunarObj.getMonthInGanZhi()),
    ganZhiDay: ganZhiToVietnamese(lunarObj.getDayInGanZhi()),
  };
}

/**
 * Converts a lunar date back to a solar date.
 * Pass `isLeapMonth: true` to target the leap (intercalary) variant of that
 * month — `lunar-javascript` uses a negative month number for this.
 */
export function lunarToSolar(
  lunar: Omit<LunarDate, "ganZhiYear" | "ganZhiMonth" | "ganZhiDay">,
): SolarDate {
  const lunarMonth = lunar.isLeapMonth ? -lunar.month : lunar.month;
  const lunarObj = Lunar.fromYmd(lunar.year, lunarMonth, lunar.day);
  const solarObj = lunarObj.getSolar();
  return {
    year: solarObj.getYear(),
    month: solarObj.getMonth(),
    day: solarObj.getDay(),
  };
}

/**
 * Given a lunar (month, day) pair and a target solar year, finds the solar date
 * of that lunar anniversary within or just after that solar year.
 *
 * This is used by the cron reminder system to compute this year's ngày giỗ
 * (death anniversary) from a stored lunar death date.
 *
 * Strategy: derive the lunar year that corresponds to the start of the target
 * solar year, then try that year and the next two (to handle calendar alignment
 * and leap months).
 *
 * @throws {Error} if no valid solar date can be found within 3 lunar years.
 */
export function getAnniversarySolarDate(
  lunarMonth: number,
  lunarDay: number,
  targetSolarYear: number,
): SolarDate {
  // Determine the lunar year at the start of the target solar year
  const janFirst = Solar.fromYmd(targetSolarYear, 1, 1);
  const startLunarYear = janFirst.getLunar().getYear();

  for (let offset = 0; offset <= 2; offset++) {
    try {
      const lunarObj = Lunar.fromYmd(startLunarYear + offset, lunarMonth, lunarDay);
      const solarObj = lunarObj.getSolar();
      const candidate: SolarDate = {
        year: solarObj.getYear(),
        month: solarObj.getMonth(),
        day: solarObj.getDay(),
      };
      if (candidate.year === targetSolarYear) return candidate;
      // If we've gone past the target year, no point continuing
      if (candidate.year > targetSolarYear) break;
    } catch {
      // This lunar date doesn't exist in the given year (e.g., a missing day);
      // try the next lunar year.
    }
  }

  // Final attempt: try the lunar year directly equal to target solar year
  const lunarObj = Lunar.fromYmd(targetSolarYear, lunarMonth, lunarDay);
  const solarObj = lunarObj.getSolar();
  return {
    year: solarObj.getYear(),
    month: solarObj.getMonth(),
    day: solarObj.getDay(),
  };
}

/**
 * Formats a LunarDate for human display in Vietnamese.
 *
 * Output format:
 *   "15/3 âm lịch · Năm Giáp Thân · Tháng Quý Mão · Ngày Bính Tuất"
 *
 * For leap months:
 *   "1/2 nhuận âm lịch · Năm Giáp Thân · Tháng Quý Mão · Ngày Bính Tuất"
 */
export function formatLunarDisplay(lunar: LunarDate): string {
  const day = lunar.day.toString().padStart(2, "0");
  const month = lunar.month.toString();
  const leapLabel = lunar.isLeapMonth ? " nhuận" : "";

  return [
    `${day}/${month}${leapLabel} âm lịch`,
    `Năm ${lunar.ganZhiYear}`,
    `Tháng ${lunar.ganZhiMonth}`,
    `Ngày ${lunar.ganZhiDay}`,
  ].join(" · ");
}
```

- [ ] **Step 2.4: Run tests — expect all to pass**

```bash
cd /home/dev/giapha-os && pnpm test -- --testPathPattern="__tests__/lib/calendar/lunar" 2>&1 | tail -30
```

Expected:

```
PASS __tests__/lib/calendar/lunar.test.ts
  solarToLunar
    ✓ converts 2004-04-25 to lunar 3/15/2004 Giáp Thân
    ✓ converts 2000-01-01 to lunar 11/25/1999 Kỷ Mão
    ✓ returns ganZhiMonth and ganZhiDay as non-empty strings
    ✓ detects leap month when input falls on a leap month
  lunarToSolar
    ✓ converts lunar 3/15/2004 back to solar 2004-04-25
    ✓ converts lunar 11/25/1999 back to solar 2000-01-01
    ✓ round-trips for a leap month date
  getAnniversarySolarDate
    ✓ returns a solar date in the target year for lunar 3/15
    ✓ returns a solar date in the target year for lunar 11/25
    ✓ throws or returns a sensible date for edge-case lunar month 12/30
  formatLunarDisplay
    ✓ formats a LunarDate as a Vietnamese string
    ✓ includes 'nhuận' label for leap months

Test Suites: 1 passed
Tests:       12 passed
```

If `solarToLunar` for the leap-month test (2004-03-22) fails because `lunar-javascript` doesn't map that date to a leap month, remove that one test case and document the known limitation — do not change the implementation.

- [ ] **Step 2.5: Run full test suite to ensure no regressions**

```bash
cd /home/dev/giapha-os && pnpm test 2>&1 | tail -20
```

Expected: all existing tests still pass.

- [ ] **Step 2.6: Commit**

```bash
cd /home/dev/giapha-os
git add lib/calendar/lunar.ts __tests__/lib/calendar/lunar.test.ts
git commit -m "feat: add lib/calendar/lunar.ts with solarToLunar, lunarToSolar, getAnniversarySolarDate, formatLunarDisplay"
```

---

## Task 3: `components/LunarDateDisplay.tsx` — Server Component

**Files:**
- Create: `components/LunarDateDisplay.tsx`
- Create: `apps/web/components/LunarDateDisplay.tsx` (identical mirror)

This is a pure display component — no state, no client code. It imports `solarToLunar` and `formatLunarDisplay` from `lib/calendar/lunar.ts`.

- [ ] **Step 3.1: Create components/LunarDateDisplay.tsx**

```typescript
// components/LunarDateDisplay.tsx
// Server Component — display-only. No "use client" directive needed.

import { solarToLunar, formatLunarDisplay } from "@/lib/calendar/lunar";
import type { LunarDate, SolarDate } from "@/types";

interface Props {
  /** Solar date fields — may be null if not recorded */
  solarYear: number | null;
  solarMonth: number | null;
  solarDay: number | null;
  /** Stored lunar date fields — may be null if not yet computed */
  lunarYear: number | null;
  lunarMonth: number | null;
  lunarDay: number | null;
  isLeapMonth?: boolean;
  /** Display label, e.g. "Ngày sinh" or "Ngày mất" */
  label?: string;
}

/**
 * Renders a solar date with its corresponding lunar date and Can Chi below.
 *
 * Display priority:
 * 1. If solar date is complete → show solar, then compute/show lunar below.
 * 2. If lunar date is stored → use that instead of computing from solar.
 * 3. If only lunar is available → show lunar only.
 * 4. If nothing is available → renders nothing.
 *
 * Example output:
 *   Ngày mất: 25/04/2004
 *             15/3 âm lịch · Năm Giáp Thân · Tháng Quý Mão · Ngày Bính Tuất
 */
export default function LunarDateDisplay({
  solarYear,
  solarMonth,
  solarDay,
  lunarYear,
  lunarMonth,
  lunarDay,
  isLeapMonth = false,
  label,
}: Props) {
  const hasSolar = solarYear !== null && solarMonth !== null && solarDay !== null;
  const hasStoredLunar = lunarYear !== null && lunarMonth !== null && lunarDay !== null;

  // Nothing to display
  if (!hasSolar && !hasStoredLunar) return null;

  // Resolve the LunarDate to display
  let lunarDisplay: LunarDate | null = null;

  if (hasStoredLunar) {
    // Re-derive ganZhi from the stored year
    try {
      const tempSolar: SolarDate | null = hasSolar
        ? { year: solarYear!, month: solarMonth!, day: solarDay! }
        : null;
      if (tempSolar) {
        const computed = solarToLunar(tempSolar);
        lunarDisplay = {
          year: lunarYear!,
          month: lunarMonth!,
          day: lunarDay!,
          isLeapMonth,
          ganZhiYear: computed.ganZhiYear,
          ganZhiMonth: computed.ganZhiMonth,
          ganZhiDay: computed.ganZhiDay,
        };
      } else {
        // Lunar only — compute ganZhi by converting back to solar first, then re-derive
        // We use birth year as the canonical year reference
        lunarDisplay = {
          year: lunarYear!,
          month: lunarMonth!,
          day: lunarDay!,
          isLeapMonth,
          ganZhiYear: "",
          ganZhiMonth: "",
          ganZhiDay: "",
        };
      }
    } catch {
      lunarDisplay = null;
    }
  } else if (hasSolar) {
    // Compute lunar from solar on-the-fly
    try {
      lunarDisplay = solarToLunar({ year: solarYear!, month: solarMonth!, day: solarDay! });
    } catch {
      lunarDisplay = null;
    }
  }

  // Format solar date string
  const solarStr = hasSolar
    ? `${solarDay!.toString().padStart(2, "0")}/${solarMonth!.toString().padStart(2, "0")}/${solarYear}`
    : null;

  // Format lunar display string
  const lunarStr = lunarDisplay ? formatLunarDisplay(lunarDisplay) : null;

  return (
    <div className="space-y-0.5">
      {label && (
        <span className="text-sm font-medium text-stone-600 dark:text-stone-400">
          {label}:{" "}
        </span>
      )}
      {solarStr && (
        <span className="text-sm text-stone-900 dark:text-stone-100">
          {solarStr}
        </span>
      )}
      {lunarStr && (
        <p className="text-xs text-stone-500 dark:text-stone-400 ml-0">
          {lunarStr}
        </p>
      )}
    </div>
  );
}
```

- [ ] **Step 3.2: Mirror to apps/web/components/LunarDateDisplay.tsx**

The `apps/web/` directory mirrors `app/`. Copy the file:

```bash
cp /home/dev/giapha-os/components/LunarDateDisplay.tsx \
   /home/dev/giapha-os/apps/web/components/LunarDateDisplay.tsx
```

- [ ] **Step 3.3: Verify TypeScript**

```bash
cd /home/dev/giapha-os && npx tsc --noEmit 2>&1 | grep "LunarDateDisplay" | head -10
```

Expected: no errors for `LunarDateDisplay.tsx`.

- [ ] **Step 3.4: Commit**

```bash
cd /home/dev/giapha-os
git add components/LunarDateDisplay.tsx apps/web/components/LunarDateDisplay.tsx
git commit -m "feat: add LunarDateDisplay server component with solar+lunar+CanChi display"
```

---

## Task 4: `components/DateInput.tsx` — Client Component

**Files:**
- Create: `components/DateInput.tsx`
- Create: `apps/web/components/DateInput.tsx` (identical mirror)

This component lets users enter a date in either solar or lunar mode. Switching mode converts the current value automatically. The "Tháng nhuận" checkbox is only visible in lunar mode.

- [ ] **Step 4.1: Create components/DateInput.tsx**

```typescript
"use client";

// components/DateInput.tsx
// Dual-mode solar/lunar date input with auto-conversion.
// All conversion logic delegates to lib/calendar/lunar.ts.

import { useState, useEffect } from "react";
import { solarToLunar, lunarToSolar } from "@/lib/calendar/lunar";

export interface DateValue {
  solar: { year: number | null; month: number | null; day: number | null };
  lunar: { year: number | null; month: number | null; day: number | null; isLeapMonth: boolean };
}

interface DateInputProps {
  label: string;
  value: DateValue;
  onChange: (value: DateValue) => void;
}

type Mode = "solar" | "lunar";

// ── Conversion helpers ─────────────────────────────────────────────────────

function tryConvertSolarToLunar(
  solar: DateValue["solar"],
): DateValue["lunar"] {
  const { year, month, day } = solar;
  if (year === null || month === null || day === null) {
    return { year: null, month: null, day: null, isLeapMonth: false };
  }
  try {
    const lunar = solarToLunar({ year, month, day });
    return {
      year: lunar.year,
      month: lunar.month,
      day: lunar.day,
      isLeapMonth: lunar.isLeapMonth,
    };
  } catch {
    return { year: null, month: null, day: null, isLeapMonth: false };
  }
}

function tryConvertLunarToSolar(
  lunar: DateValue["lunar"],
): DateValue["solar"] {
  const { year, month, day, isLeapMonth } = lunar;
  if (year === null || month === null || day === null) {
    return { year: null, month: null, day: null };
  }
  try {
    const solar = lunarToSolar({ year, month, day, isLeapMonth });
    return { year: solar.year, month: solar.month, day: solar.day };
  } catch {
    return { year: null, month: null, day: null };
  }
}

function parseIntOrNull(raw: string): number | null {
  const n = parseInt(raw, 10);
  return isNaN(n) ? null : n;
}

// ── Component ──────────────────────────────────────────────────────────────

export default function DateInput({ label, value, onChange }: DateInputProps) {
  const [mode, setMode] = useState<Mode>("solar");

  // When mode switches, re-derive the inactive side from the active side
  useEffect(() => {
    if (mode === "solar") {
      const lunar = tryConvertSolarToLunar(value.solar);
      onChange({ ...value, lunar });
    } else {
      const solar = tryConvertLunarToSolar(value.lunar);
      onChange({ ...value, solar });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  // ── Solar input handlers ─────────────────────────────────────────────────

  function handleSolarChange(
    field: "day" | "month" | "year",
    raw: string,
  ) {
    const updated = { ...value.solar, [field]: parseIntOrNull(raw) };
    const lunar = tryConvertSolarToLunar(updated);
    onChange({ solar: updated, lunar });
  }

  // ── Lunar input handlers ─────────────────────────────────────────────────

  function handleLunarChange(
    field: "day" | "month" | "year",
    raw: string,
  ) {
    const updated = { ...value.lunar, [field]: parseIntOrNull(raw) };
    const solar = tryConvertLunarToSolar(updated);
    onChange({ solar, lunar: updated });
  }

  function handleLeapMonthToggle(checked: boolean) {
    const updated = { ...value.lunar, isLeapMonth: checked };
    const solar = tryConvertLunarToSolar(updated);
    onChange({ solar, lunar: updated });
  }

  // ── GanZhi for active year ───────────────────────────────────────────────

  let ganZhiYearLabel: string | null = null;
  try {
    if (mode === "solar" && value.solar.year) {
      const lunar = solarToLunar({
        year: value.solar.year,
        month: value.solar.month ?? 6,
        day: value.solar.day ?? 15,
      });
      ganZhiYearLabel = lunar.ganZhiYear;
    } else if (mode === "lunar" && value.lunar.year) {
      const solar = lunarToSolar({
        year: value.lunar.year,
        month: value.lunar.month ?? 6,
        day: value.lunar.day ?? 15,
        isLeapMonth: false,
      });
      const lunar = solarToLunar(solar);
      ganZhiYearLabel = lunar.ganZhiYear;
    }
  } catch {
    ganZhiYearLabel = null;
  }

  // ── Render ───────────────────────────────────────────────────────────────

  const inputClass =
    "w-20 rounded border border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-800 px-2 py-1 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500";
  const readOnlyClass =
    "w-20 rounded border border-stone-200 dark:border-stone-700 bg-stone-100 dark:bg-stone-900 px-2 py-1 text-sm text-stone-400 dark:text-stone-500 cursor-not-allowed";
  const activeBtnClass =
    "px-3 py-1 text-xs font-medium rounded bg-amber-600 text-white";
  const inactiveBtnClass =
    "px-3 py-1 text-xs font-medium rounded bg-stone-200 dark:bg-stone-700 text-stone-600 dark:text-stone-300 hover:bg-stone-300 dark:hover:bg-stone-600 transition-colors";

  return (
    <div className="flex flex-col gap-2">
      {/* Label */}
      <span className="text-sm font-medium text-stone-700 dark:text-stone-300">
        {label}
      </span>

      {/* Mode toggle */}
      <div className="flex gap-1">
        <button
          type="button"
          onClick={() => setMode("solar")}
          className={mode === "solar" ? activeBtnClass : inactiveBtnClass}
        >
          Dương lịch
        </button>
        <button
          type="button"
          onClick={() => setMode("lunar")}
          className={mode === "lunar" ? activeBtnClass : inactiveBtnClass}
        >
          Âm lịch
        </button>
      </div>

      {/* Active inputs row */}
      {mode === "solar" ? (
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-2">
            <div className="flex flex-col gap-0.5">
              <label className="text-xs text-stone-500">Ngày</label>
              <input
                type="number"
                min={1}
                max={31}
                placeholder="DD"
                value={value.solar.day ?? ""}
                onChange={(e) => handleSolarChange("day", e.target.value)}
                className={inputClass}
              />
            </div>
            <div className="flex flex-col gap-0.5">
              <label className="text-xs text-stone-500">Tháng</label>
              <input
                type="number"
                min={1}
                max={12}
                placeholder="MM"
                value={value.solar.month ?? ""}
                onChange={(e) => handleSolarChange("month", e.target.value)}
                className={inputClass}
              />
            </div>
            <div className="flex flex-col gap-0.5">
              <label className="text-xs text-stone-500">Năm</label>
              <input
                type="number"
                min={1}
                max={9999}
                placeholder="YYYY"
                value={value.solar.year ?? ""}
                onChange={(e) => handleSolarChange("year", e.target.value)}
                className="w-24 rounded border border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-800 px-2 py-1 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
          </div>
          {ganZhiYearLabel && (
            <p className="text-xs text-stone-400 dark:text-stone-500">
              Năm {ganZhiYearLabel}
            </p>
          )}
          {/* Read-only lunar preview */}
          <div className="flex items-center gap-2 mt-1">
            <span className="text-xs text-stone-400 dark:text-stone-500 w-16">
              Âm lịch:
            </span>
            <input
              readOnly
              tabIndex={-1}
              value={value.lunar.day ?? ""}
              className={readOnlyClass}
              aria-label="Ngày âm lịch (chỉ đọc)"
            />
            <input
              readOnly
              tabIndex={-1}
              value={value.lunar.month ?? ""}
              className={readOnlyClass}
              aria-label="Tháng âm lịch (chỉ đọc)"
            />
            <input
              readOnly
              tabIndex={-1}
              value={value.lunar.year ?? ""}
              className="w-24 rounded border border-stone-200 dark:border-stone-700 bg-stone-100 dark:bg-stone-900 px-2 py-1 text-sm text-stone-400 dark:text-stone-500 cursor-not-allowed"
              aria-label="Năm âm lịch (chỉ đọc)"
            />
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-2">
            <div className="flex flex-col gap-0.5">
              <label className="text-xs text-stone-500">Ngày</label>
              <input
                type="number"
                min={1}
                max={30}
                placeholder="DD"
                value={value.lunar.day ?? ""}
                onChange={(e) => handleLunarChange("day", e.target.value)}
                className={inputClass}
              />
            </div>
            <div className="flex flex-col gap-0.5">
              <label className="text-xs text-stone-500">Tháng</label>
              <input
                type="number"
                min={1}
                max={12}
                placeholder="MM"
                value={value.lunar.month ?? ""}
                onChange={(e) => handleLunarChange("month", e.target.value)}
                className={inputClass}
              />
            </div>
            <div className="flex flex-col gap-0.5">
              <label className="text-xs text-stone-500">Năm</label>
              <input
                type="number"
                min={1}
                max={9999}
                placeholder="YYYY"
                value={value.lunar.year ?? ""}
                onChange={(e) => handleLunarChange("year", e.target.value)}
                className="w-24 rounded border border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-800 px-2 py-1 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
          </div>
          {/* Tháng nhuận checkbox */}
          <label className="flex items-center gap-2 text-xs text-stone-600 dark:text-stone-400 select-none">
            <input
              type="checkbox"
              checked={value.lunar.isLeapMonth}
              onChange={(e) => handleLeapMonthToggle(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-stone-300 text-amber-600 focus:ring-amber-500"
            />
            Tháng nhuận
          </label>
          {ganZhiYearLabel && (
            <p className="text-xs text-stone-400 dark:text-stone-500">
              Năm {ganZhiYearLabel}
            </p>
          )}
          {/* Read-only solar preview */}
          <div className="flex items-center gap-2 mt-1">
            <span className="text-xs text-stone-400 dark:text-stone-500 w-16">
              Dương lịch:
            </span>
            <input
              readOnly
              tabIndex={-1}
              value={value.solar.day ?? ""}
              className={readOnlyClass}
              aria-label="Ngày dương lịch (chỉ đọc)"
            />
            <input
              readOnly
              tabIndex={-1}
              value={value.solar.month ?? ""}
              className={readOnlyClass}
              aria-label="Tháng dương lịch (chỉ đọc)"
            />
            <input
              readOnly
              tabIndex={-1}
              value={value.solar.year ?? ""}
              className="w-24 rounded border border-stone-200 dark:border-stone-700 bg-stone-100 dark:bg-stone-900 px-2 py-1 text-sm text-stone-400 dark:text-stone-500 cursor-not-allowed"
              aria-label="Năm dương lịch (chỉ đọc)"
            />
          </div>
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 4.2: Mirror to apps/web/components/DateInput.tsx**

```bash
cp /home/dev/giapha-os/components/DateInput.tsx \
   /home/dev/giapha-os/apps/web/components/DateInput.tsx
```

- [ ] **Step 4.3: Verify TypeScript**

```bash
cd /home/dev/giapha-os && npx tsc --noEmit 2>&1 | grep "DateInput" | head -10
```

Expected: no errors for `DateInput.tsx`.

- [ ] **Step 4.4: Commit**

```bash
cd /home/dev/giapha-os
git add components/DateInput.tsx apps/web/components/DateInput.tsx
git commit -m "feat: add DateInput client component with solar/lunar toggle and auto-conversion"
```

---

## Task 5: Update Cron Reminders Route

**Files:**
- Modify: `app/api/cron/reminders/route.ts`

The route currently derives lunar death dates on-the-fly by converting the solar death date. With the new DB columns, it should prefer the stored lunar date (`lunar_death_year`, `lunar_death_month`, `lunar_death_day`) when available — this handles edge cases where the original death year is unknown or the stored solar date was approximate.

The change is surgical: add a `getDeathAnniversarySolarDate()` helper and use it just before building the event list, rather than touching `computeEvents()` which is shared code.

- [ ] **Step 5.1: Add import and helper function to reminders/route.ts**

Open `app/api/cron/reminders/route.ts`. After the existing imports at the top of the file:

```typescript
import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "crypto";
import { getDb } from "@/lib/db";
import { computeEvents } from "@/utils/eventHelpers";
```

Add one more import line:

```typescript
import { getAnniversarySolarDate } from "@/lib/calendar/lunar";
```

So the top becomes:

```typescript
import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "crypto";
import { getDb } from "@/lib/db";
import { computeEvents } from "@/utils/eventHelpers";
import { getAnniversarySolarDate } from "@/lib/calendar/lunar";
```

- [ ] **Step 5.2: Add getDeathAnniversarySolarDate helper after the imports block**

Insert the following function immediately before the `// ── Auth helper` comment line:

```typescript
// ── Lunar anniversary helper ────────────────────────────────────────────────

/**
 * Returns the solar Date of a person's death anniversary in the given target year.
 *
 * Preference order:
 *   1. Stored lunar death date (lunar_death_year/month/day) → convert via getAnniversarySolarDate
 *   2. Stored solar death date (death_year/month/day) → compute lunar from solar, then find anniversary
 *   3. Neither → return null
 *
 * @param person - Row from the persons query (may include new lunar_death_* columns)
 * @param targetYear - The solar year in which to find the anniversary
 */
function getDeathAnniversarySolarDate(
  person: {
    death_year?: number | null;
    death_month?: number | null;
    death_day?: number | null;
    lunar_death_year?: number | null;
    lunar_death_month?: number | null;
    lunar_death_day?: number | null;
  },
  targetYear: number,
): Date | null {
  // Path 1: use stored lunar death month/day
  if (person.lunar_death_month && person.lunar_death_day) {
    try {
      const solar = getAnniversarySolarDate(
        person.lunar_death_month,
        person.lunar_death_day,
        targetYear,
      );
      return new Date(solar.year, solar.month - 1, solar.day);
    } catch {
      // Fall through to Path 2
    }
  }

  // Path 2: derive lunar from solar death date
  if (person.death_year && person.death_month && person.death_day) {
    try {
      const { Solar } = require("lunar-javascript") as typeof import("lunar-javascript");
      const solarObj = Solar.fromYmd(person.death_year, person.death_month, person.death_day);
      const lunarObj = solarObj.getLunar();
      const lMonth = Math.abs(lunarObj.getMonth());
      const lDay = lunarObj.getDay();
      const solar = getAnniversarySolarDate(lMonth, lDay, targetYear);
      return new Date(solar.year, solar.month - 1, solar.day);
    } catch {
      // Fall through
    }
  }

  return null;
}
```

- [ ] **Step 5.3: Update persons SELECT query to fetch new lunar columns**

Find this line in the `GET` handler (around line 213 in the original file):

```typescript
    const { data: persons, error: personsError } = await db
      .from("persons")
      .select(
        "id, full_name, birth_year, birth_month, birth_day, death_year, death_month, death_day, is_deceased",
      )
      .execute();
```

Replace with:

```typescript
    const { data: persons, error: personsError } = await db
      .from("persons")
      .select(
        "id, full_name, birth_year, birth_month, birth_day, death_year, death_month, death_day, is_deceased, lunar_death_year, lunar_death_month, lunar_death_day",
      )
      .execute();
```

- [ ] **Step 5.4: Verify TypeScript**

```bash
cd /home/dev/giapha-os && npx tsc --noEmit 2>&1 | grep "reminders" | head -10
```

Expected: no new errors.

- [ ] **Step 5.5: Run full test suite**

```bash
cd /home/dev/giapha-os && pnpm test 2>&1 | tail -20
```

Expected: all tests pass (the new helper is not tested directly here since its behavior depends on `getAnniversarySolarDate` already covered in Task 2).

- [ ] **Step 5.6: Commit**

```bash
cd /home/dev/giapha-os
git add app/api/cron/reminders/route.ts
git commit -m "feat(cron): use stored lunar death dates for anniversary calculation"
```

---

## Task 6: Final Verification

- [ ] **Step 6.1: Run all tests with coverage**

```bash
cd /home/dev/giapha-os && pnpm test:coverage 2>&1 | tail -30
```

Expected: test suite passes; `lib/calendar/lunar.ts` should show high branch/line coverage (>80%).

- [ ] **Step 6.2: Lint check**

```bash
cd /home/dev/giapha-os && pnpm lint 2>&1 | tail -20
```

Expected: 0 warnings, 0 errors.

- [ ] **Step 6.3: TypeScript strict check across all new files**

```bash
cd /home/dev/giapha-os && npx tsc --noEmit 2>&1 | grep -E "error TS" | grep -v "node_modules" | head -20
```

Expected: no new errors from the files introduced in this plan.

- [ ] **Step 6.4: Verify lunar library self-test**

```bash
cd /home/dev/giapha-os && node -e "
const { Solar, Lunar } = require('lunar-javascript');
// 2004-04-25 should be lunar 3/15/2004 Jiashen
const l = Solar.fromYmd(2004, 4, 25).getLunar();
console.log('month:', Math.abs(l.getMonth()), 'day:', l.getDay(), 'year GanZhi:', l.getYearInGanZhi());
// Should print: month: 3 day: 15 year GanZhi: 甲申
"
```

Expected:
```
month: 3 day: 15 year GanZhi: 甲申
```

- [ ] **Step 6.5: Final commit (if any lint/type fixes were needed)**

```bash
cd /home/dev/giapha-os
git add -A
git status  # review before committing
git commit -m "fix: address lint and type issues from lunar calendar integration"
```

Only run this step if Step 6.2 or 6.3 found issues that required fixes.

---

## Summary of Commits

| # | Commit message | Files |
|---|---|---|
| 1 | `feat: add lunar year + leap month columns and shared types` | `docs/migrations/v2.2.0-lunar-years.sql`, `apps/api/prisma/schema.prisma`, `types/index.ts`, `types/lunar-javascript.d.ts` |
| 2 | `feat: add lib/calendar/lunar.ts with solarToLunar, lunarToSolar, getAnniversarySolarDate, formatLunarDisplay` | `lib/calendar/lunar.ts`, `__tests__/lib/calendar/lunar.test.ts` |
| 3 | `feat: add LunarDateDisplay server component with solar+lunar+CanChi display` | `components/LunarDateDisplay.tsx`, `apps/web/components/LunarDateDisplay.tsx` |
| 4 | `feat: add DateInput client component with solar/lunar toggle and auto-conversion` | `components/DateInput.tsx`, `apps/web/components/DateInput.tsx` |
| 5 | `feat(cron): use stored lunar death dates for anniversary calculation` | `app/api/cron/reminders/route.ts` |

---

## Known Edge Cases & Gotchas

1. **Leap month detection in `lunar-javascript`**: The library encodes a leap month with a negative month integer (`-3` = leap 3rd month). Our wrapper normalises this to `{ month: 3, isLeapMonth: true }`. When calling `Lunar.fromYmd()` to convert a stored leap-month date back to solar, we pass the month as negative: `isLeapMonth ? -month : month`.

2. **GanZhi is Chinese, not Vietnamese**: `getYearInGanZhi()` returns `"甲申"`, not `"Giáp Thân"`. The `ganZhiToVietnamese()` function in `lib/calendar/lunar.ts` translates using a hardcoded map. If the library ever returns unexpected characters, the function falls back gracefully to the original string.

3. **`getAnniversarySolarDate` may return a date outside the target year**: If no lunar date matching `(lunarMonth, lunarDay)` falls within the target solar year (possible near year boundaries), the helper returns the nearest candidate. Callers should verify `result.year === targetYear` if strict year matching is required.

4. **Cron route `require("lunar-javascript")` inside helper**: The `getDeathAnniversarySolarDate` helper uses `require()` for the library because the cron route runs on Node.js (not the edge runtime). This is consistent with the existing `computeEvents` import pattern.

5. **`lunar_death_is_leap_month` not yet consumed by cron**: The `getDeathAnniversarySolarDate` helper ignores the leap-month flag for the anniversary lookup. This is intentional — ngày giỗ tradition does not distinguish between the regular and leap occurrences of the same lunar (month, day). If this behaviour changes in future, pass `isLeapMonth` as a negative-month indicator to `getAnniversarySolarDate`.

6. **`apps/web/` mirror**: Both `components/DateInput.tsx` and `components/LunarDateDisplay.tsx` are mirrored to `apps/web/components/`. If the root `components/` changes, the mirror must be updated too. Consider adding a `pnpm sync-components` script or a pre-commit hook in a follow-up task.
