# Triển khai trên Coolify

Toàn bộ hệ thống (ứng dụng, PostgreSQL, Redis, MinIO, cron, sao lưu) nằm trong một file: [`docker-compose.coolify.yml`](../docker-compose.coolify.yml). Đây cũng là cấu hình production đang dùng.

Cần có: Coolify v4, một tên miền trỏ về máy chủ, khoảng 4 GB RAM.

## 1. Tạo dịch vụ

1. Trong Coolify: **Projects** → chọn dự án → **New Resource** → **Docker Compose Empty**.
2. Dán nội dung `docker-compose.coolify.yml`.
3. Thay `https://giapha.go7s.net` bằng địa chỉ của bạn ở ba biến `NEXT_PUBLIC_SITE_URL`, `API_CORS_ALLOWED_ORIGINS`, `MINIO_PUBLIC_URL`. Giữ đuôi `/storage` ở `MINIO_PUBLIC_URL`.
4. Lưu. Coolify tự sinh mọi biến `SERVICE_PASSWORD_*`; không tự điền và không đổi về sau.

Các khóa Resend, Telegram, Zalo, Firebase, VNPay là tùy chọn, đặt trong **Environment Variables**. Xem [OPERATIONS.md](OPERATIONS.md) mục 6.

## 2. Tên miền

Proxy cần hai đường, vì ảnh được MinIO phục vụ trực tiếp:

| Đường dẫn | Chuyển đến |
|---|---|
| `/storage/*` | container `minio`, cổng 9000, **bỏ** tiền tố `/storage` |
| còn lại | container `app`, cổng 3000 |

Production khai báo hai đường này trong một file ở `/data/coolify/proxy/dynamic/`. File ghi tên container (`app-<mã dịch vụ>`), nên tạo lại dịch vụ thì phải sửa mã trong file.

## 3. Khởi động lần đầu

1. Bấm **Deploy**. Ứng dụng tự tạo bảng khi khởi động.
2. Mở `/api/health/ready`: phải trả `"status":"ready"`.
3. Đăng ký tài khoản **ngay**: người đăng ký đầu tiên là quản trị hệ thống.
4. Tải lên một ảnh đại diện. Nếu ảnh không hiện, xem lại đường `/storage` ở bước 2.

## 4. Cập nhật

1. Chờ GitHub Actions "Docker Build" xong trên `main`.
2. Sao lưu: `docker exec backup-<mã dịch vụ> sh /run.sh`. Phải thấy `backup ok`.
3. Đổi `image` của `app` thành `ghcr.io/minhtuancn/giapha-os:sha-<commit đầy đủ>` rồi khởi động lại dịch vụ. Sửa cả `docker-compose.coolify.yml` trong repo cho khớp.
4. Kiểm tra `/api/health/ready`.

Container không khởi động vì "data loss": xem [OPERATIONS.md](OPERATIONS.md) mục 3.

## 5. Sao lưu và phục hồi

Container `backup` chạy lúc 19:17 UTC mỗi ngày, giữ 30 bản ở `/data/backups/giapha-os/daily`. Cách phục hồi: [OPERATIONS.md](OPERATIONS.md) mục 5.
