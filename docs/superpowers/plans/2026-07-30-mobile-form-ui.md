# Mobile Form/UI Polish — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make `MemberForm`, members list, and dashboard responsive and thumb-friendly on phones (<768px).

**Architecture:** Three targeted UI changes: (1) bump button/icon touch targets to ≥44px, (2) add sticky bottom action bar for MemberForm save/cancel, (3) replace inline date picker with bottom-sheet modal. No schema/API changes. No new dependencies.

**Tech Stack:** Next.js 16, React 19, Tailwind CSS v4, existing UI primitives (`@phosphor-icons/react`, `framer-motion`).

## Global Constraints

- Touch targets ≥44px height per Apple HIG / WCAG 2.5.5 (Tailwind: `min-h-11`)
- Sticky bottom action bar visible only on mobile (<768px), hidden ≥md
- All existing desktop layout preserved
- i18n: 3 locales (vi/en/zh) — every new label needs a key in all three
- Conventional commits in English
- Component files: `'use client'` at top
- No new dependencies added

---

## Task 1: Bump touch targets across MemberForm

**Files:**
- Modify: `components/MemberForm.tsx`

**Context:** MemberForm has 1448 lines. Most buttons already use `min-h-*` but icon-only buttons (close, cancel, gender toggle) need bumping.

### Step 1.1: Find icon-only buttons under 44px

Run:
```bash
grep -n 'className="size-[0-9]\|className="h-[0-9] w-[0-9]\|size="16"\|size="18"\|size="20"' components/MemberForm.tsx | head -30
```

Expected: list of icon buttons <44px (e.g., `size="16"`, `size="18"`).

### Step 1.2: Replace icon sizes with 44px buttons

For each match from Step 1.1, wrap in `min-h-11 min-w-11 p-2.5 flex items-center justify-center`:

Pattern (replace `size={X}` with the wrapper):
```tsx
<button
  type="button"
  onClick={...}
  className="min-h-11 min-w-11 p-2.5 flex items-center justify-center ..."
  aria-label={...}
>
  <Icon className="size-5" weight="duotone" />
</button>
```

Audit list (verify after edit):
- Close (X) buttons in avatar preview, password reveal toggle
- Calendar icon next to date input
- Any `<svg>` icon button without `min-h-11`

### Step 1.3: Verify in dev server

Run: `pnpm dev` (in another terminal), then in browser DevTools set viewport to 375×667 (iPhone SE) and navigate to a member edit page.

Expected: all buttons tappable without zoom-in; visual no regressions ≥md.

### Step 1.4: Commit

```bash
git add components/MemberForm.tsx
git commit -m "fix(member-form): bump touch targets to ≥44px for mobile"
```

---

## Task 2: Sticky bottom action bar

**Files:**
- Modify: `components/MemberForm.tsx`

**Context:** MemberForm currently has Save/Cancel buttons inline near the bottom of the form (search for `<button.*type="submit"` and the Cancel button). On mobile, scrolling through 1448 lines means these are hard to reach.

### Step 2.1: Locate the submit button block

Find the existing submit/cancel button pair:

```bash
grep -n 'type="submit"\|type="button" onClick={\(onCancel\|onCancel\|() => router.back\|() => { setShowForm' components/MemberForm.tsx
```

Expected: ~2 matches — the submit + cancel buttons at end of form.

### Step 2.2: Wrap in `useMediaQuery` for mobile-only sticky bar

Add at top of file (after existing imports):

```tsx
import { useMediaQuery } from "@/hooks/useMediaQuery";
```

In the component body (after existing state hooks), add:

```tsx
const isMobile = useMediaQuery("(max-width: 767px)");
```

### Step 2.3: Create `hooks/useMediaQuery.ts`

Create new file `hooks/useMediaQuery.ts`:

```ts
"use client";

import { useEffect, useState } from "react";

export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return window.matchMedia(query).matches;
  });

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mql = window.matchMedia(query);
    const onChange = (e: MediaQueryListEvent) => setMatches(e.matches);
    mql.addEventListener("change", onChange);
    setMatches(mql.matches);
    return () => mql.removeEventListener("change", onChange);
  }, [query]);

  return matches;
}
```

### Step 2.4: Extract submit/cancel buttons into a sticky bar (mobile only)

Locate the existing submit/cancel block in `MemberForm.tsx`. Wrap with conditional:

```tsx
{isMobile ? (
  <div className="fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-stone-900/95 backdrop-blur border-t border-stone-200 dark:border-stone-700 px-4 py-3 pb-[env(safe-area-inset-bottom)] flex gap-2 shadow-lg">
    <button
      type="button"
      onClick={onCancel ?? (() => router.back())}
      disabled={loading}
      className="flex-1 min-h-11 px-4 py-2.5 bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-200 rounded-xl font-medium hover:bg-stone-200 disabled:opacity-50 transition-colors"
    >
      {memberT("cancel") /* existing cancel label */}
    </button>
    <button
      type="submit"
      form="member-form"  /* see Step 2.5 */
      disabled={loading}
      className="flex-1 min-h-11 px-4 py-2.5 bg-amber-600 text-white rounded-xl font-semibold hover:bg-amber-700 disabled:opacity-50 transition-colors"
    >
      {loading ? memberT("saving") : memberT("save")}
    </button>
  </div>
) : (
  /* existing inline submit/cancel block unchanged */
)}
```

### Step 2.5: Add `id="member-form"` to the form element

Find the `<form ... onSubmit={...}>` tag in MemberForm and add `id="member-form"`:

```tsx
<form id="member-form" onSubmit={handleSubmit} className="...">
```

### Step 2.6: Add bottom padding to form body on mobile

Find the outermost `<motion.div>` (or wrapper element) of the form. Add `pb-24 md:pb-0` so content isn't hidden behind the fixed bar:

```tsx
<motion.form id="member-form" ... className="space-y-4 pb-24 md:pb-0">
```

### Step 2.7: Verify

Run dev server on iPhone SE viewport (375×667):
1. Scroll to top — sticky bar visible at bottom
2. Scroll to middle — form content not hidden behind bar
3. Tap Save — form submits
4. Resize ≥md — sticky bar disappears, original inline buttons visible

### Step 2.8: Commit

```bash
git add components/MemberForm.tsx hooks/useMediaQuery.ts
git commit -m "feat(member-form): sticky bottom action bar on mobile"
```

---

## Task 3: Bottom-sheet date picker

**Files:**
- Modify: `components/MemberForm.tsx`

**Context:** Date fields currently use `<input type="date">`. On mobile this triggers the native picker (which is fine on iOS but cluttered on Android). Replace with a button that opens a bottom-sheet modal containing the date input.

### Step 3.1: Locate date inputs

```bash
grep -n 'type="date"\|birth_year\|death_year\|marriageDate\|dobField' components/MemberForm.tsx | head -10
```

Expected: at least 1 date input.

### Step 3.2: Create `MobileDateSheet` component

Create new file `components/MobileDateSheet.tsx`:

```tsx
"use client";

import { useTranslations } from "next-intl";
import { X } from "@phosphor-icons/react";

interface MobileDateSheetProps {
  open: boolean;
  value: string; // ISO date string yyyy-MM-dd
  onChange: (value: string) => void;
  onClose: () => void;
  label: string;
}

export default function MobileDateSheet({ open, value, onChange, onClose, label }: MobileDateSheetProps) {
  const t = useTranslations("common");
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true">
      <button
        type="button"
        className="absolute inset-0 bg-black/50"
        aria-label={t("close")}
        onClick={onClose}
      />
      <div className="absolute inset-x-0 bottom-0 bg-white dark:bg-stone-900 rounded-t-2xl p-4 pb-[env(safe-area-inset-bottom)] shadow-2xl animate-in slide-in-from-bottom-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-semibold text-stone-800 dark:text-stone-100">{label}</h3>
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 min-w-11 p-2.5 flex items-center justify-center text-stone-500 hover:text-stone-700"
            aria-label={t("close")}
          >
            <X className="size-5" />
          </button>
        </div>
        <input
          type="date"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="block w-full text-base rounded-xl border border-stone-300 dark:border-stone-700 p-3 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100"
        />
        <button
          type="button"
          onClick={onClose}
          className="mt-3 w-full min-h-11 px-4 py-2.5 bg-amber-600 text-white rounded-xl font-semibold hover:bg-amber-700"
        >
          {t("done")}
        </button>
      </div>
    </div>
  );
}
```

### Step 3.3: Replace inline `<input type="date">` with trigger button + sheet

In MemberForm, replace each existing `<input type="date">` block with:

```tsx
{isMobile ? (
  <>
    <button
      type="button"
      onClick={() => setBirthDateSheetOpen(true)}
      className="min-h-11 w-full text-left px-3 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 text-base"
    >
      {birthDate ? formatDisplayDate(birthDate) : t("memberForm.birthDatePlaceholder")}
    </button>
    <MobileDateSheet
      open={birthDateSheetOpen}
      value={birthDate}
      onChange={setBirthDate}
      onClose={() => setBirthDateSheetOpen(false)}
      label={memberT("birthDate")}
    />
  </>
) : (
  <input type="date" ... />  /* existing desktop input */
)}
```

Add `useState` at top of MemberForm:
```tsx
const [birthDateSheetOpen, setBirthDateSheetOpen] = useState(false);
```

(Repeat pattern for death date if applicable.)

### Step 3.4: Verify

iPhone SE viewport:
1. Tap date field — sheet slides up from bottom
2. Pick date — value updated, sheet stays open
3. Tap Done — sheet closes, button shows formatted date
4. ≥md viewport — original `<input type="date">` visible

### Step 3.5: Commit

```bash
git add components/MemberForm.tsx components/MobileDateSheet.tsx
git commit -m "feat(member-form): bottom-sheet date picker on mobile"
```

---

## Task 4: i18n labels for new components

**Files:**
- Modify: `messages/vi.json`, `messages/en.json`, `messages/zh.json`

### Step 4.1: Add new keys

Add to the `common` namespace in all three files:

| Key | vi | en | zh |
|---|---|---|---|
| `close` | "Đóng" | "Close" | "关闭" |
| `done` | "Xong" | "Done" | "完成" |

Locate the `common` namespace in each file (search for `"common": {`).

In `vi.json`:
```json
"common": {
  ...existing keys...,
  "close": "Đóng",
  "done": "Xong"
}
```

(Verify alphabetical order — add at appropriate position.)

### Step 4.2: Verify keys resolve

Run:
```bash
pnpm lint 2>&1 | tail -5
```

Expected: no new errors. (TypeScript only checks shape; key resolution is runtime.)

Run dev server and trigger the new strings — they should display correctly in all 3 locales.

### Step 4.3: Commit

```bash
git add messages/vi.json messages/en.json messages/zh.json
git commit -m "i18n: add close/done keys for mobile sheet"
```

---

## Task 5: Visual regression check

**Files:** none (manual)

### Step 5.1: Playwright responsive screenshots

Check existing e2e tests for member form:
```bash
find e2e -name "*member*" -type f
```

If tests exist, run:
```bash
pnpm test:e2e --grep "member" 2>&1 | tail -20
```

### Step 5.2: Manual mobile screenshot

Use Chrome DevTools → toggle device toolbar → iPhone SE (375×667) → navigate to `/dashboard/members/new` (or equivalent) → take screenshot → save to `docs/screenshots/mobile-form-2026-07-30.png`.

### Step 5.3: Lighthouse mobile audit

```bash
pnpm dev &
sleep 5
# Run lighthouse mobile
npx lighthouse http://localhost:3000/dashboard/members/new \
  --preset=desktop --view --output=html --output-path=/tmp/lh-mobile.html
```

Expected: no regression in performance/accessibility score.

### Step 5.4: Final commit (if any docs added)

```bash
git add docs/screenshots/
git commit -m "docs: add mobile form screenshot for QA reference"
```

---

## Self-Review

✓ Each task has a single deliverable
✓ No new dependencies
✓ No schema/API changes
✓ i18n keys cover new components
✓ Touch targets audited
✓ Sticky bar uses `form="member-form"` attribute (cross-element submit)
✓ Bottom-sheet only on mobile (`md:hidden`)
✓ `useMediaQuery` SSR-safe (returns false on server)
