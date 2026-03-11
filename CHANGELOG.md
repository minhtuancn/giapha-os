# Changelog

Tất cả thay đổi đáng chú ý của dự án sẽ được ghi nhận tại đây.

Định dạng dựa trên [Keep a Changelog](https://keepachangelog.com/vi/1.1.0/),
phiên bản tuân theo [Semantic Versioning](https://semver.org/lang/vi/).

## [1.7.0-rc.1] - 2026-03-11

### Bảo mật
- **Phân quyền export** — Chỉ admin/editor mới được xuất JSON gia phả
- **Content-Security-Policy** — Thêm CSP header vào tất cả responses
- **Fix filter injection** — Relationships: thay `.or()` string interpolation bằng 2 query `.eq()` riêng
- **Cảnh báo Zalo secret** — Log warning rõ ràng khi `ZALO_OA_SECRET` chưa cấu hình

### Sửa lỗi
- **Export BFS** — Spouse được đưa vào queue để duyệt con chung, giới hạn 10k node
- **Auth header export** — Dùng `apiClient` thay `fetch` thô để tự gắn Bearer token
- **URL memory leak** — `URL.revokeObjectURL` trong `finally` block
- **Bộ lọc "Ẩn nữ"** — Bỏ check tự reset `hideDau`/`hideRes` về false
- **Năm sinh validation** — Dùng `Number()` + validate range thay `parseInt()`

### Kiểm thử
- Thêm 20 test cases cho `treeHelpers.ts` — 100% pass
- Tổng: 238 tests (233 pass, 5 lỗi pre-existing trong DB mock và Email i18n)

---

## [1.7.0-beta.1] - 2026-03-10

### Thêm mới
- **Nhập ngày âm lịch** cho ngày sinh và ngày mất (#13)
- **Trang tra cứu danh xưng công khai** không cần đăng nhập (#31)
- **Liên kết người dùng với thành viên** gia phả, gốc hiển thị mặc định (#21)
- **Export nhánh gia phả** dạng JSON — hỗ trợ export tất cả hoặc subtree (#14)
- **Nhãn thế hệ (Đời X)** hiển thị bên trái sơ đồ cây (#25)
- **Auto xoay dọc tên** cho thế hệ >= 4 trong chế độ tối giản (#30)
- **API endpoint** `/api/v1/export`, `/api/v1/me`, `/api/v1/persons`, `/api/v1/persons/[id]`
- **Cải thiện nhóm gia đình** — hiển thị vợ/chồng trong group header (#19)
- **Cải thiện diễn giải quan hệ** — thêm mô tả đường đi chi tiết (#2)

### Sửa lỗi
- **Sắp xếp vợ cả/vợ thứ** — PATCH marriage_order qua API (#26)
- **Tên dài bị cắt** trong sơ đồ cây — tăng width card, line-clamp-3 (#20)
- **Danh xưng sai** cho con cháu bàng hệ — luôn dùng "Cháu" (#15, #29)
- **Ẩn nữ** tự động ẩn luôn dâu rể để chỉ hiện nam (đinh) (#12)
- **Default sort** danh sách thành viên theo thế hệ thay vì ngày cập nhật (#3)
- **Auto-fill generation** (+1 từ cha) khi thêm con (#11)
- **Mindmap** đã sort thống nhất với sơ đồ cây (birth_order, birth_year) (#28)

### Bảo mật
- Đồng bộ Prisma schema với Supabase DB thực tế (UUID, field names, table mappings)
- PrismaClient singleton pattern tránh connection pool exhaustion
- 10+ lỗ hổng bảo mật được vá (XSS, injection, race condition)
- JWT validation trong middleware và route guards

### Hạ tầng
- CI/CD: CodeQL, ESLint, pnpm workflow
- Prisma `directUrl` cho serverless/migration

## Chiến lược phiên bản

- **`main`** — Nhánh phát triển chính, deploy tự động lên Vercel
- **Tags** — Sử dụng semantic versioning: `v1.7.0-beta.1`, `v1.7.0`, `v2.0.0`
- **Database migrations** — Lưu trong `docs/migrations/`, cần chạy thủ công khi nâng cấp
- **Breaking changes** — Sẽ được đánh dấu rõ trong changelog với hướng dẫn migration

### Quy trình nâng cấp

1. Backup database trước khi nâng cấp
2. Pull code mới: `git pull origin main`
3. Cài dependencies: `pnpm install`
4. Chạy migrations (nếu có): xem `docs/migrations/`
5. Generate Prisma client: `cd apps/api && npx prisma generate`
6. Build: `pnpm build`
7. Deploy
