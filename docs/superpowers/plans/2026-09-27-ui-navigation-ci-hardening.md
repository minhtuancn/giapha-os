# UI Navigation, Lineage Permissions and CI Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Verify, harden, and complete PR #2 so multi-family member creation and lineage updates respect membership and active-family permissions, guest navigation displays clean localized UI across breakpoints without link duplication, and Woodpecker CI uses pnpm 10.31.0 with a frozen lockfile matching workspace scripts.

**Architecture:** Derive family selection exclusively from verified user memberships on the server. Enforce lineage management authorization via active-family permission checks both in the `/api/v1/me` contract and the server/UI boundary. Keep guest navigation responsive with semantic markup and distinct desktop/mobile navigation elements. Maintain CI execution with consistent package manager versions.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript, Tailwind CSS 4, next-intl, pnpm 10.31.0, Woodpecker CI, Jest.

**Spec:** `docs/superpowers/specs/2026-09-27-family-scope-pr-audit-design.md`

## Global Constraints

- Preserve existing uncommitted edits in `apps/api/node_modules/fastify`, `apps/api/package.json`, `package.json`, and `pnpm-lock.yaml`.
- PR #2 is `https://github.com/minhtuancn/giapha-os/pull/2`; update it rather than creating duplicate branch work.
- Do not merge, deploy, push to `main`, or modify production data.
- Never repeat or use the credential exposed in `origin`; rotate/revoke it before authenticated remote operations.
- Keep PR in draft if critical findings remain or CI did not execute test/build steps.
- Do not claim a command passed unless its exit status and output were observed.
- Add regression tests before changing behavior; reuse helpers from `__tests__/utils.ts`.

## Review Focus

- User with multiple families visits add-member without `family` param → requires explicit family selection; parent list empty until chosen.
- User visits add-member with `family` slug or ID they do not belong to → fallback to safe state or rejection; no foreign family data leaked.
- Member viewer computes lineage preview → calculation works, but apply CTA is hidden and read-only banner displays localized explanation.
- Guest on tablet breakpoint (768px–1023px) → desktop nav and mobile drawer do not duplicate; accessible name present on icon links.
- All three locale files (`vi`, `en`, `zh`) → identical key structure across newly added translation keys; no missing keys.

---

### Task 1: Membership-Derived Family & Parent Scoping in Add-Member Page

**Files:**
- Read: `app/dashboard/members/new/page.tsx`
- Reuse: `utils/familyAuth.ts` (`getUserFamilies`, `resolveFamilyForUser`, `canManageFamilyLineage`)
- Test: `__tests__/app/dashboard/members/new/page.test.tsx` (or focused server component test)

**Interfaces:**
- Consumes: `getUserFamilies(userId)` → `Promise<FamilyMemberRecord[]>`; `resolveFamilyForUser(families, requestedFamily)` → `Family | null`.
- Produces: `app/dashboard/members/new/page.tsx` rendering `MemberForm` with verified `familyId` and parent restricted to that family.

- [ ] **Step 1: Inspect PR #2 diff for add-member page against `main`**

Run: `git diff origin/main...origin/pr/2 -- app/dashboard/members/new/page.tsx utils/familyAuth.ts`
Expected: inspect family resolution logic and verify parent check against chosen family.

- [ ] **Step 2: Add regression tests for family resolution and foreign parent rejection**

Create or extend test in `__tests__/app/dashboard/members/new/page.test.tsx` verifying:
1. When user has 2 families and no query param is passed, no arbitrary family is auto-selected without user action.
2. When query param specifies a family ID/slug the user does not belong to, it rejects or falls back safely.
3. When `parentId` belongs to a different family, it is not passed to `MemberForm` as a valid parent.

- [ ] **Step 3: Run focused test to confirm failures or behavior baseline**

Run: `pnpm test -- --runInBand __tests__/app/dashboard/members/new/page.test.tsx`
Expected: fails if component permits cross-family parent or unverified family slug.

- [ ] **Step 4: Implement minimal server-side validation in `new/page.tsx`**

Ensure `new/page.tsx`:
1. Fetches user memberships using `getUserFamilies(profile.id)`.
2. Resolves family via `resolveFamilyForUser(userFamilies, familySlug)`.
3. If no valid family is resolved and user has multiple families, renders selection prompt or passes empty context.
4. When `parentId` is provided, verifies that `parentId` exists in `persons` where `family_id == resolvedFamilyId`.
5. Passes only verified `parentId` and `familyId` to `MemberForm`.

- [ ] **Step 5: Run focused tests and verify clean diff**

Run: `pnpm test -- --runInBand __tests__/app/dashboard/members/new/page.test.tsx`
Expected: PASS.

---

### Task 2: Active-Family Lineage Permission in API & UI

**Files:**
- Read: `app/api/v1/me/route.ts`
- Read: `components/LineageManager.tsx`
- Read: `app/dashboard/lineage/page.tsx`
- Test: `__tests__/api/v1/me-permissions.test.ts`
- Test: `__tests__/components/LineageManager.test.tsx`

**Interfaces:**
- Consumes: `GET /api/v1/me` returns `permissions.canManageLineage: boolean` for active family.
- Produces: `LineageManager` accepting `canEdit: boolean`, showing read-only explanation when `canEdit === false`.

- [ ] **Step 1: Inspect PR #2 diff for `/api/v1/me` and `LineageManager`**

Run: `git diff origin/main...origin/pr/2 -- app/api/v1/me/route.ts components/LineageManager.tsx app/dashboard/lineage/page.tsx`
Expected: identify how `canManageLineage` is calculated from active family role.

- [ ] **Step 2: Add tests for lineage permission contract**

In `__tests__/api/v1/me-permissions.test.ts`:
1. Verify `canManageLineage` is `true` for active-family `owner`, `admin`, `editor`.
2. Verify `canManageLineage` is `false` for active-family `member`.
In `__tests__/components/LineageManager.test.tsx`:
3. Verify `canEdit={false}` hides Apply button and displays read-only translation notice.
4. Verify `canEdit={true}` displays Apply button when updates are computed.

- [ ] **Step 3: Run focused test to confirm baseline**

Run: `pnpm test -- --runInBand __tests__/api/v1/me-permissions.test.ts __tests__/components/LineageManager.test.tsx`
Expected: fails if permission flag is missing or component doesn't respect `canEdit`.

- [ ] **Step 4: Implement minimal permission wiring**

1. In `app/api/v1/me/route.ts`: compute `canManageLineage` based on active family role (or system admin).
2. In `app/dashboard/lineage/page.tsx`: pass `canEdit` to `LineageManager`.
3. In `components/LineageManager.tsx`: check `canEdit` before rendering apply button, render explanatory badge/banner when false.

- [ ] **Step 5: Run tests and inspect diff**

Run: `pnpm test -- --runInBand __tests__/api/v1/me-permissions.test.ts __tests__/components/LineageManager.test.tsx`
Expected: PASS.

---

### Task 3: Guest Navigation Responsive Breakpoints & Accessible Labels

**Files:**
- Read: `components/TopNav.tsx`
- Test: `__tests__/components/TopNav.test.tsx`

**Interfaces:**
- Consumes: `useTranslations("auth")`, `useTranslations("dashboardWorkflow")`.
- Produces: responsive header with non-duplicated nav links between `md` and `lg` breakpoints and accessible `aria-label`s.

- [ ] **Step 1: Inspect PR #2 diff for `TopNav.tsx`**

Run: `git diff origin/main...origin/pr/2 -- components/TopNav.tsx`
Expected: review mobile drawer trigger and desktop guest nav visibility classes.

- [ ] **Step 2: Add failing tests for TopNav guest navigation and accessibility**

In `__tests__/components/TopNav.test.tsx`:
1. Test desktop guest menu has `hidden md:flex` and mobile drawer has `md:hidden` to prevent duplicate menu items on tablet.
2. Test `SuperAdminButton` and icon links have accessible `aria-label` or `title`.
3. Test guest navigation labels use localized strings from translations.

- [ ] **Step 3: Run focused test**

Run: `pnpm test -- --runInBand __tests__/components/TopNav.test.tsx`
Expected: fails on duplicate menu visibility or missing aria labels.

- [ ] **Step 4: Fix responsive classes and aria-labels in `TopNav.tsx`**

Ensure `DashboardOverflowMenu` wrapper has `md:hidden` when user is null, and all icon buttons have accessible labels.

- [ ] **Step 5: Re-run tests**

Run: `pnpm test -- --runInBand __tests__/components/TopNav.test.tsx`
Expected: PASS.

---

### Task 4: Translations Integrity & Woodpecker CI Alignment

**Files:**
- Modify/Verify: `messages/vi.json`, `messages/en.json`, `messages/zh.json`
- Modify/Verify: `.woodpecker.yml`
- Test: `__tests__/utils/translations.test.ts` (or script checking missing keys)

**Interfaces:**
- Consumes: JSON translation files across `vi`, `en`, `zh`.
- Produces: identical schema across locales, valid JSON, and `.woodpecker.yml` executing `pnpm 10.31.0` with `--frozen-lockfile`.

- [ ] **Step 1: Check translation files diff and key parity**

Run: `git diff origin/main...origin/pr/2 -- messages/ .woodpecker.yml`
Expected: identify new keys in `dashboardWorkflow`, `lineage`, `members`, and `.woodpecker.yml` pipeline steps.

- [ ] **Step 2: Verify translation keys completeness across all three locales**

Create or run assertion checking that every key added in `messages/vi.json` exists in `messages/en.json` and `messages/zh.json`. Ensure valid JSON formatting and alphabetized keys.

- [ ] **Step 3: Align `.woodpecker.yml` with package scripts**

Confirm `.woodpecker.yml`:
1. Installs `pnpm@10.31.0`.
2. Runs `pnpm install --frozen-lockfile`.
3. Executes `pnpm build`, `pnpm test`, `pnpm lint` matching package.json scripts.

- [ ] **Step 4: Verify translation test passes**

Run: `pnpm test -- --runInBand __tests__/utils/translations.test.ts` (or key validation check).
Expected: PASS with 0 missing keys.

---

### Task 5: Full Suite Verification & PR #2 Update

**Files:**
- Update PR #2 body with exact test results.

- [ ] **Step 1: Run comprehensive local verification**

Commands:
1. `pnpm test -- --runInBand __tests__/components/TopNav.test.tsx __tests__/components/LineageManager.test.tsx`
2. `pnpm lint`
3. `pnpm exec tsc --noEmit`
4. `pnpm test -- --runInBand`
5. `pnpm build`

- [ ] **Step 2: Review diff against main**

Run: `git diff --check && git status --short`
Expected: no unexpected file changes; pre-existing dirty files untouched.

- [ ] **Step 3: Update PR #2 body safely**

After credential rotation, update PR #2 with observed test evidence and keep in draft.

## Rollback

Revert only commits on PR #2 branch if regressions are detected. Pre-existing package manager files remain untouched.
