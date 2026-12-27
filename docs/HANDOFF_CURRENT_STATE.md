# Bàn giao hiện trạng

Cập nhật 2026-12-26 — phiên bản 2.10.0 (chưa triển khai).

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

Production sẽ chạy bằng Coolify trên `10.20.10.100`. Kiểm tra ngày 2026-12-27:

- `https://giapha.go7s.net` trả lỗi 502. Dịch vụ `giapha-os`, container và volume của nó không còn trên Coolify; lần khởi động cuối có trong nhật ký là 2026-10-09.
- Máy `10.20.10.103` (bản PM2) không trả lời và không có trong danh sách máy ảo.
- Bản sao lưu duy nhất tìm thấy: `/data/backups/giapha-os/giapha_os_20260818_174243.dump` trên `10.20.10.100`, có 57 thành viên và 3 tài khoản. Không có ảnh nào được tham chiếu trong bản này.
- Bản 2.10.0 đã nâng cấp thành công trên bản sao của file đó. Cả cụm thử (không có MinIO) dùng khoảng 180 MB RAM.
- Cấu hình proxy `giapha.yaml` vẫn trỏ tới tên container cũ; dịch vụ mới có mã khác nên phải sửa file này.
