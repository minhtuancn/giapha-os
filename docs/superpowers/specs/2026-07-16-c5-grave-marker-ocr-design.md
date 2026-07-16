# C5: Grave Marker OCR — Design Spec

**Date:** 2026-07-16  
**Scope:** OCR ảnh bia mộ thành bản nháp dữ liệu mộ/người, hỗ trợ Cloud Vision và Tesseract self-hosted.  
**Status:** Approved design; pending written-spec review.

## Goal

Admin hoặc Editor quét ảnh bia mộ để nhận văn bản OCR gốc và bản gợi ý có cấu trúc: họ tên, ngày/năm sinh, ngày/năm mất, nghĩa trang, khu và mộ phần. Hệ thống **không tự động cập nhật dữ liệu**; người dùng phải kiểm tra, chỉnh sửa và xác nhận trước khi dùng endpoint cập nhật hồ sơ mộ hiện có.

## User Flow

1. Admin cấu hình OCR provider cho gia đình tại Settings.
2. Admin/Editor mở chi tiết mộ, chọn ảnh mộ hiện có hoặc upload ảnh.
3. Chọn "Quét bia mộ bằng OCR".
4. API chạy provider đã cấu hình, trả raw text và draft có cấu trúc.
5. Người dùng kiểm tra/chỉnh sửa draft.
6. Người dùng bấm "Áp dụng vào hồ sơ mộ"; UI gọi endpoint cập nhật GraveRecord hiện có.

## Architecture

### Provider abstraction

```text
lib/ocr/
  types.ts                 # OcrProvider, OcrResult, GraveOcrDraft
  getOcrProvider.ts        # Resolve configured provider
  extractGraveDetails.ts   # Parse OCR text to structured draft
  providers/google-vision.ts
  providers/tesseract.ts
```

`OcrProvider` có một contract: nhận ảnh server-side và trả text OCR cùng confidence nếu provider hỗ trợ. Extraction dữ liệu mộ là module độc lập, dùng chung cho mọi provider.

### Supported providers

- `google-vision`: Cloud OCR chất lượng cao cho tiếng Việt/chữ khắc; credential được encrypt AES-256-GCM theo family.
- `tesseract`: Chạy self-hosted server-side với Vietnamese language pack; không gửi ảnh cho bên thứ ba.

Không tự động fallback từ Tesseract sang Cloud Vision. Việc gửi ảnh ra provider cloud phải là lựa chọn rõ ràng của admin để bảo vệ quyền riêng tư.

### Configuration API

`GET/PUT /api/v1/ocr/config`

- GET/PUT admin-only, family-scoped.
- Fields: `provider: "google-vision" | "tesseract"`, encrypted Cloud Vision key khi chọn provider cloud, `is_active`.
- GET chỉ trả trạng thái cấu hình và key hint, không trả raw secret.

### OCR API

`POST /api/v1/graves/ocr`

- Auth: admin/editor; family-scoped; rate limited.
- Input: ảnh upload hoặc `gravePhotoId` thuộc family hiện tại.
- Validate: MIME, file size, ownership.
- Output:

```ts
{
  rawText: string;
  confidence?: number;
  suggested: {
    fullName?: string;
    birthDate?: string;
    deathDate?: string;
    cemetery?: string;
    section?: string;
    plot?: string;
  };
}
```

- Không ghi `graves`, `persons` hoặc storage metadata. Persist chỉ xảy ra qua luồng update GraveRecord hiện có sau xác nhận của người dùng.

## UI

Tích hợp vào chi tiết mộ:

- Nút "Quét bia mộ bằng OCR".
- Chọn ảnh bia mộ hoặc upload ảnh.
- Hiển thị loading/error rõ ràng.
- Hiển thị raw OCR text và form draft có thể chỉnh sửa.
- Nút "Áp dụng vào hồ sơ mộ" dùng API update mộ hiện có.
- Chỉ admin/editor thấy action OCR; chỉ admin thấy cấu hình provider.

## Security and Privacy

- Cloud provider secret encrypt at rest with existing `utils/encryption.ts`.
- Không expose raw provider credential trong API/UI/logs.
- Xác minh ảnh/mộ thuộc family của caller trước OCR.
- Không implicit cloud fallback.
- Validate input type/size and rate limit OCR calls.
- OCR raw text is returned only to authorized caller; no automatic persistence.

## Tests

- Unit: provider resolver, parsing tên/ngày sinh/ngày mất/vị trí mộ from Vietnamese text.
- API: authentication/authorization, missing configuration, unauthorized grave photo, invalid MIME/size, provider failure, valid draft.
- UI: component-level state where practical; manual/e2e coverage for image input and applying reviewed draft.
- Provider adapters mocked in unit/API tests; no live OCR calls in CI.

## Dependencies and Deployment

- Google Vision dependency/config only enabled when provider selected.
- Tesseract Vietnamese language pack must be present in Docker runtime image when self-hosted OCR is enabled.
- Config is additive and must maintain Supabase/Prisma dual-mode parity.

## Out of Scope

- Automatic write-back to grave/person records.
- Automatic person creation or merge.
- OCR for full family tree documents or other archival documents.
- Automatic cloud fallback.
