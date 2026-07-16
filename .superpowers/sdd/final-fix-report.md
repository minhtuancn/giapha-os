# C5 Final Fix Report

## Status

Completed the two remaining C5 review findings on `feature/grave-marker-ocr`.

## Final fixes

- `GET /api/v1/graves/[graveId]/photos` now requires authentication and an admin/editor canonical family context. It resolves ownership through `grave_records.person_id -> persons.branch_id -> branches.family_id`; a missing, cross-family, or member-inaccessible grave returns `404` without listing photos.
- OCR-reviewed `fullName`, `birthDate`, and `deathDate` remain visibly staged in the grave form. Admins/editors must explicitly choose **Apply to member profile** before a same-origin `PATCH /api/v1/persons/:id` is made. Recognized full dates map to day/month/year; a recognized year maps only to the year field. No OCR result writes automatically.
- Added regression coverage for unauthenticated, cross-family, member, admin, and editor photo access, plus staged person-profile confirmation.

## TDD evidence

### RED

```bash
pnpm exec jest __tests__/api/v1/graves/photos.test.ts __tests__/components/GraveSection.test.tsx --runInBand
```

The initial run failed as expected: the new photo test first had an incorrect test-helper import, then correctly exposed the missing explicit person-draft apply action. The new access tests were added before the authorization implementation.

### GREEN

```bash
pnpm exec jest __tests__/api/v1/graves/photos.test.ts __tests__/api/v1/graves/ocr.test.ts __tests__/components/GraveOcrDialog.test.tsx __tests__/components/GraveSection.test.tsx --runInBand
```

Result: PASS — 4 suites, 34 tests.

## Final verification

```bash
pnpm lint
```

Result: PASS — zero warnings and errors.

```bash
pnpm test
```

Result: PASS — 59 suites, 685 tests. Jest emitted the repository's existing forced worker teardown warning after all assertions passed.

```bash
pnpm exec tsc --noEmit
```

Result: blocked by the pre-existing unrelated missing module:

```text
app/dashboard/members/page.tsx(9,30): error TS2307: Cannot find module '@/components/BatchPhotoUpload' or its corresponding type declarations.
```

## Concerns

- The person PATCH endpoint's existing authorization is used for the explicit apply; it permits admin/editor as tested in `__tests__/api/v1/persons.test.ts`.
- The repository's pre-existing missing `BatchPhotoUpload` module prevents a clean root typecheck.
- Jest retains its pre-existing forced worker teardown warning.
