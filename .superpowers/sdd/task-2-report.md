# C5 Task 2 Report — Provider-neutral OCR Contracts and Vietnamese Grave Extraction

## Status
Completed on `feature/grave-marker-ocr`. The implementation consumes OCR text only and has no database or network dependencies.

## Changed files
- `lib/ocr/types.ts`
  - Added provider-neutral OCR image, result, provider, and grave-draft contracts.
- `lib/ocr/extractGraveDetails.ts`
  - Added pure Vietnamese marker-text extraction with whitespace normalization, labeled-field extraction, location parsing, and safe fallback name detection.
- `__tests__/lib/ocr/extractGraveDetails.test.ts`
  - Added the two Task 2 parser behavior tests.

## TDD evidence
### RED
Command:
```bash
pnpm exec jest __tests__/lib/ocr/extractGraveDetails.test.ts --runInBand
```
Result: failed as expected before implementation. Jest could not locate `@/lib/ocr/extractGraveDetails`, because the parser module did not yet exist. Test suites: 1 failed; tests: 0 run.

### GREEN
Command:
```bash
pnpm exec jest __tests__/lib/ocr/extractGraveDetails.test.ts --runInBand
```
Result: PASS — 1 suite passed, 2 tests passed, 0 failed.

## Final verification
Command:
```bash
pnpm exec jest __tests__/lib/ocr/extractGraveDetails.test.ts --runInBand
```
Result: PASS — 1 suite passed, 2 tests passed, 0 failed.

Command:
```bash
pnpm lint
```
Result: PASS — ESLint completed with zero warnings and zero errors.

Command:
```bash
git diff --check
```
Result: PASS — no whitespace errors.

## Self-review
- `OcrProvider` is intentionally constrained to the two required provider names and only accepts an in-memory image buffer plus MIME type.
- The parser only processes the supplied text and does not perform I/O, calendar conversion, persistence, or provider dispatch.
- Parsed date values are preserved exactly as OCR-recognized `DD/MM/YYYY` or year text; no inferred date conversions are introduced.
- Field labels support case-insensitive Vietnamese forms for `Họ tên`, `Sinh`, `Mất`, `Nghĩa trang`, `Khu`, and `Mộ số`.
- The fallback name heuristic requires the first non-label, digit-free line to contain at least two tokens, preventing a year or location line from being selected as a name.
- Only Task 2 parser tests, implementation, and this evidence report are staged for the follow-up commit.
- No secrets, credentials, database code, or network dependencies were added.

## Reviewer findings follow-up

### RED
Command:
```bash
pnpm exec jest __tests__/lib/ocr/extractGraveDetails.test.ts --runInBand
```
Result: FAIL — 1 suite failed; 2 tests failed and 2 passed. Delimiter labels did not extract `section` or `plot`; hyphenated dates were reduced to their year; `REST IN PEACE` was incorrectly selected as the fallback name.

### GREEN
Command:
```bash
pnpm exec jest __tests__/lib/ocr/extractGraveDetails.test.ts --runInBand
```
Result: PASS — 1 suite passed, 4 tests passed, 0 failed. Regression coverage includes colon/whitespace label delimiters, hyphenated dates, mixed OCR case/whitespace, and invalid English/punctuation fallback lines.

## Final reviewer follow-up verification
Command:
```bash
pnpm exec jest __tests__/lib/ocr/extractGraveDetails.test.ts --runInBand
```
Result: PASS — 1 suite passed, 5 tests passed, 0 failed.

Command:
```bash
pnpm lint
```
Result: PASS — ESLint completed with zero warnings and zero errors.

Command:
```bash
git diff --check
```
Result: PASS — no whitespace errors.
