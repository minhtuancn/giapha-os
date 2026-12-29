# Vận hành Gia Phả OS

Hướng dẫn cho người triển khai bản tự host (Docker/Coolify). Cập nhật 2026-12-26.

## 1. Việc phải làm ngay

1. **Đổi mật khẩu quản trị production đã lộ.** Nó từng nằm trong tài liệu của repo; lịch sử git vẫn còn, nên chỉ đổi mật khẩu mới an toàn. Mật khẩu PostgreSQL đã thay mới khi dựng lại máy chủ ngày 2026-12-27.
2. **Thu hồi token trong URL `origin`** của máy dev. Kế hoạch ngày 2026-09-27 ghi nhận token này đã lộ.
3. **Đăng ký lại webhook Telegram** cho từng chi. Bot cũ vẫn chạy nhưng chưa có mã bí mật, nên người khác giả được tin nhắn Telegram gửi tới.

## 2. Nâng cấp lên 2.10.0

1. Chạy `pnpm verify` trên máy build (mục 7). Chỉ đi tiếp khi mọi mục đều `ok`.
2. **Giữ lại image MinIO đang chạy** (mục 8), trước khi `docker compose pull` hoặc dọn image.
3. Sao lưu, rồi chép ra khỏi máy chủ:
   ```bash
   scripts/backup.sh --compose /data/coolify/services/<id>
   ```
   Bản cũ của script này bỏ sót kho ảnh `gallery` và `grave-photos`, nên đừng dựa vào bản sao lưu làm trước 2.10.0.
4. Build, đẩy và chạy image như mục Deployment trong `CLAUDE.md`. Khi khởi động trên database đã có dữ liệu, container tự chạy ba file trong `docs/migrations/` (`v2.9.0_schema_alignment.sql`, `v2.10.0_family_notifications.sql`, `v2.11.0_payment_orders.sql`) rồi đồng bộ schema. Các file này chạy lại nhiều lần được.
   Nếu triển khai không qua Docker, hãy tự chạy hai file bằng `psql -v ON_ERROR_STOP=1 -f` theo đúng thứ tự trên.
5. Kiểm tra sau triển khai:
   - `/api/health/live` và `/api/health/ready` trả 200.
   - Đăng nhập, mở Thành viên, thêm rồi xóa một sự kiện.
   - Tài khoản thường không vào được `/admin`.
   - Tải lên một ảnh đại diện, tải lại trang, ảnh vẫn hiện.
6. Mỗi dòng họ vào **Cài đặt** bật lại nhắc nhở. Cấu hình chung cũ chỉ được giữ khi máy chủ có đúng một dòng họ.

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
- Người đăng ký **đầu tiên** trên máy chủ mới là super_admin. Hãy đăng ký ngay sau khi cài.
- Cài đặt hệ thống, thông báo công khai, khóa Resend: quản trị hệ thống, vì chúng dùng chung cho mọi dòng họ.
- Chủ dòng họ quản lý thành viên, lời mời, nhắc nhở, sao lưu của dòng họ mình.
- Máy chủ cài trước 2.10.0 có thể chưa có super_admin. Kiểm tra và cấp quyền cho đúng người:
  ```sql
  UPDATE profiles SET role = 'super_admin' WHERE id = (SELECT id FROM auth_users WHERE email = '...');
  ```
  Người đó cần đăng nhập lại.

## 5. Phục hồi

**Production trên Coolify** (ghi đè toàn bộ dữ liệu hiện tại). Chép `scripts/restore-coolify.sh` lên máy chủ, rồi:

```bash
./restore-coolify.sh <mã dịch vụ>                    # liệt kê các bản sao lưu
./restore-coolify.sh <mã dịch vụ> 20261227_191700    # phục hồi một bản
```

Script hỏi xác nhận, dừng ứng dụng, sao lưu dữ liệu hiện tại, phục hồi cả database lẫn ảnh, rồi khởi động lại. Bản sao lưu hỏng hoặc database phục hồi lỗi thì dữ liệu hiện tại giữ nguyên. Muốn quay lại, phục hồi bản vừa được tạo.

**Máy chủ dùng Docker Compose** với bản sao lưu từ `scripts/backup.sh` (ghi đè toàn bộ dữ liệu hiện tại):

```bash
scripts/restore.sh --compose <thư mục compose> backups
```

Database phục hồi trong một giao dịch: lỗi thì dữ liệu cũ giữ nguyên. Thử với `--dry-run` trước.

**Một dòng họ:**

Trang **Sao lưu & Phục hồi** thay thành viên và quan hệ của dòng họ đang chọn, trong một giao dịch: lỗi giữa chừng thì dữ liệu cũ giữ nguyên.

- Người không có trong file sẽ bị xóa, kèm ảnh, thông tin riêng và sự kiện của họ.
- Người có trong file giữ nguyên ảnh và sự kiện.
- File JSON **không** chứa ảnh, chi/nhánh, bài viết hay sự kiện tùy chỉnh. Nó không thay thế được bản sao lưu database.
- File JSON chứa số điện thoại, nghề nghiệp, nơi ở của thành viên. Hãy giữ kín.

## 6. Tác vụ định kỳ

`/api/cron/reminders` và `/api/cron/purge-families` cần `CRON_SECRET`. Lịch chạy ở `scripts/cron-jobs.sh`; kết quả nhắc nhở xem tại `/admin/reminder-logs`.

Mỗi dòng họ có cấu hình nhắc nhở riêng và chỉ nhận sự kiện của mình. Một nhắc nhở đã gửi không gửi lại trong ngày; lần gửi lỗi được thử lại ở lần chạy sau.

| Kênh | Cần cấu hình |
|---|---|
| Email | Khóa Resend trong Cài đặt hoặc `RESEND_API_KEY`, và `RESEND_FROM_EMAIL` dùng tên miền đã xác minh với Resend |
| Telegram | Bot của từng chi |
| Thông báo đẩy | `FIREBASE_SERVICE_ACCOUNT`: khóa JSON của service account, viết trên một dòng |

Email lời mời gửi tự động khi có khóa Resend; nếu không, chép link như trước.

## 7. Kiểm thử trên máy

Dự án không dùng dịch vụ CI. Một lệnh chạy mọi thứ cần đạt trước khi phát hành:

```bash
pnpm verify
```

Lệnh này kiểm tra lint, bản dịch, `docs/schema.sql`, unit test, build (gồm kiểm tra kiểu), dựng database mới và chạy migration hai lần, test trên PostgreSQL thật, rồi test trình duyệt. Cần Docker (để dựng PostgreSQL và Redis tạm) hoặc `TEST_PG_URL` và `TEST_REDIS_URL` trỏ tới máy chủ thử. Lệnh tạo rồi xóa database `giapha_verify_test`, không đụng database khác.

Test trình duyệt cần Chromium: chạy `npx playwright install chromium` một lần, hoặc đặt `PLAYWRIGHT_CHROMIUM_PATH`. Muốn mở thêm từng trang bằng nhân của Firefox và Safari: `npx playwright install firefox webkit` rồi đặt `ALL_BROWSERS=1`, như GitHub Actions đang làm.

## 8. Image MinIO

MinIO đã gỡ `minio/minio` và `minio/mc` khỏi Docker Hub. `docker-compose.yml` nay dùng bản dựng lại của Chainguard, ghim theo digest.

Nếu máy chủ của bạn vẫn còn image cũ trong bộ nhớ đệm, hãy lưu nó lại trước khi nâng cấp, vì không tải lại được:

```bash
docker save minio/minio:latest | gzip > minio-image.tar.gz
```

Bản mới đọc được dữ liệu của bản cũ hay không **chưa được thử** với dữ liệu production. Hãy thử trên bản sao của volume trước. Muốn giữ image cũ, đặt trong `.env`:

```bash
MINIO_IMAGE=minio/minio:latest
```

Healthcheck mới gọi `bash` trong image. Nếu image cũ báo unhealthy, đổi `test` của service `minio` về `["CMD", "mc", "ready", "local"]`.

Coolify giữ cấu hình riêng, ghi lại trong `docker-compose.coolify.yml`. Sửa file đó thì phải chép sang Coolify.

Kho ảnh cho mở tệp khi có link nhưng không cho liệt kê. Máy chủ cài trước 2.10.0 dùng `mc anonymous set download`, cho người lạ liệt kê mọi tệp: chạy lại `minio-init` bản mới để sửa.
