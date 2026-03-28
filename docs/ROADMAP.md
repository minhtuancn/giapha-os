# Giapha-OS — Lộ Trình Phát Triển (Roadmap)

> Cập nhật lần cuối: 2026-03-28 — Phản ánh trạng thái sau dual-database migration & full feature testing.

---

## ✅ Đã Hoàn Thành

### Phase 0 — Nền Tảng (Stable)

| Tính Năng | Mô Tả |
|-----------|--------|
| **Quản Lý Thành Viên** | CRUD đầy đủ: tạo, xem, sửa, xoá; hỗ trợ avatar, ngày âm lịch, ghi chú, is_deceased, is_in_law, birth_order, generation |
| **Cây Gia Phả (Tree View)** | Hiển thị dạng cây phân cấp, hỗ trợ pan/zoom, filter (ẩn vợ/chồng, ẩn nam/nữ), toggle avatar |
| **Mindmap View** | Hiển thị dạng radial từ gốc |
| **List View** | Danh sách thành viên dạng bảng với tìm kiếm & lọc |
| **Quản Lý Quan Hệ** | Hôn nhân, con ruột, con nuôi, cha dượng/mẹ kế, anh chị em, anh chị em cùng cha/mẹ khác, cha đỡ đầu |
| **Tính Danh Xưng (Kinship)** | Tự động tính xưng hô tiếng Việt, hỗ trợ 9 cấp tổ tiên & 8 cấp con cháu |
| **Thống Kê Gia Đình** | Biểu đồ phân bố giới tính, thế hệ, độ tuổi |
| **Sự Kiện & Lịch** | Sinh nhật (dương lịch), giỗ (âm lịch), sự kiện tùy chỉnh; hiển thị 30 ngày tới trên Dashboard |
| **Xuất / Nhập Dữ Liệu** | JSON (full backup), GEDCOM (chuẩn quốc tế), CSV+ZIP |
| **Xác Thực & Phân Quyền** | Supabase Auth (email/password), 3 vai trò: Admin / Editor / Member; RLS policies |
| **Âm Lịch** | Chuyển đổi dương↔âm lịch cho ngày sinh nhật, ngày giỗ |

### Phase 1–4 — Hoàn Thiện & Mở Rộng (✅ Xong) — v1.0

Toàn bộ 22 issues Phase 1–4 đã merge. Xem Changelog.md.

### Phase 5 — Quản Lý Mồ Mả (✅ Xong) — v1.1

Issues #44–#49: Grave records, GPS map, photos, memorial page, reminders.

### Phase 6 — Hồ Sơ Mở Rộng & Bảo Mật (✅ Xong) — v1.2

Issues #57–#60: Thống kê nâng cao, hồ sơ cá nhân, bảo mật thông tin, quản lý chi/nhánh.

### Phase 7 — Public Dashboard (✅ Xong) — v1.3

Issue #74: Trang chủ công khai, thông báo ghim, dashboard nâng cao cho thành viên đăng nhập.

### Phase 8–10 — Auth, Invitations & Notifications (✅ Xong) — v1.4

| Issue | Tính Năng | PR |
|-------|-----------|-----|
| #65 | ✅ Admin Approval Workflow — duyệt/từ chối tài khoản, batch approve | #77 |
| #66 | 🪪 CCCD / National ID — lưu số căn cước, unique index | #76 |
| #61 | 📅 Family Events & Photos — CRUD sự kiện họ tộc, lọc theo chi | #78 |
| #62 | 📰 Activity Auto-Timeline — feed hoạt động tự động | #78 |
| #64 | 🔗 Invitation + Onboarding — link mời có nhánh/vai trò/hạn dùng | #79 |
| #63 | 📱 Telegram & Zalo Notifications — bot token, webhook, test | #80 |

### Phase 11 — i18n + AI Bot Module (✅ Xong) — v1.5

| Issue | Tính Năng | PR |
|-------|-----------|-----|
| #81 | 🌐 i18n Foundation — 211 keys, 12 namespaces, 3 locales | #87 |
| #82 | 🤖 Per-branch Telegram Bot — webhook, commands, admin UI | #88 |
| #83 | 🧠 AI Chat — BYOK + platform key, OpenAI/Anthropic/OpenRouter/LiteLLM | #89 |
| #84 | ⏰ Scheduled Reminders — giỗ 3x, sự kiện, sinh nhật, Vercel cron | #90 |
| #85 | 🔑 Subscription & Rate Limiting — quota tháng, /admin panel | #91 |
| #86 | 🌐 Zalo OA & Multi-platform — BotPlatform interface, Zalo webhook | #91 |

---

### Phase 12 — Dual Database & Auth Fixes (✅ Xong) — v1.7-beta

| Tính năng | Mô tả |
|-----------|-------|
| **Adapter Pattern** | DatabaseAdapter, AuthProvider, StorageProvider interfaces cho multi-backend |
| **PrismaAdapter** | PostgreSQL backend qua Prisma ORM (33 tests) |
| **LocalAuthProvider** | bcrypt + JWT auth không cần Supabase |
| **LocalStorageProvider** | Filesystem storage thay Supabase Storage |
| **Login flow fix** | Token format snake_case, cookie sync, SSR auth fallback |
| **API endpoints** | GET persons, relationships, branches cho client-side pages |
| **i18n fix** | NextIntlClientProvider nhận messages prop |
| **Dark mode fix** | CSS variables override cho .dark class |
| **E2E tests** | 48+ Playwright tests covering all features |

---

## 🚧 TODO — Ưu tiên CAO

### T1. Homepage cải thiện
- [ ] Thiết kế lại: bớt quảng cáo, tập trung giới thiệu + demo
- [ ] Public family tree xem trực tiếp trên homepage (không cần login)
- [ ] Section demo tương tác (cây gia phả mẫu)
- [ ] CTA rõ ràng: "Xem gia phả" (public) vs "Đăng nhập quản lý"
- [ ] SEO meta tags tối ưu

### T2. i18n hoàn thiện cho Server Components
- [ ] Migrate hardcoded Vietnamese text sang `useTranslations()`:
  - `app/dashboard/page.tsx` — feature cards, menu items
  - `components/LandingHero.tsx` — landing page text
  - `components/PublicDashboard.tsx` — public dashboard
  - Các Server Components khác
- [ ] Test chuyển ngôn ngữ end-to-end mọi trang

### T3. Public info & Privacy nâng cao
- [ ] Admin config mức privacy cho từng field (tên, năm sinh, ảnh...)
- [ ] Public family tree view (sơ đồ cây công khai, không login)
- [ ] Public person detail với privacy masking
- [ ] Public kinship calculator
- [ ] Mỗi tài khoản chọn public/private cho gia phả riêng

### T4. Backend API thống nhất
- [ ] Unify auth: verifyAuth vs validateApiKey (hiện mixed)
- [ ] CORS headers cho v1/auth/*, v1/sync, v1/export
- [ ] Rate limiting cho GET endpoints
- [ ] Tạo missing refresh_tokens table migration

---

## 🔲 TODO — Ưu tiên TRUNG BÌNH

### T5. Dark mode hoàn thiện
- [ ] Dark mode cho homepage, login, register pages
- [ ] Sync preference vào DB (across devices)
- [ ] Auto dark mode theo system preference

### T6. Mobile app (Expo/React Native)
- [ ] Implement source code apps/mobile/ (hiện chỉ template)
- [ ] Offline-first với SQLite local sync
- [ ] Push notifications nhắc giỗ
- [ ] Camera (chụp ảnh mộ phần)
- [ ] Deep linking từ bot messages

### T7. Member management nâng cao
- [ ] Click member → modal chi tiết
- [ ] CRUD đầy đủ trên web (thêm/sửa/xóa)
- [ ] Upload ảnh đại diện
- [ ] Merge duplicate members
- [ ] Import GEDCOM/Excel
- [ ] Memorial page (tưởng niệm)

### T8. Bot & Notifications
- [ ] Test & verify Telegram bot webhook
- [ ] Test & verify Zalo bot webhook
- [ ] Email notification setup (Resend/SendGrid)
- [ ] Push notification PWA
- [ ] Cron nhắc giỗ 7/3/1 ngày trước

### Issue #20 — Map View
- [ ] OpenStreetMap + Leaflet.js
- [ ] Geocoding quê quán → markers
- [ ] Filter theo thế hệ/nhánh

---

## 🔲 TODO — Ưu tiên THẤP (Tương lai)

### T9. AI Integration
- [ ] AI Chat gia phả (hỏi đáp dòng họ)
- [ ] AI gợi ý quan hệ khi thêm member
- [ ] Auto-generate tiểu sử

### T10. Infrastructure
- [ ] PostgreSQL mode hoàn thiện (full self-hosted)
- [ ] Docker Compose cho toàn bộ stack
- [ ] CI/CD pipeline (GitHub Actions)
- [ ] Automated backup & restore

### T11. Testing & Quality
- [ ] Unit tests coverage > 70%
- [ ] E2E tests cho CRUD operations
- [ ] Visual regression testing
- [ ] Security audit (OWASP Top 10)

---

## Known Issues (2026-03-28)

| Issue | Mức độ | Ghi chú |
|-------|--------|---------|
| Dashboard SSR text hardcoded Vietnamese | Medium | → T2 |
| Chinese locale không đổi cho SSR components | Medium | → T2 |
| /api/v1/persons/search dùng API key auth thay JWT | Low | → T4 |
| Settings/Invitations redirect | Low | Chưa implement đầy đủ |
| Missing refresh_tokens table | Low | → T4 migration |
| apps/web/ duplicate messages/ | Low | Cleanup |
| Remaining direct Supabase imports (MemberDetailModal) | Low | Tech debt |

---

## Ghi Chú Kỹ Thuật

- **Stack:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS 4, Supabase
- **RLS:** Mọi bảng mới cần RLS policies phù hợp với hệ thống vai trò (Admin/Editor/Member/anon)
- **Service Role Key:** `SUPABASE_SERVICE_ROLE_KEY` cần được cấu hình khi sử dụng REST API
- **PWA:** Service worker tại `public/sw.js`, manifest tại `public/manifest.json`
- **Dark Mode:** `@custom-variant dark` trong Tailwind CSS 4, anti-FOUC script trong `app/layout.tsx`
- **Audit Log:** Index trên `changed_at` và `person_id` để tránh chậm khi dữ liệu lớn
- **Photo Gallery:** Cần bật Supabase Storage bucket `person-photos`
- **Edge Functions:** Cần triển khai Supabase Edge Functions cho email notifications (#9)
