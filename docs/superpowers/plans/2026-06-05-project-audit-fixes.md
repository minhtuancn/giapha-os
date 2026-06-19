# Project Audit Fixes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restore a clean verification baseline, then audit auth, storage, API, i18n, and UI modules for evidence-backed fixes.

**Architecture:** Keep fixes small and ordered by verification signal. First make CI commands trustworthy, then fix lint/build warnings in source, then audit modules with findings recorded before code changes.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript, ESLint 9 flat config, Jest, Playwright, Prisma, pnpm workspaces.

---

## File Structure

- Modify: `eslint.config.mjs` to ignore agent worktrees and generated/cache outputs.
- Modify: `lib/storage/index.ts` to remove forbidden `require()` imports and keep provider caching.
- Modify: `__tests__/lib/storage/types.test.ts` to cover local and MinIO provider selection.
- Modify: lint-warning source files only where imports/args are clearly unused:
  - `app/admin/bots/[id]/page.tsx`
  - `app/admin/subscriptions/[id]/page.tsx`
  - `app/dashboard/graves/[id]/page.tsx`
  - `app/dashboard/invitations/[id]/page.tsx`
  - `components/LandingPage.tsx`
  - `components/MarketingHomepage.tsx`
  - `components/MemberDetailContent.tsx`
  - `lib/storage/client.ts`
- Modify: `next.config.ts` only if the existing diff still contains the `DefinePlugin` `NEXT_RUNTIME` override.
- Create: `docs/superpowers/plans/2026-06-05-project-audit-findings.md` as the module audit log.

---

### Task 1: Fix ESLint Scope

**Files:**
- Modify: `eslint.config.mjs`

- [ ] **Step 1: Confirm current lint failure scans agent worktrees**

Run:

```bash
pnpm lint
```

Expected: FAIL with paths under `.claude/worktrees/` and project source warnings/errors.

- [ ] **Step 2: Add ignore entries**

Edit `eslint.config.mjs` global ignores so the list includes:

```js
    ".claude/**",
    ".agents/**",
    "node_modules/**",
    "test-results/**",
    "apps/api/dist/**",
    "packages/*/dist/**",
```

Keep existing ignores such as `.next/**`, `coverage/**`, and `e2e/**`.

- [ ] **Step 3: Verify worktree paths are gone**

Run:

```bash
pnpm exec eslint app components lib utils hooks middleware.ts next.config.ts --ext .ts,.tsx,.js,.jsx --max-warnings=0
```

Expected: no `.claude/worktrees/` paths. Remaining failures should be only source warnings/errors in the active repo.

---

### Task 2: Fix Storage Provider Factory

**Files:**
- Modify: `lib/storage/index.ts`
- Modify: `__tests__/lib/storage/types.test.ts`

- [ ] **Step 1: Add regression coverage for MinIO selection**

Add this test to `__tests__/lib/storage/types.test.ts` inside `describe("getStorage factory", ...)`:

```ts
  test("returns MinioStorageProvider when configured", () => {
    process.env.STORAGE_PROVIDER = "minio";
    const storage = getStorage();
    expect(storage.constructor.name).toBe("MinioStorageProvider");
  });
```

- [ ] **Step 2: Run the storage factory tests**

Run:

```bash
pnpm exec jest __tests__/lib/storage/types.test.ts --runInBand
```

Expected: PASS before implementation if behavior already works. The root failure remains lint on `require()`.

- [ ] **Step 3: Replace dynamic requires with static imports**

Change `lib/storage/index.ts` to:

```ts
import { LocalStorageProvider } from "./local-storage";
import { MinioStorageProvider } from "./minio";
import type { StorageProvider } from "./types";

let cached: StorageProvider | null = null;

export function getStorage(): StorageProvider {
  if (cached) return cached;

  const provider = process.env.STORAGE_PROVIDER || "local";

  switch (provider) {
    case "minio":
      cached = new MinioStorageProvider();
      return cached;
    case "local":
    default:
      cached = new LocalStorageProvider();
      return cached;
  }
}

export function resetStorage(): void {
  cached = null;
}
```

- [ ] **Step 4: Verify storage tests and lint for storage files**

Run:

```bash
pnpm exec jest __tests__/lib/storage/types.test.ts __tests__/lib/storage/local-storage.test.ts --runInBand
pnpm exec eslint lib/storage __tests__/lib/storage --ext .ts,.tsx,.js,.jsx --max-warnings=0
```

Expected: both commands PASS.

---

### Task 3: Remove Source Lint Warnings

**Files:**
- Modify warning files listed in File Structure.

- [ ] **Step 1: Run scoped lint to capture current warnings**

Run:

```bash
pnpm exec eslint app components lib utils hooks middleware.ts next.config.ts --ext .ts,.tsx,.js,.jsx --max-warnings=0
```

Expected: FAIL with unused import/argument warnings.

- [ ] **Step 2: Remove dead icon imports**

Apply these removals:

```ts
// app/admin/bots/[id]/page.tsx
// remove Info from lucide-react import

// app/admin/subscriptions/[id]/page.tsx
// remove Calendar and ShieldCheck from lucide-react import

// app/dashboard/graves/[id]/page.tsx
// remove Camera from lucide-react import

// components/MemberDetailContent.tsx
// remove Heart, Calendar, DetailSection, DetailField if still unused
```

- [ ] **Step 3: Remove unused formatter/settings imports**

In `app/dashboard/invitations/[id]/page.tsx`, remove these imports:

```ts
import { getSystemSettings } from "@/lib/settings";
import { formatDateSync } from "@/utils/format";
```

- [ ] **Step 4: Clean landing page imports/props**

In `components/LandingPage.tsx` and `components/MarketingHomepage.tsx`, remove unused lucide icons such as `Network`, `Shield`, `CreditCard`, `BookOpen`, and `Smartphone`. If prop `t` is still unused, rename it to `_t` in the function signature:

```ts
export default function MarketingHomepage({ t: _t, tp }: MarketingHomepageProps) {
```

Use the same pattern for `LandingPage`.

- [ ] **Step 5: Clean client storage interface args**

In `lib/storage/client.ts`, remove unused `getDb`. Prefix interface-required unused args:

```ts
  async upload(
    _bucket: string,
    _path: string,
    _file: File | Buffer
  ): Promise<{ url?: string; error?: string }> {
```

and:

```ts
  async delete(
    _bucket: string,
    _paths: string[]
  ): Promise<{ error?: string }> {
```

- [ ] **Step 6: Verify scoped lint**

Run:

```bash
pnpm exec eslint app components lib utils hooks middleware.ts next.config.ts --ext .ts,.tsx,.js,.jsx --max-warnings=0
```

Expected: PASS.

---

### Task 4: Remove Build Warning From Next Config

**Files:**
- Modify: `next.config.ts`

- [ ] **Step 1: Confirm warning source**

Run:

```bash
pnpm build
```

Expected before change: build PASS with warning `Conflicting values for 'process.env.NEXT_RUNTIME'`.

- [ ] **Step 2: Remove the conflicting DefinePlugin override**

In `next.config.ts`, remove:

```ts
import webpack from "webpack";
```

and remove:

```ts
      config.plugins.push(
        new webpack.DefinePlugin({ "process.env.NEXT_RUNTIME": '"nodejs"' })
      );
```

Keep client fallbacks for `ioredis`, `node:diagnostics_channel`, `node:net`, `node:tls`, and `node:fs`.

- [ ] **Step 3: Verify build**

Run:

```bash
pnpm build
```

Expected: PASS without the `NEXT_RUNTIME` conflict warning. The `middleware` deprecation warning may remain and should be logged as a hardening item unless the app requires migration now.

---

### Task 5: Full Baseline Verification

**Files:**
- No edits unless verification exposes a root cause.

- [ ] **Step 1: Run full lint**

Run:

```bash
pnpm lint
```

Expected: PASS.

- [ ] **Step 2: Run TypeScript**

Run:

```bash
pnpm exec tsc --noEmit --pretty false
```

Expected: PASS.

- [ ] **Step 3: Run Jest**

Run:

```bash
pnpm exec jest --runInBand
```

Expected: PASS, matching or exceeding 39 suites and 550 tests.

- [ ] **Step 4: Run production build**

Run:

```bash
pnpm build
```

Expected: PASS.

---

### Task 6: Module Audit Log

**Files:**
- Create: `docs/superpowers/plans/2026-06-05-project-audit-findings.md`

- [ ] **Step 1: Create findings log**

Create the file with this structure:

```md
# Project Audit Findings

## Baseline

- Lint:
- TypeScript:
- Jest:
- Build:

## Findings

### Auth And Route Protection

### Storage And Upload

### API Routes

### i18n And UI Routes

### Hardening
```

- [ ] **Step 2: Audit auth and route protection**

Inspect:

```bash
sed -n '1,240p' middleware.ts
find app/api/v1/auth -maxdepth 2 -type f | sort
rg -n "X-User-|role|redirect\\(|verifyLocalToken|getProfile" middleware.ts app/api lib/auth utils/auth __tests__/middleware __tests__/lib/auth
```

Record each finding with file path, root cause, risk, proposed fix, and verification command. If no actionable finding exists, write `No actionable defect found after review; covered by existing middleware/auth tests.`

- [ ] **Step 3: Audit storage and upload**

Inspect:

```bash
rg -n "getStorage\\(|getClientStorage\\(|upload\\(|delete\\(" app components lib __tests__/lib/storage
```

Record findings using the same format.

- [ ] **Step 4: Audit API routes**

Inspect:

```bash
find app/api/v1 -type f | sort
rg -n "NextResponse\\.json|status: 4|status: 5|searchParams|limit|cursor|zod|validate" app/api/v1 lib/api __tests__/api
```

Record findings using the same format.

- [ ] **Step 5: Audit i18n and UI routes**

Inspect:

```bash
rg -n "useTranslations|getTranslations|messages|NEXT_PUBLIC_APP_URL|href=|notFound\\(|redirect\\(" app components messages
```

Record findings using the same format.

---

### Task 7: Implement Evidence-Backed Follow-Up Fixes

**Files:**
- Modify only files named in confirmed findings.
- Add or modify tests next to the relevant existing test group.

- [ ] **Step 1: Pick one confirmed finding**

Choose the highest-risk finding from `docs/superpowers/plans/2026-06-05-project-audit-findings.md`.

- [ ] **Step 2: Write or update a failing test**

Use the nearest test file. Examples:

```bash
pnpm exec jest __tests__/middleware/proxy.test.ts --runInBand
pnpm exec jest __tests__/api/v1/persons.test.ts --runInBand
pnpm exec jest __tests__/lib/storage/types.test.ts --runInBand
```

Expected: FAIL for the confirmed behavior.

- [ ] **Step 3: Implement the minimal fix**

Change only the root-cause file named in the finding. Do not bundle unrelated refactors.

- [ ] **Step 4: Verify the fix**

Run the failing test from Step 2, then:

```bash
pnpm lint
pnpm exec tsc --noEmit --pretty false
pnpm exec jest --runInBand
pnpm build
```

Expected: all PASS.

- [ ] **Step 5: Repeat for remaining findings**

Repeat Steps 1-4 for each confirmed finding until the findings log has no unresolved high or medium risk items.

---

## Plan Self-Review

- Spec coverage: Phase 1 baseline, Phase 2 module audit, and Phase 3 hardening are represented by Tasks 1-7.
- Placeholder scan: no incomplete markers or unspecified implementation steps remain.
- Type consistency: storage factory returns `StorageProvider`; `resetStorage()` remains available for existing tests.
- Dirty tree handling: plan edits only named files and requires verification after each task.
