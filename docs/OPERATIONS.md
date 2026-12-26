# Vận hành Gia Phả OS

Hướng dẫn cho người triển khai bản tự host (Docker/Coolify). Cập nhật 2026-12-26.

## 1. Việc phải làm ngay

1. **Đổi hai mật khẩu đã lộ**: tài khoản quản trị production và PostgreSQL production. Cả hai từng nằm trong tài liệu của repo. Bản hiện tại đã xóa, nhưng lịch sử git vẫn còn, nên chỉ đổi mật khẩu mới an toàn.
2. **Thu hồi token trong URL `origin`** của máy dev. Kế hoạch ngày 2026-09-27 ghi nhận token này đã lộ.
3. **Đăng ký lại webhook Telegram** cho từng chi. Bot cũ vẫn chạy nhưng chưa có mã bí mật, nên người khác giả được tin nhắn Telegram gửi tới.

## 2. Nâng cấp lên 2.10.0

1. Sao lưu: `scripts/backup.sh` (cần `.env` và lệnh `mc`), hoặc chỉ database: `scripts/backup.sh --db-only`.
2. Kiểm tra file sao lưu có dung lượng khác 0 và được chép ra khỏi máy chủ.
3. Chạy migration trước khi đổi image. File này chỉ thêm cột/bảng, chạy lại nhiều lần được:
   ```bash
   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f docs/migrations/v2.9.0_schema_alignment.sql
   ```
   `prisma db push` lúc container khởi động cũng thêm được cột, nhưng **không** gán dòng họ cho sự kiện và lời mời cũ. Phần đó chỉ có trong file SQL.
4. Build, đẩy và chạy image như mục Deployment trong `CLAUDE.md`.
5. Kiểm tra sau triển khai:
   - `/api/health/live` và `/api/health/ready` trả 200.
   - Đăng nhập, mở Thành viên, thêm rồi xóa một sự kiện.
   - Tài khoản thường không vào được `/admin`.

**Quay lui:** chạy lại image cũ. Lưu ý image cũ dùng `--accept-data-loss` nên sẽ xóa các cột mới khi khởi động. Nếu cần giữ dữ liệu đó, hãy phục hồi từ bản sao lưu.

## 3. Container không khởi động vì "data loss"

Từ 2.10.0, container không tự xóa cột hoặc bảng. Nếu `schema.prisma` thiếu một cột đang có trong database, container dừng và ghi rõ tên cột.

1. Đọc log để biết cột hoặc bảng nào sẽ mất.
2. Nếu cột còn dùng: thêm lại vào `apps/api/prisma/schema.prisma`. Đây là cách sửa đúng trong đa số trường hợp.
3. Nếu chắc chắn bỏ: sao lưu, đặt `DB_PUSH_ACCEPT_DATA_LOSS=true`, khởi động **một lần**, rồi gỡ biến này.

## 4. Phân quyền

| Vai trò | Lưu ở | Phạm vi |
|---|---|---|
| owner / admin / editor / member | `family_members.role` | Một dòng họ |
| super_admin / admin | `profiles.role` | Toàn hệ thống |

- `/admin/*`: chỉ super_admin.
- Cài đặt hệ thống, thông báo công khai, cấu hình nhắc nhở: quản trị hệ thống, vì chúng dùng chung cho mọi dòng họ.
- Chủ dòng họ quản lý thành viên, lời mời, sao lưu của dòng họ mình.

## 5. Phục hồi dữ liệu một dòng họ

Trang **Sao lưu & Phục hồi** thay thành viên và quan hệ của dòng họ đang chọn, trong một giao dịch: lỗi giữa chừng thì dữ liệu cũ giữ nguyên.

- Người không có trong file sẽ bị xóa, kèm ảnh, thông tin riêng và sự kiện của họ.
- Người có trong file giữ nguyên ảnh và sự kiện.
- File JSON **không** chứa ảnh, chi/nhánh, bài viết hay sự kiện tùy chỉnh. Nó không thay thế được bản sao lưu database.
- File JSON chứa số điện thoại, nghề nghiệp, nơi ở của thành viên. Hãy giữ kín.

## 6. Tác vụ định kỳ

`/api/cron/reminders` và `/api/cron/purge-families` cần `CRON_SECRET`. Lịch chạy ở `scripts/cron-jobs.sh`; kết quả nhắc nhở xem tại `/admin/reminder-logs`.

Hiện email nhắc gộp sự kiện của **mọi dòng họ** cho danh sách nhận chung. Nếu một máy chủ có nhiều dòng họ không liên quan, hãy tắt email nhắc cho tới khi xong giai đoạn 2 của [lộ trình](ROADMAP.md).
