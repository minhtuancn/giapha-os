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

Production chạy bằng Coolify trên `10.20.10.100` (quyết định ngày 2026-12-27). Tài liệu cũ còn mô tả bản PM2 trên `10.20.10.103:3200`: kiểm tra trên máy chủ xem nó còn chạy không, và chỉ tắt sau khi bản Coolify đã ổn định.
