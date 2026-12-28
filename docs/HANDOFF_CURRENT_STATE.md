# Bàn giao hiện trạng

Cập nhật 2026-12-28 — phiên bản 2.10.0.

- Hiện trạng và lỗi đã sửa: [reports/2026-12-26-project-audit.md](reports/2026-12-26-project-audit.md)
- Việc tiếp theo: [ROADMAP.md](ROADMAP.md), bắt đầu từ giai đoạn 1
- Triển khai, sao lưu, xử lý sự cố: [OPERATIONS.md](OPERATIONS.md)

## Quy tắc khi sửa mã

1. API của dòng họ luôn dùng `getDb(tenantScope(auth))`, trang server dùng `getActiveFamilyDb()`. `getDb()` không tham số nhìn thấy **mọi** dòng họ.
2. Kiểm tra quyền bằng hàm trong `utils/api/permissions.ts` và `utils/auth/family-access.ts`, không so sánh chuỗi vai trò.
3. Không đọc danh tính từ header `x-user-*` trong API; dùng `verifyAuth`.
4. Bảng mới thuộc dòng họ phải khai báo trong `lib/db/tenant-scope.ts`.
5. Đổi dòng họ bằng `selectFamily()`, không ghi thẳng `localStorage`.
6. Phía trình duyệt gọi API bằng `apiClient` hoặc `utils/api/fetch.ts` để có token.
7. Cột mới phải có trong `apps/api/prisma/schema.prisma`, `docs/schema.sql` và một file migration.

## Hạ tầng

Production chạy bản 2.10.0 từ 2026-12-27, cập nhật gần nhất 2026-12-28, trên Coolify `10.20.10.100`: dự án GiaPhaOS, dịch vụ `giapha-os`, mã `kyq3nw6wgj18iwhpws6jbard`.

- Cấu hình: `docker-compose.coolify.yml`. Coolify giữ bản riêng và tự sinh mọi mật khẩu.
- Tên miền: Nginx Proxy Manager → Traefik, theo file `/data/coolify/proxy/dynamic/giapha.yaml`. File này ghi tên container, nên tạo lại dịch vụ thì phải sửa mã trong đó.
- Dữ liệu: phục hồi từ bản sao lưu 2026-08-18 (57 thành viên, 3 tài khoản). Dịch vụ cũ cùng volume không còn, và chưa tìm thấy bản sao lưu nào mới hơn. Máy `10.20.10.103` cũng không còn.
- Sao lưu: container `backup` chạy 19:17 UTC (02:17 giờ Việt Nam) mỗi ngày, giữ 30 bản gần nhất ở `/data/backups/giapha-os/daily`. Container `backup-copy` chép chúng mỗi giờ sang bucket `giapha-backups` trên RustFS `10.20.10.142`; log phải có `copy ok` kèm tên hai tệp mới nhất. RustFS cùng máy vật lý node100 với Coolify, nên hỏng cả node100 thì mất cả hai. Một bản chép tay `20261228_112630` có ở `/mnt/shared500/backup/giapha-os` (LXC147, VM210), cũng trên node100. Lần chạy tự động đầu tiên, ngày 2026-12-27, đã thành công. Phục hồi bằng `scripts/restore-coolify.sh` (OPERATIONS mục 5).
- Khóa RustFS: `BACKUP_S3_SECRET_KEY` nằm ở biến dùng chung của môi trường `production` trên Coolify; biến cùng tên của dịch vụ có giá trị `{{environment.BACKUP_S3_SECRET_KEY}}`. Đừng dùng công cụ MCP `coolify-manage_env` với biến này: phản hồi in ra giá trị thật.
- Chưa có khóa Resend, Telegram, Zalo, Firebase. Khi có, đặt trong phần Environment Variables của dịch vụ trên Coolify.
