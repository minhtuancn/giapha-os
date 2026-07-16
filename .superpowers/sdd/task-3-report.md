# C5 Task 3 Report — Google Vision and Tesseract OCR Providers

## Status
Completed on `feature/grave-marker-ocr`. Only Task 3 provider implementations, their unit tests, the required Tesseract dependency lockfile update, and Docker runtime package update were changed.

## Changed files
- `lib/ocr/providers/google-vision.ts`
  - Added `GoogleVisionOcrProvider`, implementing `OcrProvider` through the Google Vision REST annotate endpoint.
  - Encodes the image buffer as base64, requests `TEXT_DETECTION`, returns `fullTextAnnotation.text`, and calculates mean confidence from available numeric annotations.
  - Rejects failed provider responses with a static error that does not expose the API key.
- `lib/ocr/providers/tesseract.ts`
  - Added `TesseractOcrProvider`, implementing `OcrProvider` with a fresh Vietnamese (`vie`) worker per recognition request.
  - Maps Tesseract percentage confidence to the `OcrResult` 0–1 scale and terminates the worker in `finally`.
- `__tests__/lib/ocr/providers/google-vision.test.ts`
  - Covers REST request construction, base64 image content, text/confidence mapping, and sanitized failed-response errors.
- `__tests__/lib/ocr/providers/tesseract.test.ts`
  - Covers Vietnamese worker initialization, buffer recognition, confidence normalization, and cleanup.
- `package.json`, `pnpm-lock.yaml`
  - Added `tesseract.js@^7.0.0` and resolved transitive packages.
- `Dockerfile`
  - Installs `tesseract-ocr` and `tesseract-ocr-vie` in the production runner stage.

## TDD evidence
### RED — Google provider
Command:
```bash
pnpm exec jest __tests__/lib/ocr/providers/google-vision.test.ts --runInBand
```
Result: FAIL as expected. Jest could not locate `@/lib/ocr/providers/google-vision`; 1 suite failed and 0 tests ran.

### GREEN — Google provider
Command:
```bash
pnpm exec jest __tests__/lib/ocr/providers/google-vision.test.ts --runInBand
```
Result: PASS. 1 suite passed, 1 test passed.

### RED — Tesseract provider
Command:
```bash
pnpm exec jest __tests__/lib/ocr/providers/tesseract.test.ts --runInBand
```
Result: FAIL as expected. Jest could not find `tesseract.js`; 1 suite failed and 0 tests ran.

### GREEN — both providers
Command:
```bash
pnpm exec jest __tests__/lib/ocr/providers/google-vision.test.ts __tests__/lib/ocr/providers/tesseract.test.ts --runInBand
```
Result: PASS. 2 suites passed, 3 tests passed, 0 failed.

## Final verification
Command:
```bash
pnpm exec jest __tests__/lib/ocr/providers/google-vision.test.ts __tests__/lib/ocr/providers/tesseract.test.ts --runInBand
```
Result: PASS — 2 suites passed, 3 tests passed, 0 failed.

Command:
```bash
pnpm lint
```
Result: PASS — ESLint completed with zero warnings and zero errors.

Command:
```bash
pnpm exec tsc --noEmit
```
Result: blocked by pre-existing unrelated error: `app/dashboard/members/page.tsx(9,30)` cannot resolve `@/components/BatchPhotoUpload`. No Task 3 file was reported.

Command:
```bash
git diff --check
```
Result: PASS — no whitespace errors.

## Self-review
- Both classes explicitly implement the Task 2 `OcrProvider` contract.
- Google request URLs encode the API key, but error text is static and cannot leak it.
- Google confidence only aggregates numeric annotation values and omits confidence when none are available.
- Tesseract cleanup runs after successful recognition and recognition failure through `finally`.
- The implementation has no provider selection, OCR API route, persistence, configuration, or future-task file changes.
- The Docker image package names follow the requested runtime-language install requirement, despite the JavaScript provider using its own worker runtime.

## Review follow-up evidence
- Google Vision now rejects an HTTP 200 body containing `responses[0].error` with the sanitized static error `Google Vision OCR request failed`.
- Fetch network failures and JSON parse failures are caught and normalized to that same sanitized error; tests assert provider internals and API-key text are not exposed.
- Tesseract's existing `finally` cleanup is covered by a regression test where `recognize` rejects and `terminate()` is still called exactly once. This behavior already existed, so the added test was green before a production-code change.
- Docker runner is `node:20-bookworm-slim` (Debian), not Alpine. Its existing `apt-get` installation of `tesseract-ocr` and `tesseract-ocr-vie` is correct; no Alpine documentation or package command remains in the Task 3 implementation/report.
- `@dnd-kit` is required by committed-base `package.json` and `components/ChildReorderList.tsx`. The committed base lockfile lacked its resolved graph; regenerating the lockfile keeps that necessary resolution alongside the Task 3 Tesseract resolution. It cannot be removed without making the lockfile inconsistent with the committed base manifest.

### Follow-up verification
Command:
```bash
pnpm exec jest __tests__/lib/ocr/providers/google-vision.test.ts __tests__/lib/ocr/providers/tesseract.test.ts --runInBand
```
Result: PASS — 2 suites passed, 7 tests passed, 0 failed.

Command:
```bash
pnpm lint
```
Result: PASS — ESLint completed with zero warnings and zero errors.

Command:
```bash
git diff --check && git diff --cached --check
```
Result: PASS — no whitespace errors.
