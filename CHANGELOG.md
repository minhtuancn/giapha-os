# Changelog

Tất cả thay đổi đáng chú ý của dự án sẽ được ghi nhận tại đây.

Định dạng dựa trên [Keep a Changelog](https://keepachangelog.com/vi/1.1.0/),
phiên bản tuân theo [Semantic Versioning](https://semver.org/lang/vi/).

## [2.2.0] - 2026-06-01

### Thêm mới — Admin Dashboard (Plan A)
- **Admin Dashboard overhaul** — Stat cards với active users, families, AI quota, reminders status
- **Analytics page** — Recharts bar/line/pie/area charts cho AI usage 30 ngày, user growth, reminder status
- **User Management** — Approve/block/set-role, filter tabs (all/pending/blocked), create user modal
- **Family Management** — Status filter, template toggle, force delete
- **Bot Management** — Failure count, retry action, active/inactive toggle
- **Subscriptions page** — Reset history tracking, AI usage quota per subscription
- **Analytics API** — Grouping helpers (groupByDay, groupByMonth) + API route

### Thêm mới — Kinship Terms Editor (Plan B)
- **Kinship terms DB** — Bảng `kinship_terms` với UNIQUE(region, term_key), 21 seed terms mặc định
- **Region columns** — `kinship_region` trên families (default 'bac') và user_preferences (nullable)
- **RLS policies** — Admin CRUD, authenticated user SELECT
- **Prisma model** — `KinshipTerm` với @@unique([region, termKey])
- **Core library** — `resolveKinshipRegion()`, `getKinshipTerms()` (cached 1h)
- **computeKinship termsMap** — Optional param cho phép override xưng hô theo vùng
- **Admin UI** — Trang `/admin/kinship-terms` với tabs Bắc/Trung/Nam, inline edit, reset button

### Thêm mới — Admin Units (Plan C)
- **Provinces/Communes DB** — 2-tier model (tỉnh → xã/phường, bỏ huyện theo cải cách 2025)
- **Prisma models** — `Province` + `Commune` với relations đến `Person`
- **API routes** — `/api/v1/provinces` và `/api/v1/communes` với 24h cache, CORS
- **Seed script** — `scripts/seed-admin-units.ts` fetch từ provinces.open-api.vn
- **LocationPicker** — Cascading province/commune selects với type prefix (Phường/Xã/Thị trấn)
- **FamilyDistributionMap** — Leaflet map với circle markers sized by member count per province
- **Admin units UI** — Expandable tree, add/edit/delete commune, import from API

### Thêm mới — Lunar Calendar (Plan D)
- **Lunar calendar lib** — `lib/calendar/lunar.ts`: solarToLunar, lunarToSolar, getAnniversarySolarDate, formatLunarDisplay
- **Lunar year columns** — `lunar_birth_year`, `lunar_death_year`, leap-month flags on persons table
- **DateInput component** — Dual-mode solar/lunar input với auto-conversion, Can Chi display
- **LunarDateDisplay component** — Server component hiển thị âm lịch + Can Chi
- **Cron reminders** — Sử dụng stored lunar death dates cho tính toán giỗ hàng năm
- **GanZhi Vietnamese** — Tự động dịch Can Chi từ Hán (甲申) sang Việt (Giáp Thân)

### Kỹ thuật
- **377 tests** — Tất cả đều pass, tăng 90+ tests từ v1.9.5
- **0 TypeScript errors** — Duy trì strict mode, zero errors
- **CSS module declarations** — Hỗ trợ import leaflet CSS trong TypeScript
- **DB adapter fixes** — `.execute()` pattern cho DatabaseAdapter insert/update/delete/upsert
- **revalidateTag API** — Next.js 16 tương thích với options parameter

---

## [1.9.5] - 2026-03-29

### Thêm mới (Phase 5 & 6)
- **SVG export** — Xuất sơ đồ gia phả dạng SVG chất lượng cao cho in ấn
- **Prisma model** — Cập nhật Prisma schema đồng bộ với DB, resolve PrismaAdapter module loading cho Turbopack
- **Stats aggregation** — API thống kê tổng hợp, tối ưu hiệu năng truy vấn
- **Notification log API** — Endpoint theo dõi lịch sử thông báo đã gửi
- **Photo tags** — Gắn thẻ thành viên trong ảnh gia phả
- **Cemetery autocomplete** — Tìm kiếm nghĩa trang gợi ý tự động trên bản đồ mộ phần
- **Tree O(n)** — Tối ưu thuật toán render sơ đồ cây xuống O(n)
- **ResizeObserver** — Fix memory leak khi resize sơ đồ cây

### Sửa lỗi (Audit)
- **Auth bypass** — Sửa lỗi cross-domain login, dùng relative URL cho API client
- **Schema sync** — Loại bỏ cột không tồn tại khỏi profiles query trong login route
- **Missing types** — Bổ sung TypeScript types thiếu cho notification và export
- **Supabase dependency** — Loại bỏ dependency Supabase khỏi UserProvider context

### Bảo mật
- Sửa lỗi auth bypass khi gọi API cross-domain
- Đồng bộ schema query với database thực tế

---

## [1.9.4] - 2026-03-25

### Thêm mới (Phase 1–4)

#### Phase 1: Security & Data
- **Backup/Restore** — Script `backup.sh` và `restore.sh` (pg_dump + S3)
- **Zalo fix** — Sửa lỗi xác thực webhook Zalo OA
- **Avatar cleanup** — Tự động dọn avatar cũ khi upload mới (giải phóng storage)

#### Phase 2: Export v2.0
- **Export v2.0** — Hỗ trợ JSON, CSV, GEDCOM 7.0, PDF, SVG
- **40+ fields** — Xuất đầy đủ thông tin cá nhân, mộ phần, sự kiện
- **GEDCOM 8 tags** — Hỗ trợ các tag GEDCOM mở rộng cho mộ phần và sinh phần

#### Phase 3: Core Features
- **Kinship 7 loại** — Mở rộng tính danh xưng: parent, step_parent, sibling, half_sibling, godparent, spouse, child
- **Sinh phần** — Quản lý mộ chuẩn bị sẵn cho người còn sống
- **Grave DELETE** — API xóa mộ phần
- **Lunar picker** — Bộ chọn ngày âm lịch cải tiến
- **Tuổi mụ** — Hiển thị tuổi truyền thống Việt Nam

#### Phase 4: Bot & Notifications
- **Telegram CRUD** — Bot Telegram hỗ trợ thêm/sửa/xóa/xem thành viên
- **Push multi-channel** — Thông báo đa kênh: Email (Resend), Telegram, Firebase push
- **Cron job** — Vercel cron gửi email nhắc nhở hàng ngày (giỗ, sinh nhật, sự kiện)
- **Invitation email** — Gửi email mời thành viên tham gia gia phả

### Sửa lỗi
- Sửa lỗi Zalo webhook HMAC validation
- Fix avatar storage leak khi upload nhiều lần

### Hạ tầng
- Migrate notifications/send sang DatabaseAdapter (bỏ dependency Supabase trực tiếp)
- Thêm script backup/restore vào `scripts/`
- **SaaS model** — Trang marketing với bảng giá Free/Pro
- **Bản đồ mộ phần** — Marker mã màu theo trạng thái, GPS coordinates

---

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
