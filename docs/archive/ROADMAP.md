# Lộ trình phát triển — Gia Phả OS

> Cập nhật lần cuối: 2026-06-01

## Tầm nhìn sản phẩm

Gia Phả OS là nền tảng quản lý gia phả Việt Nam hiện đại — kết hợp trực quan hóa cây gia đình, tính toán danh xưng họ hàng chính xác, quản lý mộ phần, và tích hợp bot AI. Mục tiêu: trở thành công cụ số 1 để các dòng họ Việt Nam lưu trữ và phát huy gia phả cho thế hệ sau.

---

## ✅ v1.7.0 — Hoàn thiện cốt lõi *(Đã hoàn thành)*

**Trạng thái:** Released

### Đã hoàn thành
- [x] Nhập ngày âm lịch cho ngày sinh/ngày mất (#13)
- [x] Trang tra cứu danh xưng công khai, không cần đăng nhập (#31)
- [x] Liên kết tài khoản người dùng với thành viên gia phả (#21)
- [x] Export nhánh/toàn bộ gia phả dạng JSON (#14)
- [x] Nhãn thế hệ "Đời X" trên sơ đồ cây (#25)
- [x] Auto xoay dọc tên cho thế hệ sâu (#30)
- [x] Nhóm gia đình theo vợ/chồng trong danh sách (#19)
- [x] Diễn giải quan hệ bằng câu tự nhiên (#2)
- [x] Bộ lọc cây (ẩn nam/nữ/dâu rể) (#12)
- [x] Sắp xếp mặc định theo thế hệ (#3)
- [x] Auto-fill đời (generation) khi thêm con (#11)
- [x] Security hardening: 15+ lỗ hổng đã vá
- [x] Content-Security-Policy header
- [x] Tối ưu hiệu năng BFS, generation labels, family grouping

---

## ✅ v1.9.4 — Export, Notifications & Performance *(Đã hoàn thành)*

**Trạng thái:** Released

### Đã hoàn thành
- [x] Sinh phần (prepared graves) cho người còn sống
- [x] Multi-channel notifications (Email/Telegram/Firebase)
- [x] Backup/restore scripts (`scripts/backup.sh`, `scripts/restore.sh`)
- [x] SVG export cây gia phả
- [x] Extended GEDCOM export (religion, occupation, graves)
- [x] Kinship extended types (step_parent, half_sibling, godparent, adopted)
- [x] Cemetery autocomplete trong form mộ phần
- [x] Stats aggregation nâng cao (tuổi, tôn giáo, hôn nhân, theo chi)
- [x] Dark mode full coverage cho tất cả pages/components
- [x] i18n expansion (+97 keys)
- [x] Marketing homepage với bảng giá

---

## ✅ v1.9.5 — Security & Polish *(Đã hoàn thành)*

**Trạng thái:** Released

### Đã hoàn thành
- [x] Auth bypass fix, schema sync, missing types
- [x] Tuổi mụ (Vietnamese lunar age) trên PersonCard và MemberDetailModal
- [x] Extended person fields (occupation, education, social links)
- [x] Free tier plan limits + UpgradePrompt modal
- [x] Avatar upload endpoint (sharp resize ≤600x600)
- [x] Docker self-hosted stack + CI/CD pipeline
- [x] Error boundaries, responsive maps, a11y improvements
- [x] Branches CRUD API, register/logout endpoints
- [x] Collapsible sections trong MemberForm

---

## ✅ v2.2.0 — Admin Dashboard & Reference Data *(Đã hoàn thành)*

**Trạng thái:** Released  
**Ngày:** 2026-06-01

### Đã hoàn thành
- [x] **Admin Dashboard overhaul** — Stat cards, CSS mini bar chart, navigation grid
- [x] **Analytics page** — Recharts bar/line/pie/area charts cho AI usage, users, reminders
- [x] **User management** — Approve/block/role, filter tabs, create user modal
- [x] **Family management** — Status filter, template toggle, force delete
- [x] **Bot management** — Failure count, retry action, active toggle
- [x] **Subscriptions page** — Reset history tracking, AI quota usage
- [x] **AI usage tracking** — `ai_usage_events` table + Prisma model
- [x] **Kinship Terms Editor** — Configurable xưng hô theo vùng Bắc/Trung/Nam
- [x] **Kinship terms DB** — `kinship_terms` table, `kinship_region` trên families/user_preferences
- [x] **computeKinship termsMap** — Hỗ trợ optional termsMap parameter
- [x] **Admin Units (tỉnh/xã)** — DB migration, Prisma models, seed script
- [x] **Provinces/Communes API** — Cached endpoints (24h), CORS support
- [x] **LocationPicker** — Cascading province/commune selects cho person form
- [x] **FamilyDistributionMap** — Leaflet map với circle markers theo tỉnh
- [x] **Lunar Calendar integration** — `lib/calendar/lunar.ts` với solar↔lunar conversion
- [x] **DateInput** — Dual-mode solar/lunar date input với auto-conversion
- [x] **LunarDateDisplay** — Server component hiển thị âm lịch + Can Chi
- [x] **Cron reminders** — Sử dụng stored lunar death dates cho giỗ hàng năm
- [x] **Lunar year columns** — `lunar_birth_year`, `lunar_death_year`, leap-month flags
- [x] **GanZhi Vietnamese** — Tự động dịch Can Chi (Ất Tỵ, Giáp Thân...) từ Hán sang Việt

---

## 🔧 v1.10.0 — Cải thiện kỹ thuật *(Q2 2026)*

**Chủ đề:** Giảm nợ kỹ thuật + Nâng chất lượng developer experience

### Ưu tiên cao
- [x] **Consolidate mirror** — Gộp `components/` và `apps/web/components/` thành một nguồn duy nhất
- [x] **Fix ESLint** — Giải quyết lỗi pre-existing (ưu tiên `no-explicit-any`)
- [x] **Test coverage** — Đạt ngưỡng 80% (đã đạt 80.83%)
- [x] **OpenAPI/Swagger docs** — Tự động generate từ route handlers

### Ưu tiên trung bình
- [x] **Error boundary** — Graceful fallback khi component crash ✅
- [x] **Pagination API** — Cursor-based thay offset cho dataset lớn
- [x] **Audit log** — Ghi lại các thao tác thêm/sửa/xóa quan trọng ✅
- [x] **Consolidate ESLint** — Còn ~200 lỗi pre-existing cần giải quyết


---

## ✅ v1.11.0 — Tính năng người dùng *(Q3 2026)*

**Trạng thái:** Đã hoàn thành
**Chủ đề:** Trải nghiệm người dùng & Dữ liệu phong phú hơn

### Tính năng mới
- [x] **Upload ảnh hàng loạt** — Gán ảnh cho nhiều thành viên cùng lúc
- [x] **In gia phả** — Export PDF với layout gia phả truyền thống
- [x] **Import JSON** — Nhập lại dữ liệu đã export (round-trip)
- [x] **Huy hiệu chi/nhánh** — Màu sắc và biểu tượng phân biệt các chi

### Cải thiện UX
- [x] **Drag & drop** — Kéo thả để sắp xếp thứ tự con cái
- [x] **Tìm kiếm nâng cao** — Lọc theo năm sinh, thế hệ, chi, tình trạng
- [x] **Dark mode** — Giao diện tối ✅

---

## 🚀 v2.0.0 — Đa gia tộc & Cộng đồng *(Q4 2026)*

**Chủ đề:** Multi-tenant + Platform

### Kiến trúc mới
- [ ] **Multi-tenant** — Mỗi dòng họ có database/subdomain riêng
- [ ] **Marketplace template** — Thư viện mẫu gia phả theo vùng miền
- [ ] **Federation** — Kết nối các gia phả có quan hệ họ hàng xa

### Tính năng cộng đồng
- [ ] **Xác minh chéo** — Thành viên xác nhận thông tin của nhau
- [x] **Bình luận & Câu chuyện** — Gắn câu chuyện, ký ức vào từng thành viên
- [ ] **Mobile App** — iOS/Android native (hiện `apps/mobile` là placeholder)

### Tích hợp mở rộng
- [ ] **Zalo Mini App** — Tra cứu gia phả trong Zalo
- [ ] **AI nhận diện ảnh** — Tự động tag thành viên trong ảnh gia đình

---

## 📐 Nguyên tắc phát triển

1. **Mobile-first** — Mọi tính năng phải dùng được trên điện thoại
2. **Offline-ready** — Xem gia phả không cần mạng (PWA cache)
3. **Vietnamese-first** — Âm lịch, danh xưng họ hàng, font chữ Nôm là ưu tiên
4. **Privacy by default** — Dữ liệu nhạy cảm ẩn theo mặc định
5. **Zero downtime** — Migration không làm gián đoạn người dùng

---

## 📊 KPIs theo dõi

| Chỉ số | Hiện tại | Mục tiêu v1.10 | Mục tiêu v2.0 |
|--------|----------|---------------|--------------|
| Test pass rate | 100% (377) | 100% | 100% |
| Test coverage | ~70% | 80% | 85% |
| Lighthouse score | — | >90 | >95 |
| API response P95 | <200ms | <200ms | <100ms |
| TypeScript errors | 0 | 0 | 0 |
