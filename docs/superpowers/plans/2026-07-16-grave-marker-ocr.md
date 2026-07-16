# Grave Marker OCR Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let authorized family admins and editors OCR grave-marker photos through an explicitly configured Google Vision or self-hosted Tesseract provider, review a structured draft, then manually apply it to an existing grave record.

**Architecture:** Keep provider-specific network/process logic behind an `OcrProvider` interface in `lib/ocr`; extraction of Vietnamese grave details operates only on provider-neutral text. Store one encrypted, family-scoped configuration in a dedicated `ocr_configs` table. The OCR route validates caller, family ownership and image input but never persists extracted results; the existing grave update route remains the only write path.

**Tech Stack:** Next.js 16 route handlers, TypeScript strict, Prisma + Supabase adapter, AES-256-GCM encryption (`utils/encryption.ts`), Google Cloud Vision REST API, tesseract.js, Jest, next-intl.

## Global Constraints

- Maintain Cloud Supabase and self-hosted Prisma parity through `getDb().from(...)`; do not use raw Supabase clients.
- Every user-facing string must be in `messages/vi.json`, `messages/en.json`, and `messages/zh.json`.
- Provider keys are encrypted via `encrypt()` and must never appear in GET responses, client code, or logs.
- Do not fallback from Tesseract to Google Vision automatically.
- OCR routes are family-scoped; config is admin-only and OCR is admin/editor-only.
- OCR creates drafts only; applying a draft must call the existing authenticated grave update endpoint.
- Validate image MIME (`jpeg`, `png`, `webp`) and maximum size (10 MiB); rate limit calls.
- Add schema, migration, shared types, and tests together for database changes.

---

## File Structure

| File | Responsibility |
|---|---|
| `apps/api/prisma/schema.prisma` | Add `OcrConfig` Prisma model and `Family.ocr_config` relation. |
| `docs/migrations/v2.3.0_ocr_configs.sql` | Additive SQL migration for Cloud/Supabase. |
| `types/index.ts`, `packages/types/src/index.ts` | Public OCR config/draft contracts. |
| `lib/db/prisma-adapter.ts` | Map `ocr_configs` to `ocrConfig`. |
| `lib/ocr/types.ts` | Provider-neutral OCR and grave draft types. |
| `lib/ocr/extractGraveDetails.ts` | Pure Vietnamese text-to-draft extraction. |
| `lib/ocr/providers/google-vision.ts` | Google Vision REST adapter. |
| `lib/ocr/providers/tesseract.ts` | Self-hosted Tesseract adapter. |
| `lib/ocr/getOcrProvider.ts` | Provider resolver and encrypted family config reader. |
| `app/api/v1/ocr/config/route.ts` | Admin config GET/PUT without exposing raw key. |
| `app/api/v1/graves/ocr/route.ts` | Admin/editor OCR draft route. |
| `components/GraveOcrDialog.tsx` | Accessible review/edit/apply draft UI. |
| `components/GraveSection.tsx` | Mount OCR action for authorized users. |
| `messages/{vi,en,zh}.json` | `graveOcr` translation namespace. |
| `Dockerfile` | Install Tesseract and Vietnamese language pack. |
| `__tests__/lib/ocr/*.test.ts` | Unit tests for parser/resolver/providers. |
| `__tests__/api/v1/ocr/config.test.ts` | Config endpoint tests. |
| `__tests__/api/v1/graves/ocr.test.ts` | OCR route auth/input/provider tests. |

---

### Task 1: Add family-scoped OCR configuration persistence

**Files:**
- Modify: `apps/api/prisma/schema.prisma`
- Create: `docs/migrations/v2.3.0_ocr_configs.sql`
- Modify: `lib/db/prisma-adapter.ts`
- Modify: `types/index.ts`
- Modify: `packages/types/src/index.ts`
- Test: `__tests__/lib/db/prisma-adapter.test.ts`

**Consumes:** `utils/encryption.ts` has `encrypt`, `decrypt`, and `keyHint`.

**Produces:** `ocr_configs` adapter table and `OcrConfig` contract:

```ts
export type OcrProviderName = "google-vision" | "tesseract";
export interface OcrConfig {
  id: string;
  family_id: string;
  provider: OcrProviderName;
  api_key_encrypted: string | null;
  api_key_hint: string | null;
  is_active: boolean;
  created_by: string;
  created_at: string;
  updated_at: string;
}
```

- [ ] **Step 1: Write the failing adapter mapping test**

Add to `__tests__/lib/db/prisma-adapter.test.ts`:

```ts
test("maps ocr_configs to the Prisma ocrConfig model", async () => {
  const ocrConfig = makeMockModel();
  const adapter = new PrismaAdapter({ ...mockPrismaClient, ocrConfig });
  ocrConfig.findMany.mockResolvedValue([]);

  const result = await adapter.from("ocr_configs").select("*").execute();

  expect(ocrConfig.findMany).toHaveBeenCalledWith({ where: {} });
  expect(result.error).toBeUndefined();
});
```

- [ ] **Step 2: Run the test to verify RED**

Run: `pnpm exec jest __tests__/lib/db/prisma-adapter.test.ts --runInBand`

Expected: FAIL with `PrismaAdapter: unknown table "ocr_configs"`.

- [ ] **Step 3: Add schema and migration**

Add `ocr_config OcrConfig?` to `Family`. Add this model:

```prisma
model OcrConfig {
  id                String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  family_id         String   @unique @db.Uuid
  provider          String
  api_key_encrypted String?
  api_key_hint      String?
  is_active         Boolean  @default(true)
  created_by        String   @db.Uuid
  created_at        DateTime @default(now()) @db.Timestamptz
  updated_at        DateTime @default(now()) @updatedAt @db.Timestamptz

  family Family @relation(fields: [family_id], references: [id], onDelete: Cascade)

  @@map("ocr_configs")
}
```

Create migration with matching columns, unique family ID, family FK cascade and RLS enabled. Add `ocr_configs: "ocrConfig"` to `TABLE_TO_MODEL`. Add matching public type exports.

- [ ] **Step 4: Run tests and Prisma validation to verify GREEN**

Run:

```bash
pnpm exec jest __tests__/lib/db/prisma-adapter.test.ts --runInBand
cd apps/api && DATABASE_URL='postgresql://giapha:ci@localhost:5432/giapha_os' DIRECT_URL='postgresql://giapha:ci@localhost:5432/giapha_os' npx prisma validate
```

Expected: adapter suite passes and Prisma reports `The schema ... is valid`.

- [ ] **Step 5: Commit**

```bash
git add apps/api/prisma/schema.prisma docs/migrations/v2.3.0_ocr_configs.sql lib/db/prisma-adapter.ts types/index.ts packages/types/src/index.ts __tests__/lib/db/prisma-adapter.test.ts
git commit -m "feat: add family-scoped OCR configuration storage"
```

### Task 2: Build provider-neutral OCR contracts and Vietnamese grave extraction

**Files:**
- Create: `lib/ocr/types.ts`
- Create: `lib/ocr/extractGraveDetails.ts`
- Test: `__tests__/lib/ocr/extractGraveDetails.test.ts`

**Consumes:** Plain OCR text only; no DB/network dependencies.

**Produces:**

```ts
export interface OcrImageInput { buffer: Buffer; mimeType: string; }
export interface OcrResult { rawText: string; confidence?: number; }
export interface GraveOcrDraft {
  fullName?: string; birthDate?: string; deathDate?: string;
  cemetery?: string; section?: string; plot?: string;
}
export interface OcrProvider {
  readonly name: "google-vision" | "tesseract";
  recognize(input: OcrImageInput): Promise<OcrResult>;
}
export function extractGraveDetails(rawText: string): GraveOcrDraft;
```

- [ ] **Step 1: Write failing parser tests**

Create `__tests__/lib/ocr/extractGraveDetails.test.ts`:

```ts
import { extractGraveDetails } from "@/lib/ocr/extractGraveDetails";

test("extracts name, birth/death dates and grave location from Vietnamese marker text", () => {
  expect(extractGraveDetails(`
    HỌ TÊN: Nguyễn Văn An
    Sinh: 12/03/1940
    Mất: 20/11/2020
    Nghĩa trang: Nhân Dân
    Khu A - Mộ số 18
  `)).toEqual({
    fullName: "Nguyễn Văn An",
    birthDate: "12/03/1940",
    deathDate: "20/11/2020",
    cemetery: "Nhân Dân",
    section: "A",
    plot: "18",
  });
});

test("returns only recognized fields for incomplete OCR text", () => {
  expect(extractGraveDetails("Nguyễn Thị Bình\nMất năm 1992")).toEqual({
    fullName: "Nguyễn Thị Bình",
    deathDate: "1992",
  });
});
```

- [ ] **Step 2: Run parser tests to verify RED**

Run: `pnpm exec jest __tests__/lib/ocr/extractGraveDetails.test.ts --runInBand`

Expected: FAIL because `@/lib/ocr/extractGraveDetails` does not exist.

- [ ] **Step 3: Implement pure contracts and parser**

Implement normalized line processing. Support labels `Họ tên`, `Sinh`, `Mất`, `Nghĩa trang`, `Khu`, `Mộ số`; preserve dates as OCR text instead of guessing calendar conversions. For an unlabeled full-name candidate, choose the first non-label line containing at least two Vietnamese word tokens and no digit.

- [ ] **Step 4: Run parser tests to verify GREEN**

Run: `pnpm exec jest __tests__/lib/ocr/extractGraveDetails.test.ts --runInBand`

Expected: PASS (2 tests).

- [ ] **Step 5: Commit**

```bash
git add lib/ocr/types.ts lib/ocr/extractGraveDetails.ts __tests__/lib/ocr/extractGraveDetails.test.ts
git commit -m "feat: add Vietnamese grave OCR draft extraction"
```

### Task 3: Implement explicit Google Vision and Tesseract providers

**Files:**
- Create: `lib/ocr/providers/google-vision.ts`
- Create: `lib/ocr/providers/tesseract.ts`
- Test: `__tests__/lib/ocr/providers/google-vision.test.ts`
- Test: `__tests__/lib/ocr/providers/tesseract.test.ts`
- Modify: `package.json`, `pnpm-lock.yaml`
- Modify: `Dockerfile`

**Consumes:** `OcrProvider`, `OcrImageInput`, `OcrResult` from `lib/ocr/types.ts`.

**Produces:** `GoogleVisionOcrProvider(apiKey)` and `TesseractOcrProvider()` implementing `recognize`.

- [ ] **Step 1: Write failing Google provider test**

Mock `global.fetch`, instantiate with `test-key`, call `recognize({ buffer: Buffer.from("image"), mimeType: "image/jpeg" })`, and assert request URL is Google Vision annotate endpoint, body contains base64 image content and `TEXT_DETECTION`, result returns `fullTextAnnotation.text` and aggregate confidence.

- [ ] **Step 2: Run test to verify RED**

Run: `pnpm exec jest __tests__/lib/ocr/providers/google-vision.test.ts --runInBand`

Expected: FAIL because provider module does not exist.

- [ ] **Step 3: Implement Google provider**

Use REST `POST https://vision.googleapis.com/v1/images:annotate?key=${encodeURIComponent(apiKey)}`. Reject non-OK responses with a sanitized provider error; never include API key in thrown text. Parse `responses[0].fullTextAnnotation.text`; use mean of available `textAnnotations[].confidence` if present.

- [ ] **Step 4: Write failing Tesseract provider test**

Mock `createWorker` from `tesseract.js`; assert `createWorker("vie")`, `recognize(buffer)` and `terminate()` are called, and `{ data: { text, confidence } }` maps to `OcrResult`.

- [ ] **Step 5: Install dependency and implement Tesseract provider**

Run: `pnpm add tesseract.js`. Implement a fresh worker per request, initialize Vietnamese (`vie`), always terminate with `finally`, and return confidence divided by 100 when numeric.

In `Dockerfile`, install `tesseract-ocr tesseract-ocr-vie` in the runtime Alpine stage before copying the standalone application.

- [ ] **Step 6: Run provider tests to verify GREEN**

Run:

```bash
pnpm exec jest __tests__/lib/ocr/providers/google-vision.test.ts __tests__/lib/ocr/providers/tesseract.test.ts --runInBand
```

Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add lib/ocr/providers package.json pnpm-lock.yaml Dockerfile __tests__/lib/ocr/providers
git commit -m "feat: add Google Vision and Tesseract OCR providers"
```

### Task 4: Resolve encrypted family configuration and expose admin config API

**Files:**
- Create: `lib/ocr/getOcrProvider.ts`
- Create: `app/api/v1/ocr/config/route.ts`
- Test: `__tests__/lib/ocr/getOcrProvider.test.ts`
- Test: `__tests__/api/v1/ocr/config.test.ts`

**Consumes:** `decrypt`, `encrypt`, `keyHint`; `OcrProvider`; `ocr_configs` table.

**Produces:**

```ts
export async function getFamilyOcrProvider(familyId: string): Promise<OcrProvider | null>;
```

- [ ] **Step 1: Write failing resolver tests**

Test inactive/missing config returns `null`; active Tesseract config returns `TesseractOcrProvider`; active Google config decrypts key and returns Google provider. Mock `getDb`, `decrypt`, and provider classes.

- [ ] **Step 2: Run resolver tests to verify RED**

Run: `pnpm exec jest __tests__/lib/ocr/getOcrProvider.test.ts --runInBand`

Expected: FAIL because resolver module does not exist.

- [ ] **Step 3: Implement resolver**

Select `provider, api_key_encrypted, is_active` by `family_id`. Return `null` for missing/inactive config. For `google-vision`, return `null` when no encrypted key; decrypt only in server runtime. For unknown stored provider throw a sanitized error; do not fallback.

- [ ] **Step 4: Write failing config route tests**

Cover: unauthenticated GET = 401, non-admin PUT = 403, GET returns `configured: true` with hint but no encrypted/raw key, first Google PUT without key = 400, valid Google PUT stores `encrypt(api_key)` and `keyHint(api_key)`, valid Tesseract PUT stores `api_key_encrypted: null`.

- [ ] **Step 5: Implement config route**

Follow `app/api/v1/ai/config/route.ts` conventions. Accept only `google-vision`/`tesseract`; require a key only for initial Google configuration. Scope every read/write by `auth.familyId` and return no secret.

- [ ] **Step 6: Run resolver and route tests to verify GREEN**

Run:

```bash
pnpm exec jest __tests__/lib/ocr/getOcrProvider.test.ts __tests__/api/v1/ocr/config.test.ts --runInBand
```

Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add lib/ocr/getOcrProvider.ts app/api/v1/ocr/config/route.ts __tests__/lib/ocr/getOcrProvider.test.ts __tests__/api/v1/ocr/config.test.ts
git commit -m "feat: add encrypted family OCR provider configuration"
```

### Task 5: Add family-safe OCR draft route for grave images

**Files:**
- Create: `app/api/v1/graves/ocr/route.ts`
- Test: `__tests__/api/v1/graves/ocr.test.ts`

**Consumes:** `verifyAuth`, `getFamilyOcrProvider`, `extractGraveDetails`, `getDb`, `getStorage`, `checkRateLimit`.

**Produces:** `POST /api/v1/graves/ocr` returning `{ rawText, confidence?, suggested }` with no persistence.

- [ ] **Step 1: Write failing authorization and validation tests**

Create route tests for:

```ts
it("returns 401 without auth", async () => { /* expect 401 */ });
it("returns 403 for member role", async () => { /* expect 403 */ });
it("returns 400 when OCR is unconfigured", async () => { /* expect 400 */ });
it("returns 400 for non-image MIME or payload over 10 MiB", async () => { /* expect 400 */ });
it("returns 404 when gravePhotoId is outside caller family", async () => { /* expect 404 */ });
it("returns normalized OCR draft without writing grave records", async () => { /* expect 200; no db.from('grave_records').update */ });
```

- [ ] **Step 2: Run OCR route test to verify RED**

Run: `pnpm exec jest __tests__/api/v1/graves/ocr.test.ts --runInBand`

Expected: FAIL because route module does not exist.

- [ ] **Step 3: Implement route**

Accept multipart `file` or JSON `{ gravePhotoId }`, rejecting requests supplying neither or both. For `gravePhotoId`, query `grave_photos` joined/scoped through its `grave_record` and family ownership before downloading/read access. For uploaded file, validate MIME and byte length before provider call. Apply rate limit; resolve only configured family provider; return provider text plus `extractGraveDetails(rawText)`. Do not insert/update `grave_records`, `persons`, `grave_photos`, or storage.

- [ ] **Step 4: Run OCR route test to verify GREEN**

Run: `pnpm exec jest __tests__/api/v1/graves/ocr.test.ts --runInBand`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add app/api/v1/graves/ocr/route.ts __tests__/api/v1/graves/ocr.test.ts
git commit -m "feat: add family-scoped grave marker OCR draft API"
```

### Task 6: Build accessible OCR review UI and settings integration

**Files:**
- Create: `components/GraveOcrDialog.tsx`
- Modify: `components/GraveSection.tsx`
- Modify: `app/dashboard/settings/page.tsx`
- Create: `components/OcrSettings.tsx`
- Modify: `messages/vi.json`
- Modify: `messages/en.json`
- Modify: `messages/zh.json`
- Test: `__tests__/components/GraveOcrDialog.test.tsx`

**Consumes:** config API and OCR route output from Tasks 4-5; existing authenticated grave update API.

**Produces:** Admin OCR provider settings and an accessible review dialog that applies only user-confirmed fields through existing grave update flow.

- [ ] **Step 1: Write failing dialog behavior tests**

Test that the dialog has `role="dialog"`, validates file before submit, renders raw text and editable suggestions after OCR success, and calls provided `onApply(draft)` only after the user clicks the apply button.

- [ ] **Step 2: Run UI test to verify RED**

Run: `pnpm exec jest __tests__/components/GraveOcrDialog.test.tsx --runInBand`

Expected: FAIL because `GraveOcrDialog` does not exist.

- [ ] **Step 3: Implement `GraveOcrDialog`**

Use client component state. Include focusable close button with translated aria-label, Escape close, `role="dialog"`, `aria-modal="true"`, labeled input controls, loading/error states and a review form. Use `useTranslations("graveOcr")`; do not hardcode copy. The component calls `onApply` with only edited structured fields; it never writes directly.

- [ ] **Step 4: Integrate action and settings**

In `GraveSection`, show the OCR action only for admin/editor. Parent data layer owns the authenticated existing grave update call passed as `onApply`. Add `OcrSettings` to settings page for admin; it configures provider/key through `/api/v1/ocr/config` and never renders previously saved keys.

Add identical `graveOcr` key shape in all locale files, including `scan`, `config`, `provider`, `rawText`, `apply`, `cancel`, `processing`, `notConfigured`, and field labels.

- [ ] **Step 5: Run UI tests and lint to verify GREEN**

Run:

```bash
pnpm exec jest __tests__/components/GraveOcrDialog.test.tsx --runInBand
pnpm lint
```

Expected: PASS and zero lint warnings.

- [ ] **Step 6: Commit**

```bash
git add components/GraveOcrDialog.tsx components/GraveSection.tsx components/OcrSettings.tsx app/dashboard/settings/page.tsx messages/vi.json messages/en.json messages/zh.json __tests__/components/GraveOcrDialog.test.tsx
git commit -m "feat: add grave marker OCR review and settings UI"
```

### Task 7: Production verification and documentation

**Files:**
- Modify: `.env.production.example`
- Modify: `docs/DEPLOYMENT.md`
- Modify: `docs/PHASE_2C_SHIP_PRODUCTION_AND_FEATURES_PLAN.md`

**Consumes:** Completed Tasks 1-6.

**Produces:** Deployable, documented OCR configuration and verified quality gates.

- [ ] **Step 1: Document OCR configuration**

Add `OCR_CONFIG_SECRET` guidance only if it differs from existing `AI_CONFIG_SECRET`; otherwise explicitly document reuse of `AI_CONFIG_SECRET`. Document Google Vision key setting via dashboard, Tesseract runtime package requirement, privacy behavior, and no-cloud-fallback behavior. Mark C5 complete only after all checks pass.

- [ ] **Step 2: Run migration/schema validation**

Run:

```bash
cd apps/api && DATABASE_URL='postgresql://giapha:ci@localhost:5432/giapha_os' DIRECT_URL='postgresql://giapha:ci@localhost:5432/giapha_os' npx prisma validate
```

Expected: `The schema ... is valid`.

- [ ] **Step 3: Run complete quality gates**

Run:

```bash
pnpm lint
pnpm exec tsc --noEmit
pnpm test
pnpm build
pnpm audit --audit-level=high
```

Expected: all commands exit 0; record any audit exceptions only if pre-existing and documented.

- [ ] **Step 4: Commit documentation**

```bash
git add .env.production.example docs/DEPLOYMENT.md docs/PHASE_2C_SHIP_PRODUCTION_AND_FEATURES_PLAN.md
git commit -m "docs: document grave marker OCR deployment"
```

- [ ] **Step 5: Manual production smoke-test checklist**

1. Log in as admin; configure Tesseract and confirm no key is requested.
2. Configure Google Vision; refresh settings and confirm only a masked key hint is returned.
3. As editor, OCR an owned grave image and review the returned draft.
4. Confirm Tesseract failure reports an error and does not invoke Google Vision.
5. Edit one draft field and apply; verify only approved fields change in the existing grave record.
6. As member, verify OCR action and configuration are unavailable; direct API requests return 403.

---

## Plan Self-Review

- **Spec coverage:** Tasks 1/4 implement family configuration and encryption; Tasks 2/3 implement both providers and extraction; Task 5 enforces authorization, input validation, rate limit, no-persistence rule; Task 6 implements review-before-apply UI; Task 7 documents Docker/deployment and verifies all gates.
- **Placeholder scan:** No TBD/TODO/later markers; each code task declares exact files, contracts, test behavior and commands.
- **Type consistency:** `OcrProvider`, `OcrResult`, `GraveOcrDraft`, `getFamilyOcrProvider`, config API and OCR route names are used consistently across tasks.
