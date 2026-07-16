# C5 Final Fix Report

## Status

Completed C5 final-review remediation on `feature/grave-marker-ocr`.

## Canonical ownership verified

- `apps/api/prisma/schema.prisma` defines no `Profile.family_id` or `Person.family_id`.
- Canonical caller family context is `family_members(user_id, family_id, role)`.
- A grave photo's family ownership is resolved through `grave_photos.grave_id -> grave_records.person_id -> persons.branch_id -> branches.family_id`.

## Fixes delivered

- `verifyAuth()` now reads active-account state from `profiles`, resolves role and family context from canonical `family_members`, supports explicitly selected `x-family-id` memberships, and leaves ambiguous/no membership familyless.
- OCR saved-photo lookup uses the canonical person branch/family chain; no query references nonexistent `persons.family_id`.
- Direct OCR uploads accept only exact `image/jpeg`, `image/png`, or `image/webp` MIME values and require matching JPEG/PNG/WebP magic bytes.
- Tesseract requires explicit local `TESSERACT_WORKER_PATH`, `TESSERACT_CORE_PATH`, and `TESSERACT_LANG_PATH`; missing configuration fails before worker creation. Deployment templates and guide document no-CDN, self-hosted assets.
- OCR config GET returns HTTP 500 with a sanitized error for database failures; only a missing row returns `configured: false`.
- Review UI can choose an existing grave photo or upload a new image. It sends exactly one source to OCR.
- Applying a reviewed draft maps only supported GraveRecord fields (`cemetery`, `section`, `plot`). `fullName`, `birthDate`, and `deathDate` are explicitly staged as person-profile fields and never overwrite `epitaph` or disappear silently.

## TDD evidence

### RED

Command:

```bash
pnpm exec jest __tests__/api/v1/middleware.test.ts __tests__/api/v1/graves/ocr.test.ts __tests__/api/v1/ocr/config.test.ts __tests__/lib/ocr/providers/tesseract.test.ts --runInBand
```

Result: failed as expected before implementation changes:

- OCR config database lookup incorrectly returned HTTP 200 instead of HTTP 500.
- Direct JPEG MIME with invalid bytes incorrectly returned HTTP 200.
- Saved-photo authorization attempted `persons.family_id` and failed canonical branch ownership expectations.
- Tesseract created a worker without explicit local paths.
- `verifyAuth()` selected nonexistent `profiles.family_id`.

### GREEN

Command:

```bash
pnpm exec jest __tests__/api/v1/middleware.test.ts __tests__/api/v1/graves/ocr.test.ts __tests__/api/v1/ocr/config.test.ts __tests__/lib/ocr/providers/tesseract.test.ts __tests__/components/GraveOcrDialog.test.tsx __tests__/components/GraveSection.test.tsx --runInBand
```

Result: PASS — 6 suites, 55 tests.

## Final verification

```bash
pnpm test
```

Result: PASS — 58 suites, 680 tests. Jest emitted its pre-existing forced worker teardown warning after all assertions passed.

```bash
pnpm lint
```

Result: PASS — zero warnings and errors.

```bash
pnpm exec tsc --noEmit
```

Result: blocked only by the pre-existing unrelated error:

```text
app/dashboard/members/page.tsx(9,30): error TS2307: Cannot find module '@/components/BatchPhotoUpload' or its corresponding type declarations.
```

The prior C5 errors in `components/GraveOcrDialog.tsx` and `components/GraveSection.tsx` were fixed; neither appears in the final typecheck output.

## Commits

- `0ea8c60 fix: harden grave OCR family and image boundaries`
- `46e3855 fix: complete safe grave OCR review flow`
- `a2610bd fix: restore grave OCR type safety`

## Concerns

- Tesseract remains intentionally unavailable until deployment mounts or bakes the worker, core, and Vietnamese language assets at the three configured local paths. This is fail-closed to preserve privacy and prevent implicit CDN downloads.
- The repository has a pre-existing missing `BatchPhotoUpload` module that prevents a fully clean root typecheck.
