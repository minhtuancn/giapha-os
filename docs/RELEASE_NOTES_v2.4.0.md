# Gia Phả OS v2.4.0 — Release Notes

**Release Date:** 2026-07-17
**Previous:** v2.3.0

---

## Tổng quan

v2.4.0 hoàn thiện C5 Grave Marker OCR và đưa các cải tiến production, tenant isolation cùng dependency security vào một bản phát hành tương thích ngược. Ứng dụng tiếp tục hỗ trợ cả Cloud (Vercel + Supabase) và Self-hosted (Docker + Prisma).

## Điểm nổi bật

### Grave Marker OCR (C5)

- Trích xuất tên, ngày sinh/mất và vị trí từ ảnh bia mộ.
- Hỗ trợ Google Vision theo từng gia phả và Tesseract cục bộ fail-closed.
- API key Google Vision được mã hóa khi lưu và không xuất hiện trong API đọc cấu hình hoặc lỗi provider.
- Chỉ admin/editor của gia phả phù hợp được OCR ảnh đã lưu hoặc ảnh tải lên.
- Ảnh tải lên và ảnh đã lưu được kiểm tra MIME, magic bytes, kích thước; tải xuống có giới hạn bộ nhớ.
- Kết quả OCR không tự ghi dữ liệu. Người dùng xem, chỉnh sửa và xác nhận từng thay đổi.

### Production và dữ liệu

- Refresh token hash/rotation/revocation cho self-hosted Prisma.
- JSON import bị giới hạn theo gia phả, remap quan hệ an toàn và xử lý đúng `birth_order_int`.
- Batch photo upload kiểm tra role, thành viên gia phả và người được gán ảnh.
- Cập nhật CI/CD, Docker/Caddy, backup/restore và runbook deploy.

### Bảo mật dependency

- Nâng Fastify ecosystem, bcrypt và AWS S3 SDK.
- Áp dụng các bản vá transitive `picomatch@4.0.4`, `form-data@4.0.6` và `ws@8.21.0` bằng pnpm overrides.
- `pnpm audit` tại thời điểm release: **0 critical, 0 high**. Các advisory moderate/low còn lại là dependency upstream và cần được xem lại trong chu kỳ cập nhật kế tiếp.

## Compatibility và upgrade

- Không có breaking change public API.
- Self-hosted cần áp dụng migration refresh token đi kèm; container khởi động đã giữ cơ chế Prisma schema sync hiện có.
- Để dùng Google Vision OCR, admin cấu hình provider trong Settings và cung cấp API key. Không có cấu hình hợp lệ thì OCR fail-closed.
- Tesseract cục bộ cần image Docker v2.4.0 để có worker/core/ngôn ngữ tiếng Việt đã được bake sẵn.

## Xác minh release

- `pnpm lint`
- `pnpm exec tsc --noEmit`
- `pnpm exec jest --runInBand` — 72 suites / 830 tests pass
- `pnpm build`
