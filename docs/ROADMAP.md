# Giapha-OS — Lộ Trình Phát Triển (Roadmap)

> Cập nhật lần cuối: 2026-06-01 — Phản ánh trạng thái sau v2.2.0 (Admin Dashboard, Kinship Terms, Admin Units, Lunar Calendar).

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

### Phase 13 — Polish & Hardening (✅ Xong) — v1.8-beta

| Task | Tính năng | Mô tả |
|------|-----------|-------|
| T1 | **Homepage redesign** | Thiết kế lại: bớt quảng cáo, tập trung giới thiệu + demo, CTA rõ ràng, SEO meta tags |
| T2 | **i18n Server Components** | Migrate 130+ hardcoded strings sang `useTranslations()` trong 6 components (Dashboard, LandingHero, PublicDashboard, v.v.) |
| T3 | **Public tree trên homepage** | Public family tree link xem trực tiếp trên homepage (không cần login) |
| T4 | **API auth unified** | Unify auth cho stats, search, check-duplicate endpoints (verifyAuth thay validateApiKey) |
| T5 | **Dark mode all pages** | Dark mode hoàn thiện cho homepage, login, register và tất cả các trang |
| T7 | **Member detail click** | Click member → modal chi tiết hoạt động đúng |
| T8 | **Bot audit & DB migration** | Bot audit hoàn tất, DB migration applied, CRON_SECRET configured |
| T10 | **Docker Compose** | Docker Compose + Dockerfile cho toàn bộ stack self-hosted |
| T11 | **Test audit** | 290 tests pass, 8% coverage baseline established |

### v2.2.0 — Admin & Reference Data (✅ Xong) — 2026-06-01

| Tính năng | Mô tả |
|-----------|-------|
| **Admin Dashboard** | Stat cards, analytics (Recharts), user/family/bot/subscriptions management |
| **Kinship Terms Editor** | Configurable xưng hô theo vùng miền (Bắc/Trung/Nam), 21 seed terms |
| **Admin Units** | Tỉnh/xã 2-tier, seed script, API routes (24h cache), LocationPicker, FamilyDistributionMap |
| **Lunar Calendar** | `lib/calendar/lunar.ts`, DateInput dual-mode, LunarDateDisplay, cron cải tiến |
| **Database mới** | `kinship_terms`, `provinces`, `communes`, `ai_usage_events`, lunar year columns |
| **Tests** | 377 tests (tăng 87 so với v1.8), 0 TypeScript errors |

---

## 🚧 TODO — Ưu tiên CAO

### T3. Public info & Privacy nâng cao (còn lại)
- [ ] Admin config mức privacy cho từng field (tên, năm sinh, ảnh...)
- [ ] Public person detail với privacy masking
- [ ] Public kinship calculator
- [ ] Mỗi tài khoản chọn public/private cho gia phả riêng

### T4. Backend API thống nhất (còn lại)
- [x] ~~Unify auth: verifyAuth vs validateApiKey~~ ✅ Done (stats, search, check-duplicate)
- [ ] CORS headers cho v1/auth/*, v1/sync, v1/export
- [ ] Rate limiting cho GET endpoints
- [ ] Tạo missing refresh_tokens table migration

---

## 🔲 TODO — Ưu tiên TRUNG BÌNH

### T5. Dark mode (còn lại)
- [x] ~~Dark mode cho homepage, login, register pages~~ ✅ Done
- [ ] Sync preference vào DB (across devices)
- [ ] Auto dark mode theo system preference

### T6. Mobile app (Expo/React Native)
- [ ] Implement source code apps/mobile/ (hiện chỉ template — audit done, needs full implementation)
- [ ] Offline-first với SQLite local sync
- [ ] Push notifications nhắc giỗ
- [ ] Camera (chụp ảnh mộ phần)
- [ ] Deep linking từ bot messages

### T7. Member management nâng cao (còn lại)
- [x] ~~Click member → modal chi tiết~~ ✅ Done
- [ ] CRUD đầy đủ trên web (thêm/sửa/xóa)
- [ ] Upload ảnh đại diện
- [ ] Merge duplicate members
- [ ] Import GEDCOM/Excel
- [ ] Memorial page (tưởng niệm)

### T8. Bot & Notifications (còn lại)
- [x] ~~Bot audit done, DB migration applied, CRON_SECRET set~~ ✅ Done
- [ ] Test & verify Telegram bot webhook end-to-end
- [ ] Test & verify Zalo bot webhook end-to-end
- [ ] Email notification setup (Resend/SendGrid)
- [ ] Push notification PWA

### Issue #20 — Map View
- [ ] OpenStreetMap + Leaflet.js
- [ ] Geocoding quê quán → markers
- [ ] Filter theo thế hệ/nhánh

---

## 🔲 TODO — Ưu tiên THẤP (Tương lai)

### T9. AI Integration
- [ ] AI Chat gia phả — code exists, cần cấu hình API key (BYOK hoặc platform key)
- [ ] AI gợi ý quan hệ khi thêm member
- [ ] Auto-generate tiểu sử

### T10. Infrastructure (còn lại)
- [x] ~~Docker Compose + Dockerfile cho toàn bộ stack~~ ✅ Done
- [x] ~~PostgreSQL mode hoàn thiện (full self-hosted)~~ ✅ Done (PrismaAdapter)
- [ ] CI/CD pipeline (GitHub Actions)
- [ ] Automated backup & restore

### T11. Testing & Quality (còn lại)
- [x] ~~Test audit done — 290 tests pass, 8% coverage baseline~~ ✅ Done
- [ ] Unit tests coverage > 70% (hiện 8%)
- [ ] E2E tests cho CRUD operations
- [ ] Visual regression testing
- [ ] Security audit (OWASP Top 10)

---

## Known Issues (2026-06-01)

| Issue | Mức độ | Ghi chú |
|-------|--------|---------|
| ~~Dashboard SSR text hardcoded Vietnamese~~ | ~~Medium~~ | ✅ Fixed (T2 — i18n migration) |
| ~~Chinese locale không đổi cho SSR components~~ | ~~Medium~~ | ✅ Fixed (T2 — 130+ strings migrated) |
| ~~/api/v1/persons/search dùng API key auth thay JWT~~ | ~~Low~~ | ✅ Fixed (T4 — auth unified) |
| Settings/Invitations redirect | Low | Chưa implement đầy đủ |
| Missing refresh_tokens table | Low | → T4 migration |
| apps/web/ duplicate messages/ | Low | Cleanup |
| Remaining direct Supabase imports (MemberDetailModal) | Low | Tech debt |
| AI integration needs API key config | Low | Code exists, cần BYOK/platform key → T9 |
| apps/mobile/ template only | Low | Needs full implementation → T6 |
| Test coverage ~70% (target 80%) | Medium | 377 tests pass, cần thêm tests → T11 |
| CORS headers cho v1/auth/*, v1/sync, v1/export | Low | Chưa implement |
| Rate limiting cho GET endpoints | Low | Chưa implement |

---

## Ghi Chú Kỹ Thuật

- **Stack:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, Supabase
- **RLS:** Mọi bảng mới cần RLS policies phù hợp với hệ thống vai trò (Admin/Editor/Member/anon)
- **Service Role Key:** `SUPABASE_SERVICE_ROLE_KEY` cần được cấu hình khi sử dụng REST API
- **PWA:** Service worker tại `public/sw.js`, manifest tại `public/manifest.json`
- **Dark Mode:** `@custom-variant dark` trong Tailwind CSS 4, anti-FOUC script trong `app/layout.tsx`
- **Audit Log:** Index trên `changed_at` và `person_id` để tránh chậm khi dữ liệu lớn
- **Photo Gallery:** Cần bật Supabase Storage bucket `person-photos`
- **Edge Functions:** Cần triển khai Supabase Edge Functions cho email notifications (#9)
