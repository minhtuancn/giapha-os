# Spec 3: Feature Delivery — OCR, Calendar/Tử Vi, AI Relationship

## Mục tiêu

Giao 3 tính năng độc lập, mỗi cái testable riêng, không đổi schema business
đang dùng và không conflict với Spec 2 (loại Supabase runtime):

1. **C5 Grave Marker OCR** — quét ảnh bia mộ → raw text + draft có cấu trúc;
   user duyệt rồi mới apply vào `GraveRecord` hiện có.
2. **Calendar / Tử Vi (Chọn Ngày Tốt)** — module tính toán real-time, không
   bảng mới, tái dùng `lib/tuvi` constants/helpers.
3. **C4 AI Relationship Suggest** — chọn 2 person → tính quan hệ kinship chuẩn
   → AI viết giải thích tự nhiên (Việt).

Mỗi feature là unit đóng gói riêng, tenant-scoped (family), có i18n (vi/en/zh),
unit test + E2E tối thiểu. Không tự động ghi DB ngoài luồng apply rõ ràng của user.

## Nguyên tắc chung

- **Tenant isolation:** mọi API family-scoped; verify ownership trước OCR/AI.
- **No auto-write:** OCR/AI chỉ suggest; persist chỉ qua endpoint update hiện có do user confirm.
- **No Supabase:** tất cả query dùng `getDb()`/Prisma adapter (theo Spec 2).
- **No new DB tables** cho Calendar (tính real-time); OCR/AI dùng config table
  hoặc cột đã có — không migrate schema mới.
- **i18n:** mọi string UI mới thêm vào `messages/{vi,en,zh}.json`.
- **Provider abstraction:** cloud OCR/AI là lựa chọn rõ của admin, secret encrypt
  AES-256-GCM (tái dùng `utils/encryption.ts`), không expose raw, không implicit fallback.
- **Tests:** unit cho logic thuần; API test auth/ownership/error; provider/AI mock,
  không gọi live service trong CI.

---

## 1. C5 — Grave Marker OCR

### Thay đổi so với design gốc (`2026-07-16-c5-grave-marker-ocr-design.md`)

- Provider resolver, extract, API, UI giữ nguyên contract.
- Chuyển `getOcrProvider`/config query sang `getDb()` adapter (không Supabase).
- Config lưu vào `system_settings` (key-value đã có) hoặc cột `family_settings`
  (per-family) — **không tạo bảng mới**. Chọn `family_settings` để tenant-scoped.
- Storage read ảnh dùng `getStorage()` provider (Spec 2); không nối Supabase URL.

### API

- `GET/PUT /api/v1/ocr/config` — admin-only, family-scoped. GET trả status + key
  hint, không raw secret. PUT lưu `provider`, encrypted cloud key (khi chọn cloud).
- `POST /api/v1/graves/ocr` — admin/editor, family-scoped, rate-limited. Input:
  upload hoặc `gravePhotoId` thuộc family. Validate MIME/size/ownership. Output:
  `{ rawText, confidence?, suggested: { fullName?, birthDate?, deathDate?, cemetery?, section?, plot? } }`.
  **Không ghi** `graves`/`persons`/storage. Persist chỉ qua update `GraveRecord` hiện có.

### Files

| File | Purpose |
|---|---|
| `lib/ocr/types.ts` | `OcrProvider`, `OcrResult`, `GraveOcrDraft` |
| `lib/ocr/getOcrProvider.ts` | Resolve từ `family_settings` |
| `lib/ocr/extractGraveDetails.ts` | Parse text VN → draft |
| `lib/ocr/providers/google-vision.ts` | Cloud OCR (opt-in) |
| `lib/ocr/providers/tesseract.ts` | Self-hosted |
| `app/api/v1/ocr/config/route.ts` | GET/PUT config |
| `app/api/v1/graves/ocr/route.ts` | POST OCR |
| `app/dashboard/graves/[id]/page.tsx` (+) | Nút OCR + draft form |
| `__tests__/lib/ocr/*` | extract + resolver unit |
| `__tests__/api/v1/graves/ocr.test.ts` | auth/ownership/error/valid |
| `messages/{vi,en,zh}.json` | `graveOcr` keys |

### Tests

- Unit: parse tên/ngày sinh/ngày mất/vị trí từ text VN; resolver chọn provider.
- API: 401/403/400 missing config/404 unauthorized photo/invalid MIME/valid draft.
- Provider adapter mock; no live OCR trong CI.
- Docker: Tesseract VN pack có trong runtime image khi bật self-hosted OCR.

---

## 2. Calendar / Tử Vi (Chọn Ngày Tốt)

### Thay đổi so với design gốc (`2026-06-02-auspicious-calendar-design.md`)

- Giữ nguyên thuật toán (Lục Diệu, 12 Trực, Tam hợp/Lục hợp/Tứ hành xung,
  Ngũ Hành nạp âm).
- **Tái dùng** `lib/tuvi/constants` (`THIEN_CAN`, `DIA_CHI`),
  `lib/tuvi/amduong` (`nguHanhNapAm`, `nguHanh`, `sinhKhac`, `canChiNgay`,
  `ngayThangNamCanChi`, `dichCung`). Không duplicate hằng số.
- Không bảng mới. Tất cả tính real-time.

### Cấu trúc

```
lib/calendar/auspicious/
├── index.ts
├── types.ts
├── gioHoangDao.ts       # A. Giờ Hoàng Đạo/Hắc Đạo (Lục Diệu)
├── ngayTot.ts           # B. Đánh giá ngày theo 12 Trực
└── tuoiNguHanh.ts       # C+D. Tuổi hợp/xung + Ngũ Hành (reuse lib/tuvi)
```

- API (GET, public hoặc member-scoped tùy route):
  - `/api/v1/calendar/hoang-dao?date=`
  - `/api/v1/calendar/ngay-tot?date=&event=`
  - `/api/v1/calendar/tuoi-hop?chi1=&chi2=`
  - `/api/v1/calendar/ngu-hanh?nam1=&nam2=`
- UI: `app/dashboard/calendar/page.tsx` — lịch tháng + popup chi tiết + tab
  tuổi hợp/ngũ hành. Tích hợp tuổi hợp khi xem member.

### Files

| File | Purpose |
|---|---|
| `lib/calendar/auspicious/{index,types,gioHoangDao,ngayTot,tuoiNguHanh}.ts` | Logic |
| `app/api/v1/calendar/{hoang-dao,ngay-tot,tuoi-hop,ngu-hanh}/route.ts` | GET endpoints |
| `components/calendar/{GioHoangDao,NgayTotCalendar,TuoiHopPanel,NguHanhPanel}.tsx` | UI |
| `app/dashboard/calendar/page.tsx` | Dashboard page |
| `__tests__/lib/calendar/auspicious/*` | Unit thuật toán |
| `messages/{vi,en,zh}.json` | `calendar` keys |

### Tests

- Unit: Lục Diệu cho mỗi can ngày; 12 Trực mapping; tam hợp/lục hợp/tứ hành
  xung; nạp âm + sinh/khắc. So sánh với giá trị known (vd 2026-06-02 Canh Thân).
- API: param hợp lệ/ thiếu/ sai định dạng → 200 / 400 đúng.

---

## 3. C4 — AI Relationship Suggest

### Thay đổi so với design gốc (`2026-07-16-c4-ai-relationship-suggest-design.md`)

- API/UI giữ nguyên contract.
- Tái dùng `utils/bot/aiClient.ts` (`callAI`, `getFamilyAIConfig` từ C1),
  `utils/kinshipHelpers.ts`, `utils/encryption.ts`, `utils/bot/rateLimiter.ts`.
- Config AI lấy từ `family_settings` (đã có, tenant-scoped) — không bảng mới.

### API

- `POST /api/v1/ai/suggest-relationship` — admin/editor, family-scoped.
  Body `{ personAId, personBId }`. Logic: validate → fetch 2 persons (family-scoped,
  404 nếu wrong family) → compute kinship canonical → build prompt → `callAI()`
  với `getFamilyAIConfig(familyId)` → `{ relationship, explanation }`.

### Files

| File | Purpose |
|---|---|
| `app/api/v1/ai/suggest-relationship/route.ts` | POST endpoint |
| `app/dashboard/ai-relationship/page.tsx` | UI page |
| `__tests__/api/v1/ai/suggest-relationship.test.ts` | API tests |
| `messages/{vi,en,zh}.json` | `aiRelationship` keys |

### Tests

- API: 401/403/400 missing IDs/no family/404 person/400 AI not configured/200.
- Kinship: verify `utils/kinshipHelpers.ts` path cho sibling/parent/grandparent.

---

## Thứ tự triển khai (độc lập, merge theo từng feature)

1. **Calendar/Tử Vi** trước — pure logic, không external dep, risk thấp nhất.
   Viết `lib/calendar/auspicious/*`, API GET, UI, unit tests.
2. **C4 AI Relationship** — reuse infra C1 đã có; cần family AI config.
3. **C5 OCR** — nặng nhất (provider, storage, config, Docker image). Cuối cùng.

Mỗi feature: lint → tsc → unit → build → E2E tối thiểu → merge riêng.

## Acceptance criteria

- Calendar: 4 API GET trả đúng; unit coverage thuật toán vs known values;
  dashboard render; không bảng mới; reuse `lib/tuvi`.
- C4: suggest endpoint family-scoped, auth guard đúng, kinship calc verified,
  AI mock test pass; config từ `family_settings`.
- C5: OCR config + POST endpoint, provider abstraction, extract parse VN text,
  no auto-write, storage qua provider, secret encrypted, Docker Tesseract pack;
  provider/AI mock trong CI.
- Cả 3: i18n đủ vi/en/zh; `pnpm lint`, `tsc --noEmit`, targeted Jest, build pass;
  không import `@supabase/*` (Spec 2 contract).
- Không migration schema mới cho cả 3 feature.

## Files dự kiến (tổng hợp)

| Nhóm | Files |
|---|---|
| Calendar | `lib/calendar/auspicious/*`, `app/api/v1/calendar/*`, `components/calendar/*`, `app/dashboard/calendar/page.tsx`, `__tests__/lib/calendar/*` |
| C4 | `app/api/v1/ai/suggest-relationship/route.ts`, `app/dashboard/ai-relationship/page.tsx`, `__tests__/api/v1/ai/*` |
| C5 | `lib/ocr/*`, `app/api/v1/ocr/config/route.ts`, `app/api/v1/graves/ocr/route.ts`, grave detail page (+), `__tests__/lib/ocr/*`, `__tests__/api/v1/graves/ocr.test.ts` |
| i18n | `messages/{vi,en,zh}.json` (keys: `calendar`, `aiRelationship`, `graveOcr`) |
| Config | `family_settings` usage (no migration); Dockerfile Tesseract pack cho C5 |
