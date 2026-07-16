# C5 Task 7 Report — Production Verification and Documentation

## Status

**BLOCKED — C5 is not marked complete.** Documentation was added, but the required production quality gates did not all exit successfully. The manual production smoke-test requires a deployed environment and was documented, not executed in this worktree.

## Documentation delivered

- `.env.production.example`
  - Requires `AI_CONFIG_SECRET` for encrypted per-family AI/OCR configuration.
  - Explicitly states that OCR reuses `AI_CONFIG_SECRET` and must not use a separate `OCR_CONFIG_SECRET`.
- `docs/DEPLOYMENT.md`
  - Documents administrator dashboard configuration for Tesseract and Google Vision.
  - Documents the required `tesseract-ocr` and `tesseract-ocr-vie` runtime packages; the current Dockerfile installs both.
  - Documents role restrictions, encrypted/masked Google Vision keys, privacy behavior, explicit review/apply flow, and no automatic Tesseract-to-Google-Vision fallback.
  - Adds the required six-step production smoke-test checklist.
- `docs/PHASE_2C_SHIP_PRODUCTION_AND_FEATURES_PLAN.md`
  - Records C5 as blocked rather than complete, with the validation evidence and blockers below.

## Command results

| Command | Exit status | Exact result |
|---|---:|---|
| `cd apps/api && DATABASE_URL='postgresql://giapha:ci@localhost:5432/giapha_os' DIRECT_URL='postgresql://giapha:ci@localhost:5432/giapha_os' npx prisma validate` | 0 | `The schema at prisma/schema.prisma is valid 🚀` |
| `pnpm lint` | 0 | ESLint completed with `--max-warnings=0` and no output/errors. |
| `pnpm exec tsc --noEmit` | 2 | Failed with three errors: `app/dashboard/members/page.tsx(9,30): TS2307 Cannot find module '@/components/BatchPhotoUpload'`; `components/GraveOcrDialog.tsx(38,66): TS2339 Property 'inert' does not exist on type 'Element'`; `components/GraveOcrDialog.tsx(68,68): TS2339 Property 'inert' does not exist on type 'Element'`. |
| `pnpm test` | 0 | `Test Suites: 58 passed, 58 total`; `Tests: 673 passed, 673 total`; `Snapshots: 0 total`; elapsed `7.976 s`. Jest also emitted a forced-exit warning for a worker that did not exit gracefully. |
| `pnpm build` (first run, 120 s timeout) | timeout | Reached `Creating an optimized production build ...`; the command was terminated after the 120000 ms tool timeout. |
| `pnpm build` (rerun, 600 s timeout) | 1 | Prisma generation succeeded; Next.js compilation failed: `./app/dashboard/members/page.tsx Module not found: Can't resolve '@/components/BatchPhotoUpload'`. |
| `pnpm audit --audit-level=high` | 1 | `112 vulnerabilities found` — `15 low`, `50 moderate`, `42 high`, `5 critical`. |

## Blocker classification

### C5 blocker

- `components/GraveOcrDialog.tsx` uses `Element.inert`, but this TypeScript configuration lacks that property on `Element`. This is in the C5 implementation and blocks the required typecheck.

### Pre-existing/base blockers

- `app/dashboard/members/page.tsx` imports the absent `@/components/BatchPhotoUpload`; this blocks both typecheck and build and is outside Task 7/C5 OCR scope.
- Audit reports 112 vulnerabilities from the existing base dependency lockfile, including high/critical findings in Next.js, Axios, `fast-uri`, `form-data`, and `ws`. Task 7 did not modify dependencies or the lockfile.
- The build emitted pre-existing workspace-root inference warnings due to `/home/dev/package-lock.json` plus worktree/root `pnpm-lock.yaml`, and the existing Next.js middleware-to-proxy deprecation warning.

## Manual smoke test

Not run: this worktree has no deployed production environment or authenticated production users. The six required checks are documented in `docs/DEPLOYMENT.md` for execution after deployment.

## Commit decision

The three requested documentation/environment/plan files are committed as a truthful blocked-state documentation change. The C5 completion checkbox/status remains blocked because the required gates are not all green.

## Follow-up — C5 TypeScript Focus Isolation Fix

### Root cause

`document.body.children` produces `Element` values, while the active TypeScript DOM declarations do not expose the `inert` property on `Element`. `GraveOcrDialog` therefore failed typechecking at its direct property assignments despite the intended browser behavior being valid.

### Fix delivered

- `components/GraveOcrDialog.tsx`
  - Added a local `setInert(element, inert)` helper that uses the standards-based `inert` HTML attribute through `setAttribute` and `removeAttribute`.
  - Applied it when opening and cleaning up the dialog, preserving background isolation, focus trapping, Escape handling, and opener-focus restoration without an unsafe type assertion.
- `__tests__/components/GraveOcrDialog.test.tsx`
  - Updated the focused dialog test to assert the semantic `inert` attribute contract rather than a jsdom-specific property.
  - RED verification: the revised assertion failed against the prior property-assignment implementation because jsdom did not reflect the property to the attribute.

### Follow-up command results

| Command | Exit status | Exact result |
|---|---:|---|
| `pnpm test --runInBand __tests__/components/GraveOcrDialog.test.tsx` (RED) | 1 | The focus-isolation assertion expected `inert=""` and received `null`, confirming the regression test distinguished the required attribute behavior. |
| `pnpm test --runInBand __tests__/components/GraveOcrDialog.test.tsx` (GREEN) | 0 | `Test Suites: 1 passed, 1 total`; `Tests: 5 passed, 5 total`. |
| `pnpm lint` | 0 | ESLint completed with `--max-warnings=0` and no output/errors. |
| `pnpm exec tsc --noEmit` | 2 | The two C5 `components/GraveOcrDialog.tsx` TS2339 `Element.inert` errors are gone. The sole remaining error is the pre-existing `app/dashboard/members/page.tsx(9,30): TS2307 Cannot find module '@/components/BatchPhotoUpload'`. |

### Scope confirmation

- No changes were made to `BatchPhotoUpload`, dependency audit findings, or their remediation.
- The remaining typecheck failure is a base/worktree issue outside C5 OCR focus isolation.

## Follow-up — Task 7 Documentation Corrections

### Findings corrected

- `docs/PHASE_2C_SHIP_PRODUCTION_AND_FEATURES_PLAN.md`
  - Removed the obsolete claim that `Element.inert` blocks C5; the focus-isolation typecheck errors were fixed in commit `19c272a`.
  - Retained the actual C5 blockers: the pre-existing `BatchPhotoUpload` typecheck/build failure, dependency audit findings, and the unexecuted production smoke test.
- `docs/DEPLOYMENT.md`
  - Corrected the Docker guidance: `TesseractOcrProvider` uses `tesseract.js` with its WASM worker and `vie` language data, not the system Tesseract executable.
  - Clarified that `tesseract-ocr` and `tesseract-ocr-vie` are not runtime requirements of the current OCR implementation, even though the Dockerfile still installs them.

### Follow-up verification

| Command | Exit status | Exact result |
|---|---:|---|
| `git diff --check` | 0 | No whitespace errors. |
| Documentation consistency check | 0 | Confirmed the plan retains BatchPhotoUpload, audit, and production-smoke-test blockers; deployment guidance identifies `tesseract.js`/WASM and `createWorker("vie")` without requiring system Tesseract packages. |

## Final Follow-up — Release Status and Inert Attribute Preservation

### Findings corrected

- `docs/PHASE_2C_SHIP_PRODUCTION_AND_FEATURES_PLAN.md`
  - Replaced the contradictory ready-to-ship header with the accurate status: Track A, Track B, and C1-C4 are done; C5 remains in progress and blocked by the named BatchPhotoUpload typecheck/build fix, dependency-audit remediation, and production smoke test.
- `components/GraveOcrDialog.tsx`
  - Captures each background root's original `inert` attribute before isolating the dialog.
  - Restores the original attribute value on cleanup, so a root that was already inert stays inert after the dialog closes.
- `__tests__/components/GraveOcrDialog.test.tsx`
  - Adds a regression test for an initially inert background root and verifies it remains inert after unmounting the dialog.

### Final follow-up verification

| Command | Exit status | Exact result |
|---|---:|---|
| `pnpm test --runInBand __tests__/components/GraveOcrDialog.test.tsx` (RED) | 1 | The new regression test expected `inert=""` after cleanup and received `null`, proving the prior cleanup removed pre-existing inert state. |
| `pnpm test --runInBand __tests__/components/GraveOcrDialog.test.tsx` (GREEN) | 0 | `Test Suites: 1 passed, 1 total`; `Tests: 6 passed, 6 total`. |
| `pnpm lint` | 0 | ESLint completed with `--max-warnings=0` and no output/errors. |
| Plan status/docs check | 0 | No `ready-to-ship` claim remains; the header names C5's BatchPhotoUpload, dependency-audit, and production-smoke-test gates. |
| `git diff --check` | 0 | No whitespace errors. |
