### Task 1 Report — Fix Bug 1

**Status:** DONE

**Commits:**
- `1a71461` — fix: add JWT auth fallback to persons/[id]/relationships route; use spouse type for in-law query

**Changes:**
1. `app/api/v1/persons/[id]/relationships/route.ts`
   - Added `import { verifyAuth } from "@/utils/api/auth"`.
   - Replaced single `validateApiKey` auth gate (lines 21-24) with dual-auth pattern: API key first, then JWT `verifyAuth` fallback, mirroring `persons/[id]/route.ts:47-58`.
   - Changed handler + helper signatures from `Request` to `NextRequest` (required by `verifyAuth`'s `NextRequest` parameter).
   - Fixed line 116: `.eq("type", "marriage")` → `.eq("type", "spouse")` (DB stores `spouse`, so the in-law query previously returned nothing).
2. `__tests__/api/v1/persons/[id]/relationships.test.ts` (new) — TDD: wrote failing test first, then implemented. Covers 401 on no-auth, 200 with valid JWT, and asserts `spouse` type (not `marriage`) in the in-law query.

**Verification:**
- `pnpm lint` → 0 warnings.
- `npx tsc --noEmit` → 0 errors.
- `npx jest relationships.test` → 15 passed (2 suites, including the 3 new tests).
- Test run confirmed RED before implementation (2 failing), GREEN after.

**Concerns / Notes:**
- Manual Docker verification (Step 1.5, login + curl with live token) was **not** executed — no running Docker/DB instance available in this environment. The fix mirrors the proven dual-auth pattern from `persons/[id]/route.ts` and is covered by unit tests; recommend a manual smoke test against local Docker before merge.
- The `spouse`/`marriage` mismatch: the route's `direction` mapping already accepts both `"marriage"` and `"spouse"` types for display, but the in-law lookup filter now correctly targets the stored `"spouse"` value. Other code paths that *write* relationship type `marriage` (e.g. POST /relationships) were left untouched — out of scope for Task 1, but worth confirming the canonical stored type across the schema.
- Step 1.5 commit was scoped exactly as the brief specified; test file added alongside the route fix.
