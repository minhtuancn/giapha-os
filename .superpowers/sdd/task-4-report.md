# C5 Task 4 Report — Family OCR Provider Resolver and Config API

## Status
Completed on `feature/grave-marker-ocr`. Scope is limited to the family-scoped OCR provider resolver, admin OCR configuration route, and their tests.

## Changed files
- `lib/ocr/getOcrProvider.ts`
  - Resolves the active `ocr_configs` row only by `family_id`.
  - Returns `null` for missing/inactive configuration and active Google Vision configuration without a stored encrypted key.
  - Creates Tesseract directly; decrypts only the Google Vision encrypted key server-side.
  - Rejects an unknown stored provider with a sanitized error and no fallback.
- `app/api/v1/ocr/config/route.ts`
  - Adds admin-only GET/PUT/OPTIONS OCR config API.
  - GET returns only provider, active state, and hint; it never selects or returns encrypted/raw key material.
  - PUT accepts only `google-vision` and `tesseract`, scopes reads/writes by `auth.familyId`, encrypts Google keys, and stores `null` key fields for Tesseract.
  - Google Vision requires a supplied key whenever the existing configuration has no encrypted key, including a Tesseract-to-Google switch.
- `__tests__/lib/ocr/getOcrProvider.test.ts`
  - Covers missing/inactive, Tesseract, Google decryption, missing Google key, and unknown provider/no fallback.
- `__tests__/api/v1/ocr/config.test.ts`
  - Covers unauthorized/forbidden access, secret-free GET, initial Google validation, provider switch validation, encrypted Google storage, and null Tesseract key storage.

## TDD evidence
### RED — resolver
Command:
```bash
pnpm exec jest __tests__/lib/ocr/getOcrProvider.test.ts --runInBand
```
Result: FAIL as expected. Jest could not locate `@/lib/ocr/getOcrProvider`; 1 suite failed and 0 tests ran.

### GREEN — resolver
Command:
```bash
pnpm exec jest __tests__/lib/ocr/getOcrProvider.test.ts --runInBand
```
Result: PASS — 1 suite passed, 6 tests passed.

### RED — config route
Command:
```bash
pnpm exec jest __tests__/api/v1/ocr/config.test.ts --runInBand
```
Result: FAIL as expected. Jest could not locate `@/app/api/v1/ocr/config/route`; 1 suite failed and 0 tests ran.

### RED — provider switch guard
Command:
```bash
pnpm exec jest __tests__/api/v1/ocr/config.test.ts --runInBand
```
Result: FAIL as expected — expected 400, received 200 when switching a keyless Tesseract configuration to Google Vision.

### GREEN — final targeted tests
Command:
```bash
pnpm exec jest __tests__/lib/ocr/getOcrProvider.test.ts __tests__/api/v1/ocr/config.test.ts --runInBand
```
Result: PASS — 2 suites passed, 13 tests passed, 0 failed.

## Verification
Command:
```bash
pnpm lint
```
Result: PASS — ESLint completed with zero warnings and zero errors.

Command:
```bash
pnpm exec tsc --noEmit
```
Result: blocked by pre-existing unrelated error: `app/dashboard/members/page.tsx(9,30)` cannot resolve `@/components/BatchPhotoUpload`. No Task 4 file was reported.

## Self-review
- Every database read/write in the resolver and route filters by the selected family ID.
- GET selects only allowlisted non-secret columns and response construction excludes encrypted/raw keys.
- The resolver only calls `decrypt` for active Google Vision configuration with a non-empty encrypted key.
- Unknown provider values throw a static sanitized error; no provider fallback exists.
- Route validates provider, key, and active-state input before persistence.
- No unrelated implementation, migration, schema, UI, or provider files were changed.

## Review findings remediation

### Root cause
- `verifyAuth` declared `familyId` but the profile projection omitted `family_id`, so valid authentication never propagated the family context.
- The OCR config route substituted a missing family context with an empty scope and did not inspect database errors from its lookup or persistence operations.

### RED — review regression tests
Command:
```bash
pnpm exec jest __tests__/api/v1/middleware.test.ts __tests__/api/v1/ocr/config.test.ts --runInBand
```
Result: FAIL as expected — 6 failures: profile projection was `role, account_status`; GET/PUT accepted missing family context; and lookup/update/insert failures returned `200` instead of `500`.

### GREEN — review regression tests
Command:
```bash
pnpm exec jest __tests__/api/v1/middleware.test.ts __tests__/api/v1/ocr/config.test.ts __tests__/lib/ocr/getOcrProvider.test.ts --runInBand
```
Result: PASS — 3 suites passed, 27 tests passed, 0 failed.

### Changes
- `utils/api/auth.ts` now selects `family_id` alongside role and account status, allowing its existing `AuthResult.familyId` return field to propagate the actual profile context.
- `app/api/v1/ocr/config/route.ts` rejects authenticated admins without `familyId` with `403` before querying; it never substitutes an empty family scope.
- OCR config PUT now returns a sanitized `500` for lookup errors other than the explicit no-row code (`PGRST116`), plus update, insert, and thrown database failures. It only returns `{ ok: true }` when the write reports no error.
- `lib/ocr/getOcrProvider.ts` now imports `server-only`; its focused Jest suite mocks the marker.
- Regression tests cover real `verifyAuth` projection/propagation, both config methods with missing family context, and lookup/update/insert database errors.

### Final verification
Command:
```bash
pnpm lint
```
Result: PASS — ESLint completed with zero warnings and zero errors.
