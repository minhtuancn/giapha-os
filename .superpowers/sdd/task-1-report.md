# C5 Task 1 Report — Family-scoped OCR Configuration Persistence

## Status
Completed and committed on `feature/grave-marker-ocr`.

## Changed files
- `__tests__/lib/db/prisma-adapter.test.ts`
  - Added the RED/GREEN adapter mapping test for `ocr_configs` to Prisma `ocrConfig`.
- `apps/api/prisma/schema.prisma`
  - Added the one-to-one `Family.ocr_config` relation and `OcrConfig` Prisma model.
- `docs/migrations/v2.3.0_ocr_configs.sql`
  - Added `ocr_configs` table, unique family key, cascading family foreign key, timestamps, and enabled RLS.
- `lib/db/prisma-adapter.ts`
  - Mapped `ocr_configs` to Prisma client accessor `ocrConfig`.
- `types/index.ts`
  - Exported `OcrProviderName` and `OcrConfig`.
- `packages/types/src/index.ts`
  - Exported matching shared `OcrProviderName` and `OcrConfig` contracts.

## TDD evidence
### RED
Command:
```bash
pnpm exec jest __tests__/lib/db/prisma-adapter.test.ts --runInBand
```
Result: failed as expected after adding the new test. The new `maps ocr_configs to the Prisma ocrConfig model` test had zero calls to `ocrConfig.findMany`, because `ocr_configs` was not yet in `TABLE_TO_MODEL`.

### GREEN
Command:
```bash
pnpm exec jest __tests__/lib/db/prisma-adapter.test.ts --runInBand
```
Result: PASS — 1 suite passed, 34 tests passed, 0 failed.

### Prisma validation
Command:
```bash
cd apps/api && DATABASE_URL='postgresql://giapha:ci@localhost:5432/giapha_os' DIRECT_URL='postgresql://giapha:ci@localhost:5432/giapha_os' npx prisma validate
```
Result: `The schema at prisma/schema.prisma is valid`.

### Lint
Command:
```bash
pnpm lint
```
Result: PASS — ESLint completed with zero warnings and zero errors.

## Self-review
- The Prisma model uses the requested UUID defaults, nullable encrypted key fields, active default, unique `family_id`, and cascading family relation.
- The migration matches the schema columns and adds the required family uniqueness, cascading FK, and RLS enablement.
- Both root and shared type packages export identical public contracts with string timestamps as specified.
- The adapter mapping is covered by a focused behavior test using an injected Prisma model mock.
- Prisma commands modified tracked local `node_modules` symlinks and `pnpm-lock.yaml`; those unrelated changes were reverted and are not committed.
- No secrets, credentials, or files outside Task 1 implementation scope are included in the commit.

## Review findings fix

### Scope
- P1: Added family-scoped RLS policies for `ocr_configs`.
  - `ocr_configs_select` permits reads only when `family_id` is returned by `public.get_my_family_ids()`.
  - `ocr_configs_write` permits insert, update, and delete only for owner/admin family memberships returned by `public.get_my_admin_family_ids()`; its `WITH CHECK` prevents writes into another family.
- P2: Added `public.ocr_configs` DDL and its RLS policy definitions to `docs/schema.sql`.
  - The schema now defines the two membership helper functions before the OCR policies so it remains self-contained when applied from scratch.
- P2: Extended the adapter test to prove `ocr_configs` maps an upsert on the unique `family_id` key to `PrismaClient.ocrConfig.upsert`, in addition to the existing `findMany` read mapping.

### Test-first evidence
Command:
```bash
pnpm exec jest __tests__/lib/db/prisma-adapter.test.ts --runInBand
```
Result before documentation/policy edits: PASS — 1 suite passed, 34 tests passed, 0 failed. The adapter mapping already existed from Task 1, so the new write-mapping assertion was immediately green; it verifies the existing generic upsert path rather than requiring production adapter changes.

### Final verification
Command:
```bash
pnpm exec jest __tests__/lib/db/prisma-adapter.test.ts --runInBand
```
Result: PASS — 1 suite passed, 34 tests passed, 0 failed.

Command:
```bash
cd apps/api && DATABASE_URL='postgresql://giapha:ci@localhost:5432/giapha_os' DIRECT_URL='postgresql://giapha:ci@localhost:5432/giapha_os' npx prisma validate
```
Result: PASS — `The schema at prisma/schema.prisma is valid`.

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

### Review-fix changed files
- `__tests__/lib/db/prisma-adapter.test.ts`
- `docs/migrations/v2.3.0_ocr_configs.sql`
- `docs/schema.sql`
- `.superpowers/sdd/task-1-report.md`
