# Báo cáo Audit & Roadmap — Gia Phả OS → Gia Tộc Số

> Release hiện tại: **v2.9.0** (tag đã push). Ngày audit: 2026-08-21.
> Phương pháp: đọc code thực tế (1355 files tracked, 123 API routes, 136 components, 56 Prisma models, 42 migrations, 1038 Jest tests, 18 e2e specs), không tin README/docs.

---

## 1. Current Architecture

**Frontend**: Next.js 16 App Router + React 19 (Server Components ưu tiên), TypeScript strict, Tailwind 4, Phosphor Duotone icons, next-intl (vi/en/zh — 2881 keys), framer-motion. PWA manifest + sw.js (offline fallback tối thiểu).

**Backend**: Next.js API Routes (app/api — 123 routes) là runtime production chính; apps/api (Fastify + Prisma) tồn tại cho self-hosted nhưng production dùng Docker image build từ Next.js (startup.sh + prisma db push).

**Database**: PostgreSQL 16, Prisma 5.22 (schema 56 models), adapter lib/db/prisma-adapter.ts (snake_case → camelCase, 40+ table map, tenantId auto-filter qua TENANT_TABLES).

**Auth**: Local JWT (jose) + refresh tokens + Redis blacklist; Social OAuth (Google/Facebook qua SystemSettings DB encrypted); WebAuthn/passkey; login_attempts rate limit.

**Tenant**: Multi-family — User → Family (family_members: owner/admin/editor/member) → Branch → Person; FamilyLink (federation giữa 2 gia phả); Subscription/plan (free/pro).

**Storage**: MinIO hoặc local (lib/storage), sharp xử lý ảnh. **Calendar/Lunar**: lunar-javascript (lib/calendar + utils/dateConversion).

**Integration**: Telegram bot (CRUD), Zalo OA webhook, email Resend, FCM tokens, cron (reminders 07:00 UTC, purge-families 02:00 UTC, health-check 5p).

## 2. Feature Inventory (123 API routes)

| Nhóm | Đã hoàn thành | Một phần / rủi ro |
|---|---|---|
| Gia phả lõi | persons, relationships, branches, events, graves, cemeteries, gallery, stats, export (JSON/CSV/GEDCOM/PDF/SVG) | — |
| Dashboard | Home cá nhân hóa (v2.9.0), FamilyStats chi tiết, couples pages, DailyFortuneCard | Favorites chưa persist (xem #7) |
| Auth | login/register/refresh/logout/sessions, social OAuth Google+Facebook, webauthn, password reset | Account linking giữa providers chưa kiểm chứng end-to-end |
| SaaS | plan limits (free 50 members/5 gen), subscriptions, admin families/users/analytics | Payment routes (VNPay/Alipay/WeChat) — cần verify thực tế |
| Social | stories + comments, activity_feed, announcements, family_news, federation invites | Feed tổng hợp đa family chưa có; permissions stories cần audit |
| AI | chat (BYOK openai/anthropic/openrouter/litellm), face, ocr, suggest-relationship | Streaming? tenant isolation trong prompt cần verify |
| Notifications | notification_settings/log/token, cron reminders, email/telegram/zalo send | **Không có Notification Center UI** — chỉ API + settings |
| Công cụ VN | tuvi, fengshui, calendar (ngay-tot/hoang-dao/ngu-hanh/tuoi-hop), canChi, kinship | — |
| Admin | 14 trang admin (users, families, subscriptions, ai-settings, bots, system-settings...) | — |

## 3. What Already Works (đã kiểm chứng)

- 1038/1038 Jest tests pass; lint 0; tsc sạch; i18n zero missing/extra.
- Hydration fix (#418) + tree hiển thị đúng; giỗ không trùng; recurring events; Can Chi; PDF export đủ glyph.
- Lunar leap-month fix: dateConversion trả lunarMonth dương + isLeapMonth (14/5/1993 → 23/3 nhuận, round-trip OK).
- Menu overhaul v2.9.0 (NAV_SECTIONS + MobileSidebar) đã deploy.
- Cemeteries + grave tributes (chỉ người đã mất, sinh phần bỏ trống) + Headstone3D.
- Social login: UI LoginForm đọc /api/v1/settings/social/status, hiển thị provider đang enabled (Google/Facebook), config từ SystemSettings (encrypted client_secret).
- Cron reminders gọi notifications/send (CRON_SECRET check).

## 4. Partially Implemented

| Feature | Trạng thái thực tế |
|---|---|
| **Weather widget** | KHÔNG TỒN TẠI (grep thời tiết/Weather: 0 file). Yêu cầu #2 chưa có. |
| **Favorites/Quick Access** | DailyFortuneCard nhận favLinks từ families (hard-code mỗi render) — **không có bảng favorites theo user** (schema không có model favorite). |
| **Notification Center** | Có settings/log/token API nhưng **không có UI bell/trang notifications** trong dashboard; chưa có browser push permission flow UI. |
| **Bottom navigation mobile** | Không có (chỉ sidebar drawer). |
| **Landing vs logged-in** | app/page.tsx luôn render LandingPage (marketing + PricingTable) cho MỌI session — chưa chuyển hướng logged-in user vào /dashboard. |
| **Avatar crop** | Upload avatar dùng sharp resize nhưng **không có UI crop/zoom/preview** (grep crop: 0). |
| **QR** | QRCodeSection cho memorial + branch share; chưa phủ member/family/event/group/post. |
| **Zalo** | Webhook có HMAC verify, nhưng nếu ZALO_OA_SECRET unset thì "signature verification is skipped (dev/migration mode)" — rủi ro production nếu thiếu env. |
| **AI** | Chat API + AIChatModal có; streaming/retry/tenant filter cần verify code (buildUserContext filter theo familyId — có). |
| **PWA** | manifest + sw.js tối thiểu (offline page) — chưa có push service worker, chưa install prompt. |

## 5. Broken / Incomplete (bằng chứng cụ thể)

1. **IDOR nghiêm trọng (tenant isolation)**: utils/api/auth.ts verifyAuth — nếu x-family-id không khớp membership nào, membership = undefined → vẫn trả valid: true với familyId: undefined. Route app/api/v1/persons/[id]/route.ts GET chỉ check auth.valid, sau đó getDb(familyId) (familyId = header client tự set) query person theo id — KHÔNG kiểm tra người gọi có thuộc family của person đó. **Bất kỳ user đăng nhập nào cũng có thể đọc person/story/relationship của family khác nếu biết UUID.** Tương tự: stories GET (chỉ filter person_id), cemeteries (nhận family_id từ query param!), members route. → **P0 CRITICAL.**
2. **validateApiKey đọc family_settings KHÔNG có filter family_id** (bảng này global, setting_key unique) → API key duy nhất toàn hệ thống, ai có key đều đọc mọi family. Cần xác nhận thiết kế.
3. **Cemeteries route nhận family_id từ searchParams** (app/api/v1/cemeteries/route.ts:19) — client tự chọn tenant để đọc ghi → IDOR trực tiếp qua URL.
4. **auth/v1/ai/chat OPTIONS có TODO** ("add request param") — code chưa hoàn thiện.
5. **memorial page** — GET grave theo public_memorial=true + person_id; cần xác nhận không lộ thông tin người SỐNG (privacy_level masked) — audit tiếp.

## 6. Production Risks

- **IDOR qua header x-family-id / query param family_id** (mục 5.1-5.3) — rò dữ liệu cá nhân + người sống giữa tenant. **P0.**
- Zalo webhook skip verify khi thiếu secret (dev mode lọt production nếu env thiếu). **P1.**
- sw.js cache / + /dashboard — có thể serve HTML cũ; cần version bump mỗi release. **P2.**
- app/page.tsx hiển thị marketing cho user đã đăng nhập (không redirect) — UX + lộ PricingTable cho member. **P1.**
- Docs README nói runtime Supabase trong khi production là Prisma/Postgres — nhầm lẫn vận hành. **P2.**

## 7. UX / Navigation Problems

- Desktop chỉ có top-nav dropdown (HeaderMenu), chưa có sidebar persistent cho app dashboard (prompt #3 yêu cầu IA lại).
- Mobile có sidebar drawer (mới) nhưng chưa có bottom nav 4-5 mục chính.
- Không có NotificationCenter UI → không thấy thông báo chưa đọc.
- Dashboard home chưa hiển thị: tổng thành viên/chi/thế hệ/người mất/mộ phần aggregated, chưa có weather, chưa có lunar detail calendar entry point, chưa có feed social đa family.

## 8. SaaS / Tenant / Auth Assessment

- **Tenant model tốt**: family_members (role weights owner>admin>editor>member), getUserFamilies, hasMinRole, FamilyLink federation, plan limits. **Nhưng enforcement backend yếu** (xem IDOR).
- **Role linh hoạt**: super admin (isSuperAdmin trong UserProvider + /admin), tenant admin, editor, member; thiếu Guest/Public role chuẩn hóa.
- **Subscription**: free/pro, PRO_FEATURES gated; payment routes tồn tại nhưng chưa verify hoạt động production (VNPay/Alipay/WeChat).
- **Super Admin**: 14 khu vực (users, families, subscriptions, ai-settings, bots, system-settings, api-keys, sessions, analytics, reminder-logs, privacy, kinship-terms, admin-units) — khá đầy đủ; cần config defaults (branding, feature flags, registration, weather/maps provider...) bổ sung.

## 9. Social-Network Readiness

- **Có nền tảng**: Story + StoryComment (gắn person/family), ActivityFeed, Announcement, FamilyNews, app/community/ tồn tại.
- **Thiếu**: feed tổng hợp đa family (bảng tin theo quyền), follow/save/report/moderation, groups (chi/nhánh/ban liên lạc), post thuộc branch/clan, privacy model feed.
- Stories GET không verify quyền family của người gọi → liên quan IDOR.

## 10. AI / Zalo / Notification Assessment

- **AI**: BYOK 4 provider, usage events, per-family config (AiConfig/OcrConfig), buildUserContext filter familyId — khả năng tenant isolate có; chưa verify streaming/retry/tool-calling; OPTIONS TODO.
- **Zalo**: webhook + HMAC; gửi group message; thiếu user linking UI (Zalo → profile) production; secret skip khi thiếu env.
- **Telegram**: webhook theo branchId, CRUD members/events — có; cần test thực tế.
- **Notifications**: cron reminders → email/telegram/push; **thiếu Notification Center UI + browser push permission flow + preference UI hoàn chỉnh**.

## 11. Vietnam-Specific Gaps

- **Đã có**: âm lịch + Can Chi + giỗ + recurring (Tảo mộ Thanh Minh, Rằm Giêng/Bảy/Mười), tuvi, fengshui, kinship terms, quê quán (place_of_birth), nhà thờ họ (family origins widget), di ảnh (memorial), bài vị/headstone 3D.
- **Cần bổ sung**: giỗ đầu/giỗ hết/giỗ tổ phân loại rõ, trưởng họ/trưởng chi roles, pháp danh/thánh danh (saint_name có), gia huấn, phả ký (tư liệu), nhà thờ họ/từ đường địa điểm, cấu hình phong tục theo vùng (đã có kinship_region bac/trung/nam — mở rộng cho sự kiện).

## 12. Technical Debt

- Adapter PLAIN_FIELDS whitelist vừa sửa nhưng cần test phủ mọi cột snake.
- TODOs/console.log debug rải rác (ai/chat OPTIONS TODO; console.error logs).
- Swagger docs (lib/swagger.ts) vs thực tế có thể lệch.
- Docs 43+ file root + docs/ — nhiều file session-summary/planning cũ (xem #13).
- apps/api (Fastify) song song Next API routes — duplicate surface, cần xác định runtime chính thức.

## 13. Docs / Dead-Code Cleanup Candidates

- **DELETE/ARCHIVE**: ISSUE_116_SESSION_SUMMARY.md, FORK_CLEANUP_SESSION_SUMMARY.md, ISSUE_116_PHASE_2C_ROADMAP.md, CODEX.md, GEMINI.md, docs/danger/, docs/reports/, docs/superpowers/ (nếu agent-only), các docs nhắc Supabase cũ.
- **UPDATE**: README.md (bỏ Supabase → Prisma/Postgres), docs/DATABASE_ARCHITECTURE.md, docs/API*.md, CHANGELOG (đã thêm 2.9.0).
- **KEEP**: AGENTS.md, CLAUDE.md, docs/migrations/ (42 file), docs/schema.sql, DEPLOY_GO7S_SELFHOSTED.md, DEPLOY_COOLIFY.md.
- **Dead code candidates**: app/gia-pha-cong-khai (demo families public — có is_demo=true trong prod DB? nếu có test data trong production = vi phạm #17), app/p/[slug], public/view-screenshots.html, public/giapha-*.png screenshots (giữ nếu dùng trong landing).

## 14. Recommended Target Architecture

User → Account (local/OAuth/passkey) + Profile + Preferences + Favorites(user-scoped) + Memberships (nhiều family)
Family/Tenant → Branches (chi) + Clan (dòng họ) + Groups (chi/nhánh/ban liên lạc/tùy chỉnh) + Tree + Persons + Relationships + Events + Graves/Cemeteries + Gallery + Stories/Feed + Subscription + Settings + PublicProfile + Federation (FamilyLink)
Social: Feed (post thuộc person/family/branch/clan/group) + reactions/comments/mentions/save/report/moderation
Admin: SuperAdmin config (branding/flags/social login/notif/AI/Zalo/storage/weather/maps/plans/tenant defaults)

Nguyên tắc: backend enforcement là chỗ duy nhất kiểm tra quyền (không tin header client), tenant isolation qua server-side membership lookup, favorites gắn user.

## 15. Prioritized P0/P1/P2/P3 Backlog

**P0 — Production critical** (fix ngay)
1. Fix IDOR: verifyAuth phải trả valid=false nếu requestedFamilyId không khớp membership; mọi route đọc theo id phải verify quyền family (persons, stories, relationships, cemeteries, graves, members, sync, me, stats).
2. Cemeteries route: bỏ family_id từ query param, chỉ lấy từ session membership.
3. validateApiKey: scope theo family hoặc đổi thành per-family API keys.
4. Zalo: production phải yêu cầu ZALO_OA_SECRET (không silent skip).

**P1 — Core product**
5. Redirect logged-in user từ / → /dashboard (session-aware homepage).
6. Favorites theo user (bảng user_favorites + UI).
7. Notification Center UI (bell + trang + unread badge + browser push permission flow + preference UI).
8. Weather widget (provider có fallback, config super-admin).
9. Lunar detail calendar entry (mở calendar chi tiết từ home).
10. Avatar crop/zoom UI (upload → preview → crop → resize).
11. QR/share cho member/family/event/group/post + canonical URL.

**P2 — Social platform**
12. Feed tổng hợp đa family theo quyền (reuse ActivityFeed/Story).
13. Groups (chi/nhánh/ban liên lạc) + post theo group.
14. Reactions/comments/mention/save/report/moderation (privacy-first).
15. Notification queue/retry/log production (worker).

**P3 — Nice to have**
16. Bottom navigation mobile 4-5 mục.
17. PWA install prompt + push SW + offline tốt hơn.
18. Google/Facebook/Apple đầy đủ + account linking UI.
19. Search full-text, CDN, analytics, observability (Sentry), SEO/OG cho memorial.
20. Backup/restore UI, account deletion, family ownership transfer, member merge.

## 16. Milestone Roadmap (điều chỉnh theo thực tế code)

- **M0 — Audit & Architecture** ✅ (báo cáo này) + P0 security fixes
- **M1 — Production Cleanup & Security** (IDOR, tenant enforcement, zalo secret, demo data purge, docs cleanup)
- **M2 — Dashboard** (session redirect, favorites, weather, notification center, lunar entry)
- **M3 — Navigation & Design System** (desktop sidebar, bottom nav, UI chuẩn hóa)
- **M4 — Tenant/Auth/SuperAdmin** (OAuth config, tenant defaults, plan/payment verify)
- **M5 — Vietnamese Core** (lunar regression tests, giỗ phân loại, phong tục vùng)
- **M6 — Media & Notifications** (avatar crop, notification queue, channels)
- **M7 — Sharing** (canonical URL, QR, privacy)
- **M8 — Social Foundation** (feed, groups, posts, privacy model)
- **M9 — AI & Integrations** (streaming, tool-calling, tenant isolation test, Zalo/Telegram productionize)
- **M10 — Docs & Branding** (Gia Phả OS → Gia Tộc Số)

## 17. Database Migrations Required

- user_favorites (user_id, entity_type, entity_id, label, href, icon, sort_order, created_at; unique user+type+entity).
- notification_reads (hoặc is_read trên notification_log) cho Notification Center.
- groups + group_members + posts (hoặc mở rộng stories) cho social foundation (M8).
- api_keys per-family (thay family_settings global) — P0.
- Weather/location: user_preferences.location hoặc family_settings.
- Mỗi migration: file docs/migrations/vX.Y.Z_*.sql + docs/schema.sql + types + prisma schema đồng bộ; idempotent (IF NOT EXISTS).

## 18. Security / Privacy Concerns

1. **IDOR cross-tenant** (P0) — dữ liệu người sống có thể lộ.
2. Người sống: privacy_level (public/masked/private) + person_details_private tồn tại — cần audit memorial/public tree không lộ masked.
3. Upload: sharp + rate limit tốt; cần verify MIME magic bytes + filename sanitize + path traversal.
4. Secrets: encrypt client_secret (social-encryption dùng crypto) — tốt; .env.example không chứa GOOGLE/FACEBOOK keys (thiếu docs).
5. Rate limiting: login_attempts + rateLimitMiddleware có; cần phủ AI/upload mạnh hơn.
6. CSRF: mutations qua API fetch — kiểm tra SameSite cookie; XSS: React + Prisma parameterized, ít dangerouslySetInnerHTML.
7. Audit log: AuditLog model + activityLogger — có nền tảng, cần phủ quan trọng.

## 19. Test Strategy

- **Giữ**: 1038 Jest tests (phủ adapter, i18n, auth, privacy, familyAuth, lunar lib).
- **Thêm**: regression lunar (14/5/1993, tháng nhuận, giao năm, Tết trước/sau, leap year, UTC+7) vào __tests__/lib/calendar/lunar.test.ts; IDOR tests (gọi API với user family A đọc person family B → 403/404); tenant isolation integration tests; favorites; notification center; weather fallback.
- **E2E**: 18 specs hiện có + thêm viewport mobile cho sidebar/bottom-nav, login social mock.
- Mỗi milestone: lint + tsc + jest + e2e + build + verify prod health.

## 20. Proposed Branding Migration: Gia Phả OS → Gia Tộc Số

- **Phase 1 (không phá vỡ)**: giữ package name giapha-os, image ghcr.io/minhtuancn/giapha-os:prod, DB tên giapha_os, API prefix /api/v1. Chỉ đổi UI display name: BrandLogo, metadata.applicationName, manifest, landing copy, i18n keys.
- **Phase 2**: tên miền mới (giatocso.vn?) + redirect cũ; cập nhật docs/README.
- **Phase 3 (tuỳ chọn)**: rename package/registry khi có infra mới — có rollback plan.
- Nguyên tắc: không hard-code rename sớm; branding config qua SystemSettings (super admin có thể đổi display name) để mỗi tenant tuỳ chỉnh.

---

## NEXT ACTION

**Milestone đầu tiên: M0-P0 — Security Fixes (IDOR + tenant enforcement) + Production Cleanup**

**Tại sao**: Báo cáo tìm thấy lỗ hổng IDOR cross-tenant (mục 5.1-5.3) có thể lộ dữ liệu người sống giữa các gia phả — vi phạm trực tiếp yêu cầu "Không để dữ liệu tenant A rò sang tenant B". Triển khai tính năng mới trên nền có lỗ hổng sẽ nhân rộng rủi ro.

**Acceptance criteria** (đã rõ ở file): verifyAuth trả valid:false khi x-family-id không khớp; không còn route đọc theo id thiếu verify family; cemeteries bỏ query param; Zalo yêu cầu secret; test IDOR mới pass; 1038+ tests pass, lint 0, tsc sạch, build + deploy OK.

**Files/modules dự kiến ảnh hưởng**: utils/api/auth.ts, app/api/v1/persons/[id]/route.ts, stories/*, cemeteries, relationships, members, sync, me, stats, graves; utils/validateApiKey.ts; app/api/zalo/webhook/route.ts; __tests__/api/v1/idor-tenant.test.ts (mới); docs/migrations/v2.10.0_api_keys.sql (nếu per-family keys).

**Sau khi M1 hoàn thành**: M2 — Dashboard (session redirect, favorites, weather, notification center) theo backlog P1 #5-9.

> Lưu ý: Audit này dùng phương pháp đọc code trực tiếp. Một số subagent audit tự động bị fail do hạ tầng — các phát hiện trên đều được kiểm chứng trực tiếp bằng grep/read. Bước tiếp theo nên bắt đầu bằng fix P0 rồi chạy lại test đầy đủ trước khi ship.

---

## Tiến độ triển khai (cập nhật 2026-08-21)

- **M1 — Security (P0)** ✅ `2dffa7a` deployed: verifyAuth reject header mismatch; hasFamilyAccess/requireFamilyContext; persons/stories/cemeteries/relationships/graves/sync/stats/members tenant checks; tributes gated by public_memorial; 9 IDOR regression tests.
- **M2 — Dashboard** ✅ `6616975` deployed: session-aware / redirect; user_favorites table + API + UI; notifications table + API + NotificationBell; weather provider (Open-Meteo) + WeatherCard; lunar calendar entry.
- **M3 — Navigation** ✅ `449a30f` deployed: DesktopSidebar (lg+), BottomNav (mobile 5 mục + safe-area), route-aware AppShell.
- **M4 — Super Admin** ✅ `557b4eb` deployed: Platform tab (registration + feature flags weather/notifications/favorites) trong SystemSettings.
- **M5 — Lunar** ✅ `a75084a`: 11 regression tests (14/5/1993 → 23/3 nhuận, Tết, giao năm, leap year, không số âm).
- **M6 — Avatar Crop** ✅ `36fbb3e` deployed: AvatarCropDialog (zoom, drag, square, EXIF) trước upload.

- **M7 — Sharing** ✅ `cef80f6` deployed: ShareCard (QR + copy + download + privacy hint) trên family dashboard + member detail.
- **M8 — Social foundation** ✅ `b1aa938` deployed: activity-feed tenant guard + FamilyActivityFeed tổng hợp đa family trên home.

- **M9 — AI & Integrations** ✅ `bbf88a4` deployed: callAI timeout 30s + retry (429/5xx, 3 attempts, backoff); OPTIONS cleanup; tenant isolation + rate limit đã verify.
- **M10 — Branding & Docs** ✅ `d1434f9` deployed: display name Gia Phả OS → Gia Tộc Số (vi/en/zh, code literals, tests); session-summary/roadmap notes archived vào docs/archive/.

## ✅ Roadmap M1-M10 hoàn tất (2026-08-21)
Tất cả 10 milestone đã implement → test → commit → push → build → deploy → verify health trên giapha.go7s.net. 1058 Jest tests pass, lint 0, tsc clean, i18n 2934 keys.

## S9 — Nền tảng mạng xã hội (2026-08-22) ✅ `79cec9f` deployed
- **Groups**: bảng `groups` + `group_members` (owner/admin/member) + API CRUD (tenant isolation qua hasFamilyAccess); user tạo nhóm theo gia đình (chi, ban liên lạc, sự kiện...).
- **Newsfeed**: bảng `posts` (family + optional group) + API feed/CRUD (author hoặc family admin mới sửa/xóa); `NewsFeed` tổng hợp bài đăng từ tất cả gia đình user tham gia.
- **UI**: `/dashboard/groups` (tạo nhóm, chọn nhóm, đăng bài trong nhóm), `/dashboard/feed` (bảng tin tổng hợp).
- **Nav**: Bảng tin + Nhóm trong section Cộng đồng; i18n `social` (29 keys) + nav.feed/groups.

**Tiếp theo có thể**: reactions/comments trên posts, nhóm công khai có slug + QR, member claiming, feed trong home dashboard.

## S10 — Reactions, Comments, Group Pages & Home Newsfeed (2026-08-22) ✅ `2a6f6c0` + `aec8177` + `20d12c7` deployed
- **Reactions**: post_reactions (like/love/laugh/sad/prayer, toggle) + API + nút cảm xúc trong PostCard.
- **Comments**: post_comments (list/create) + API + inline comments trong PostCard.
- **Group slug + QR**: groups.slug tự sinh; group detail có link 'Trang nhóm & QR'.
- **Trang nhóm công khai** `/groups/[slug]`: private → 404 với người ngoài; public → hiển thị info + QR; chỉ member mới thấy bài đăng (privacy first); /groups thêm vào PUBLIC_ROUTES.
- **NewsFeed vào home dashboard** thay activity feed hệ thống.
- Migration v2.12.0_social_interactions.sql applied to prod.

## S11 — Mentions, Group Members, Post Share, Feed Search (2026-08-22) ✅ `ccb95b1` + `39500f4` deployed
- **Mentions**: posts.mentions (JSONB) tự parse @Tên khi đăng/sửa; người được nhắc (profile linked person) nhận notification 'Mention trong bài đăng'.
- **Group members**: API list/join/leave/remove (owner/admin remove được người khác); UI nút Tham gia/Rời nhóm + danh sách thành viên với badge role (👑🛡️👤).
- **Post share**: nút Chia sẻ copy deep link /dashboard/feed?post=ID; feed highlight bài được trỏ tới.
- **Feed search + phân trang**: API posts hỗ trợ q= (tìm nội dung) + before= (cursor) với hasMore/nextBefore; NewsFeed có ô tìm kiếm + nút Xem thêm.
- **UI consistency**: nav phủ mọi dashboard route; bỏ metadata title hard-code; group page nhận slug từ server (không window.location trong render).

## S12 — Social Polish: Notifications, Invites, Media, Moderation (2026-08-22) ✅ `e4ae549` deployed
- **Reaction/comment notifications**: tác giả bài nhận NotificationBell khi có người react/comment (skip self-action).
- **Group invite codes**: owner/admin tạo mã 8 ký tự; family member join bằng mã; UI input + generate.
- **Post media**: upload secure JPEG/PNG/WebP (10MB, sharp rotate + resize 1600px, rate limit); composer chọn ảnh; PostCard hiển thị ảnh.
- **Moderation**: report post + family admin hide/unhide; hidden post không hiện với non-admin.

## S13 — Moderation UI, Real Names, Invites, Group Gallery, Menu Completion (2026-08-23) ✅ `5921762` deployed
- **Moderation UI** `/dashboard/moderation` (admin-only nav): lọc theo trạng thái (open/resolved/dismissed/all), Resolve/Dismiss từng report; API `/api/v1/moderation/reports` GET/PATCH.
- **Tên thật group members**: members API join profiles→persons qua linked_person_id, hiển thị display_name thay vì ID rút gọn.
- **Notification mời nhóm**: khi member join bằng invite code, group owner nhận NotificationBell 'Thành viên mới trong nhóm'.
- **Group media gallery**: tab 'Thư viện ảnh' trong group detail — grid ảnh từ posts (API /api/v1/groups/[slug]/media).
- **Menu hoàn thiện 7 trang thiếu**: /dashboard/tree, couples, graves, announcements, branches, families, invitations — mỗi trang là index điều hướng đúng sang gia phả tương ứng.
- **Fix stats/lineage**: PLAIN_FIELDS bổ sung created_at/updated_at... (sửa lỗi Prisma orderBy createdAt trên Person snake_case — nguyên nhân 'Failed to fetch persons'); lineage bỏ guard admin-only client (editor dùng được).
- Member ShareCard chuyển sang collapsible: nút Chia sẻ gọn, QR chỉ hiện sau khi bấm.\n\n## S13 follow-up — Admin moderation, real names, invites, gallery, menu repair (2026-08-23) ✅ `e4f5d2b` deployed\n- Moderation API + `/dashboard/moderation`: report list, status filter open/resolved/dismissed/all, resolve/dismiss actions; admin-only nav.\n- Group member API/UI: real `display_name` from linked person; owner/admin role dropdown; owner remove action.\n- Group invite join notifies owner; group media tab/grid reads post images.\n- Missing menu index pages created: tree, couples, graves, announcements, branches, families, invitations.\n- Fixed Person plain snake_case timestamp mapping (`created_at`, `updated_at`) causing stats `Failed to fetch persons`; lineage no longer blocks editors with admin-only client guard.\n- Member QR collapsed behind Chia sẻ button.\n\n\n## S13 stats — Trang Thống kê được sắp xếp lại (2026-08-23) ✅ `a1a8bd0` deployed\n- **Phạm vi thống kê**: chip chọn 'Toàn dòng họ' hoặc từng chi/nhánh — mọi số liệu lọc theo branch.\n- **2 tabs**: Tổng quan (cards, độ tuổi, thế hệ, giới tính, hôn nhân) và Phân tích (tôn giáo, chi nhánh, tử vi, số liệu chi tiết, cặp đôi, biểu đồ năm/thập kỷ, huyết thống).\n- **Bỏ trùng lặp**: FamilyBookExport không còn hiển thị cạnh PDF wizard; header gọn chỉ còn tên gia đình.\n
## S13 stats v2 — Chọn gốc cây, số liệu người còn sống, người cô đơn + menu trang thật (2026-08-23) ✅ `59fccb7` deployed
- **Chọn người theo gốc cây**: picker mới 'Theo gốc cây' liệt kê mọi thành viên sắp xếp theo đời (Đời 1, 2, 3...); chọn một người → mọi số liệu thống kê quy về người đó + toàn bộ con cháu (BFS qua quan hệ cha-con).
- **Số liệu độ tuổi chỉ tính người còn sống**: trẻ em (0–10), thiếu niên (11–17), thanh niên (18–30), độc thân 18–30/31–40, người cao tuổi >70 — tất cả bỏ qua người đã mất (ghi chú 'Chỉ tính người còn sống' dưới khối độ tuổi).
- **Chưa xây dựng gia đình**: định nghĩa lại = còn sống + trong độ tuổi xây dựng gia đình (18–49) + chưa từng có quan hệ hôn nhân.
- **Người cô đơn**: thẻ + danh sách mới — còn sống, trên 40 tuổi, chưa vợ/chồng, chưa có con.
- **Menu trang thật (hết link đi nơi khác)**: /dashboard/couples (danh sách cặp đôi + tìm kiếm + link detail), /dashboard/graves (danh sách mộ phần theo thành viên), /dashboard/branches (thẻ chi/nhánh + số thành viên + trưởng chi), /dashboard/announcements (danh sách thông báo), /dashboard/invitations (tái sử dụng trang quản lý lời mời).
