# C5 Task 5 Report — Family-Safe Grave Marker OCR Draft API

## Status

Completed on `feature/grave-marker-ocr`. The implementation is limited to `POST /api/v1/graves/ocr` and its specified route tests. It returns an OCR draft only; it does not write database records or storage objects.

## Changed files

- `app/api/v1/graves/ocr/route.ts`
  - Adds `POST` and `OPTIONS` handlers.
  - Requires authenticated `admin` or `editor` users with a family context.
  - Applies a per-user/IP OCR rate limit before parsing or provider use.
  - Accepts exactly one input source: multipart `file`, or JSON `{ gravePhotoId }`.
  - Rejects non-image uploads and input larger than 10 MiB before invoking OCR.
  - Looks up saved photos through `grave_photos → grave_records → persons.family_id`, scoped to the caller's family; inaccessible photos return `404`.
  - Resolves only the caller family's configured OCR provider, calls it after validation, and returns `{ rawText, confidence?, suggested }`.
  - Does not insert, update, delete, upload, or otherwise persist data.
- `__tests__/api/v1/graves/ocr.test.ts`
  - Covers unauthenticated and member-role rejection.
  - Covers unconfigured OCR, MIME/size validation, cross-family photo rejection, and successful normalized draft response with no grave-record write.

## TDD evidence

### RED

Command:

```bash
pnpm exec jest __tests__/api/v1/graves/ocr.test.ts --runInBand
```

Result: failed as expected before route creation. Jest could not locate `@/app/api/v1/graves/ocr/route`; one suite failed and no tests ran.

### GREEN

Command:

```bash
pnpm exec jest __tests__/api/v1/graves/ocr.test.ts --runInBand
```

Result: passed — 1 suite, 7 tests, 0 failures.

## Verification

Command:

```bash
pnpm lint
```

Result: passed with zero ESLint warnings and errors.

Command:

```bash
pnpm test
```

Result: passed — 54 suites, 649 tests, 0 failures. Jest reported a pre-existing worker teardown warning after completion; all assertions passed.

Command:

```bash
pnpm exec tsc --noEmit
```

Result: blocked by an unrelated pre-existing error:

```text
app/dashboard/members/page.tsx(9,30): error TS2307: Cannot find module '@/components/BatchPhotoUpload' or its corresponding type declarations.
```

No Task 5 file was reported by TypeScript.

## Security review

- Authentication, role authorization, and family context are checked before input processing and OCR provider resolution.
- Stored photo access is family-scoped in the database query before the image URL is read.
- The endpoint does not accept a client-controlled storage path or URL.
- MIME and byte limits are enforced before OCR provider invocation for direct uploads, and byte limits are enforced after loading a stored image.
- Provider output is returned as data and normalized only by `extractGraveDetails`; it is not rendered, executed, or persisted by this route.
- The route performs no database mutation and no storage mutation.

## Concerns

- `persons.family_id` is used by the requested sequential ownership chain and the existing route/auth family model. The checked-in Prisma and SQL schema snapshots do not currently declare this legacy column, so a deployment whose live `persons` table also lacks it will return the route's sanitized internal processing error until the family data model is reconciled separately.

## Review Finding Remediation — 2026-07-16

- Replaced the Supabase-only relation select and dotted filter with adapter-neutral sequential `getDb()` lookups: `grave_photos` → `grave_records` → `persons`; any missing record, query error, or mismatched `person.family_id` returns `404` before storage access.
- Removed the nonexistent `grave_photos.mime_type` read and JPEG fallback. Saved-object MIME now comes from server-side storage metadata and must be `image/*`.
- Extended `StorageProvider` with authenticated `download(bucket, path)`. MinIO uses `GetObjectCommand`; local storage reads only a path resolved within its bucket. The OCR route no longer fetches a public URL.
- Enforced the 10 MiB ceiling from storage content length before stream materialization and while reading the stream, so a missing or incorrect content length cannot exceed the cap.
- Added targeted regression coverage: JSON saved-image success, sequential PrismaAdapter-compatible method chain, mutually exclusive/missing inputs, rate limit before provider resolution, saved-image MIME validation, saved-image storage error, OCR provider failure, and no-persistence upload handling.
- Differentiated sanitized storage (`502 Unable to read grave photo`) and OCR provider (`502 OCR provider is unavailable`) failures from internal route/database processing errors.

### Verification rerun

```bash
pnpm exec jest __tests__/api/v1/graves/ocr.test.ts --runInBand
```

Passed — 1 suite, 13 tests.

```bash
pnpm test
```

Passed — 54 suites, 655 tests. Jest emitted its pre-existing forced worker teardown warning after all assertions passed.

```bash
pnpm lint
```

Passed with zero warnings/errors.

```bash
pnpm exec tsc --noEmit
```

Blocked only by pre-existing `app/dashboard/members/page.tsx(9,30)` missing `@/components/BatchPhotoUpload`; no Task 5 type errors remain.

## Local Storage MIME Regression Remediation — 2026-07-16

- Root cause: `LocalStorageProvider.download()` returns bytes and length without MIME metadata, while saved-photo OCR previously required `contentType` to begin with `image/`. This rejected every local saved grave photo.
- Saved-photo OCR now retains an explicit non-image metadata rejection, reads bounded bytes, then derives the trusted MIME solely from JPEG, PNG, or WebP magic bytes. It neither trusts a missing metadata value nor defaults it to `image/jpeg`.
- Added regression coverage for a local-style saved JPEG response with `{ contentType: undefined }`, which reaches OCR as `image/jpeg`, and an untyped non-image response, which returns `400` without invoking OCR.

### Verification rerun

```bash
pnpm exec jest __tests__/api/v1/graves/ocr.test.ts --runInBand
```

Passed — 1 suite, 15 tests, 0 failures.

```bash
pnpm lint
```

Passed with zero warnings/errors.

## Download Size Guard Remediation — 2026-07-16

- Extended the backward-compatible `StorageProvider.download(bucket, path, options?)` contract with optional `maxBytes`; existing two-argument callers remain valid.
- `LocalStorageProvider` now calls `fs.stat` and rejects over-limit objects with `StorageObjectTooLargeError` before `fs.readFile` can materialize them.
- `MinioStorageProvider` checks and preserves S3 `ContentLength` before exposing the stream; unknown or incorrect lengths remain bounded by the OCR route stream reader.
- Saved-photo OCR supplies its 10 MiB maximum to storage and maps an over-limit storage rejection to `400 Invalid image`, while preserving `502` for genuine storage failures.
- Regression coverage proves a local over-limit object is rejected without `fs.readFile`, and that the OCR route returns `400` without invoking OCR when storage rejects the saved object for its configured maximum.

### Verification rerun

```bash
pnpm exec jest __tests__/lib/storage/local-storage.test.ts __tests__/api/v1/graves/ocr.test.ts --runInBand
```

Passed — 2 suites, 21 tests, 0 failures.

```bash
pnpm lint
```

Passed with zero warnings/errors.

## Final Review Finding Remediation — 2026-07-16

- Added direct `MinioStorageProvider.download()` regression coverage for a declared `ContentLength` above 10 MiB; it rejects before `transformToWebStream()` can materialize the body.
- Added direct MinIO regression coverage for missing and incorrect (`10 MiB`) `ContentLength` metadata with a stream that exceeds 10 MiB; the bounded returned stream rejects with `StorageObjectTooLargeError`.
- Updated the `StorageProvider` contract test and its mock to require `download()`.

### Verification rerun

```bash
pnpm exec jest __tests__/lib/storage/minio.test.ts __tests__/lib/storage/local-storage.test.ts __tests__/lib/storage/types.test.ts __tests__/api/v1/graves/ocr.test.ts __tests__/lib/ocr --runInBand
```

Passed — 8 suites, 45 tests, 0 failures.

```bash
pnpm lint
```

Passed with zero warnings/errors.
