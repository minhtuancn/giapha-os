# Batch Person Update Family Security Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Verify and harden PR #3 so lineage batch updates require authorized family context, remain within that family, and mutate only lineage fields.

**Architecture:** Keep authorization at the API boundary using `requireFamilyContext()` and the existing `getDb(familyId)` tenant-aware adapter. Preserve per-person updates and existing response contract unless a confirmed defect requires a minimal compatible change. Regression tests must prove both authorization rejection and tenant-scoped allowlisted writes.

**Tech Stack:** Next.js App Router, TypeScript, Prisma adapter, Jest, pnpm 10.31.0.

**Spec:** `docs/superpowers/specs/2026-09-27-family-scope-pr-audit-design.md`

## Global Constraints

- Preserve existing uncommitted edits in `apps/api/node_modules/fastify`, `apps/api/package.json`, `package.json`, and `pnpm-lock.yaml`.
- PR #3 is `https://github.com/minhtuancn/giapha-os/pull/3`; update it rather than creating duplicate branch work.
- Do not merge, deploy, push to `main`, or modify production data.
- Never repeat or use the credential exposed in `origin`; rotate/revoke it before authenticated remote operations.
- Keep PR in draft if critical findings remain or CI did not execute test/build steps.
- Do not claim a command passed unless its exit status and output were observed.
- Add regression tests before changing behavior; use existing helpers from `__tests__/utils.ts`.

## Review Focus

- Missing or invalid family context → request is rejected before database access; test in Task 1.
- `member` caller or profile-only role without authorized active-family role → no writes occur; test in Task 1.
- Editor sends another family's person ID → adapter scopes write to `family_id` from authorized context; test adapter predicate in Task 2.
- Extra fields such as `full_name` or `family_id` → payload only writes `generation` and `birth_order`; test in Task 1.
- Invalid payload shapes or values → response is 400 and no write occurs; test malformed batch in Task 1.

---

### Task 1: Pin Batch Route Authorization and Input Contract

**Files:**
- Read: `app/api/v1/persons/batch-update/route.ts`
- Test: `__tests__/api/v1/persons/batch-update.test.ts`
- Reuse: `utils/api/auth.ts` (`requireFamilyContext`)

**Interfaces:**
- Consumes: `requireFamilyContext(request)` → `{ familyId: string; auth: AuthResult } | { error: { message: string; status: number } }`.
- Produces: route behavior contract for `PATCH /api/v1/persons/batch-update`; no new helper API unless review proves necessary.

- [ ] **Step 1: Inspect current PR tests and route against current `main`**

Run: `git diff origin/main...origin/pr/3 -- app/api/v1/persons/batch-update/route.ts __tests__/api/v1/persons/batch-update.test.ts`
Expected: only PR #3 patch appears; do not switch/reset the dirty working branch.

- [ ] **Step 2: Add failing tests for malformed batch values and missing updates**

Extend `__tests__/api/v1/persons/batch-update.test.ts` with a test for `{ updates: [{ id: "person-1", generation: "4", birth_order: -1 }] }`, asserting a 400 response and `mockDb.from` not called. Add a separate empty-array test with the same no-DB assertion. Keep the valid numeric fixture and current request helper.

- [ ] **Step 3: Run focused test to confirm new cases fail**

Run: `pnpm test -- --runInBand __tests__/api/v1/persons/batch-update.test.ts`
Expected: the new cases fail before route validation is implemented; existing three authorization/scope tests remain visible in output.

- [ ] **Step 4: Implement minimum route validation**

In `app/api/v1/persons/batch-update/route.ts`, reject non-object entries, empty/non-string IDs, and non-integer or negative `generation`/`birth_order` values with 400 before `getDb()`. Preserve valid nullable lineage values only if `LineageManager` can produce them; inspect its payload and confirm expected null semantics before deciding. Continue using `requireFamilyContext` and retain allowlist mapping.

- [ ] **Step 5: Run focused test and inspect route diff**

Run: `pnpm test -- --runInBand __tests__/api/v1/persons/batch-update.test.ts`
Expected: PASS. Also run `git diff --check` and verify no incoming field except `id`, `generation`, `birth_order` reaches update.

### Task 2: Prove Prisma Adapter Tenant Predicate

**Files:**
- Read: `lib/db/prisma-adapter.ts` (`PrismaAdapter.from`, `createUpdateBuilder`)
- Test: `__tests__/lib/db/prisma-adapter.test.ts`
- Route test: `__tests__/api/v1/persons/batch-update.test.ts`

**Interfaces:**
- Consumes: `getDb(familyId)` creates `PrismaAdapter` with tenant ID; update builder appends `family_id` condition for `persons`.
- Produces: regression coverage proving a family-scoped persons write combines tenant ID and person ID.

- [ ] **Step 1: Inspect existing adapter tests and update builder expectations**

Run: `rg -n "family_id|tenant|update\(" __tests__/lib/db/prisma-adapter.test.ts`
Expected: identify existing fixtures and avoid duplicating an equivalent test.

- [ ] **Step 2: Add failing adapter test**

Add a focused test constructing the adapter with tenant `family-1`, calling `.from("persons").update({ generation: 4 }).eq("id", "person-1").execute()`, and asserting the Prisma update `where` contains both `id: "person-1"` and `family_id: "family-1"`. Use current test client mocks; do not add a test dependency.

- [ ] **Step 3: Run adapter test and establish baseline**

Run: `pnpm test -- --runInBand __tests__/lib/db/prisma-adapter.test.ts`
Expected: the new assertion fails if tenant predicate does not reach Prisma, otherwise passes; record actual output and correct test setup rather than weakening assertion.

- [ ] **Step 4: Fix only a demonstrated adapter gap**

If assertion fails, minimally repair `PrismaAdapter.from`/`createUpdateBuilder` predicate composition so route `.eq("id", ...)` cannot replace or drop `family_id`. Keep select/insert/delete behavior unchanged. If current adapter already satisfies assertion, retain test only and make no production code change.

- [ ] **Step 5: Run adapter and batch route tests**

Run: `pnpm test -- --runInBand __tests__/lib/db/prisma-adapter.test.ts __tests__/api/v1/persons/batch-update.test.ts`
Expected: PASS with both test files executed.

### Task 3: Audit Adjacent Tenant Route Callers

**Files:**
- Audit only initially: `app/api/v1/persons/route.ts`, `app/api/v1/persons/[id]/route.ts`, `app/api/v1/persons/[id]/birth-order/route.ts`, `utils/api/auth.ts`, `lib/db/prisma-adapter.ts`
- Tests only for confirmed issue: the corresponding `__tests__/api/v1/persons*.test.ts` or new focused test under `__tests__/api/v1/persons/`

**Interfaces:**
- Consumes: `verifyAuth`, `hasFamilyAccess`, `requireFamilyContext`, `getDb(familyId)`.
- Produces: a short evidence list; any confirmed finding outside PR #3 becomes a separate PR scope, not a hidden expansion of PR #3.

- [ ] **Step 1: Trace route query/write authorization end to end**

For each listed route, record how request family is derived, how membership is verified, whether the operation uses `getDb(familyId)`, and whether writes/reads constrain record family. Use `git show origin/main:<path>` and compare PR #3 only where the route changed.

- [ ] **Step 2: Reproduce any suspected cross-family path in a focused test**

Only add a regression test when an actual route execution can read or mutate a foreign-family row. Assert HTTP status and that no foreign-family data is returned/changed; do not treat arbitrary client headers alone as proof of a vulnerability.

- [ ] **Step 3: Separate non-PR #3 finding**

If a confirmed issue is outside batch update, document file, input, impact, and minimal fix in the handoff; leave it unchanged until isolated into a separately scoped PR.

- [ ] **Step 4: Close audit with evidence**

Run: `git diff --check`
Expected: no whitespace errors; audit note names inspected route and whether membership plus tenant scope were verified.

### Task 4: Verify, Review, and Update PR #3

**Files:**
- Modify only confirmed files from Tasks 1–2.
- Update PR #3 body with exact test results after checks execute.

**Interfaces:**
- Consumes: Task 1 route contract and Task 2 tenant-predicate coverage.
- Produces: small PR #3 patch with observed local/remote verification evidence; draft unless real CI passes.

- [ ] **Step 1: Run focused, lint, typecheck, tests, and build in that order**

Commands:
1. `pnpm test -- --runInBand __tests__/api/v1/persons/batch-update.test.ts __tests__/lib/db/prisma-adapter.test.ts`
2. `pnpm lint`
3. `pnpm exec tsc --noEmit`
4. `pnpm test -- --runInBand`
5. `pnpm build`

Expected: record exit code and first failure for each; do not stop recording after infrastructure-like local failure. Run only after confirming package/lock files have not been overwritten by install/build hooks.

- [ ] **Step 2: Review diff and worktree preservation**

Run: `git diff --check && git status --short && git diff --stat`
Expected: only scoped implementation/test files changed; existing dirty files remain present and unmodified by this task.

- [ ] **Step 3: Check CI runner evidence safely**

After credential rotation, check `gh pr checks 3 --repo minhtuancn/giapha-os` and inspect GitHub Actions jobs for nonzero `runner_id` and populated `steps`; inspect Woodpecker only if service is reachable. If checks have `runner_id=0`/empty steps, report infrastructure blocker and keep PR draft.

- [ ] **Step 4: Update PR #3 body**

Use `gh pr edit 3 --repo minhtuancn/giapha-os --body-file <reviewed-body-file>` only after confirming credential is rotated and body file preserves existing goal/scope. Include exact commands, pass/fail, skipped checks, and blocker. Do not merge.

## Rollback

Revert only implementation/test changes attributable to this plan if a regression appears; do not reset the worktree or touch pre-existing dirty package files. Keep PR #3 draft and document rollback commit/change. No database migration or production data mutation is planned.

## Evidence

Retain PR #3 diff against `origin/main`; regression test output; adapter query assertion; exact lint/typecheck/test/build exit codes; GitHub runner IDs/steps; final `git status`; and updated draft PR link/body.
