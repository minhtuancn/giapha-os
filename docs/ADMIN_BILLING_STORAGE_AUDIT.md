# Báo cáo Kiểm tra Quản trị, Thuê bao, Thanh toán, Responsive & Lưu trữ

> Ngày: 2026-08-16 — Production: https://giapha.go7s.net
> Kiểm chứng bằng browser thật (Chromium headless, đăng nhập vietkeynet@gmail.com)

## 1. Super Admin — ✅ HOẠT ĐỘNG
- Tài khoản vietkeynet@gmail.com có `profiles.role = admin` (getIsAdmin() → true).
- Các trang admin render không lỗi (0 pageerror): /admin, /admin/users, /admin/subscriptions,
  /admin/system-settings, /admin/families, /admin/admin-units, /admin/analytics, ...
- /admin ở viewport 375px: scrollWidth == clientWidth (không tràn ngang).

## 2. Quản lý User — ✅ CÓ
- app/admin/users (UsersTableClient + CreateUserForm + actions.ts).

## 3. Quản lý Thuê bao / Gói — ⚠️ MỘT PHẦN (chưa hoàn thiện)
- app/admin/subscriptions + components/SubscriptionManager.
- Model `Subscription`: plan (free/pro), ai_requests_limit/used, reset_history, expires_at, is_active.
- **THIẾU: gán gia phả theo gói** — bảng subscriptions KHÔNG có `family_id`; plan thực tế đang
  nằm ở `family_settings.setting_key='plan_tier'` (lib/plan/limits.ts), tách rời khỏi subscriptions.
- SubscriptionManager hiện chỉ HIỂN THỊ (danh sách gói + giá + "liên hệ nâng cấp"), không có nút
  sửa plan / gán gia phả.

## 4. Thanh toán Việt Nam / Trung Quốc — ❌ CHƯA CÓ
- Không có route payment/checkout/webhook. Không tích hợp VNPay, MoMo, ZaloPay, Alipay, WeChat Pay.
- Cần: tài khoản merchant + key của từng cổng → sau đó xây luồng thanh toán + webhook xác nhận.

## 5. Responsive — ✅ VỀ CƠ BẢN TỐT
- Admin: /admin mobile không tràn. Các trang đã kiểm trước: dashboard cá nhân, dashboard gia phả,
  cây phả hệ (4 view), timeline, member detail — không lỗi, không tràn.
- Đề xuất rà thêm: /families, /families/new, /dashboard/members, /admin/admin-units trên 360px.

## 6. Lưu trữ MinIO S3 — ✅ HẠ TẦNG SẴN SÀNG (cần test E2E)
- Container minio healthy (4 ngày). STORAGE_PROVIDER=minio, MINIO_ENDPOINT=minio,
  MINIO_PUBLIC_URL=https://giapha.go7s.net/storage.
- app/api/v1/upload + lib/storage/minio.ts (putObject) tồn tại.
- Hiện DB chưa có avatar_url nào (chưa ai upload) → chưa test tải 1 object qua proxy /storage.

## Đề xuất thứ tự triển khai (ưu tiên cao → thấp)
1. Gắn `family_id` vào subscriptions + giao diện admin sửa plan/gán gia phả (thống nhất 2 nguồn plan).
2. Trang Giá/Pricing công khai + luồng nâng cấp (chọn gói → thanh toán → webhook kích hoạt).
3. Tích hợp thanh toán VN (VNPay/MoMo trước) + CN (Alipay/WeChat) — cần merchant keys của bạn.
4. Test E2E MinIO (upload avatar + fetch qua /storage).
5. Rà responsive chi tiết từng trang ở 360px/768px/1280px.

## Brainstorm tính năng (mạng xã hội dòng họ)
- Bảng tin đăng bài + bình luận (stories đã có bảng, thêm UI feed tương tác).
- Album ảnh theo sự kiện + nhận diện khuôn mặt gợi ý gắn tên.
- Bản đồ mộ 3D/panorama + dẫn đường GPS đến mộ.
- Nhắc giỗ tự động qua Telegram/Zalo/email (đã có cron reminders).
- Cây phả hệ nhúng công khai (iframe) + mã QR truy cập nhanh.
- Xuất sách gia phả (PDF) theo chi đã có — thêm bìa tùy biến + ảnh thành viên.
