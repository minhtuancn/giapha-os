# Product UX/UI Audit — 2026-08

## Scope
Audit product IA, shell, guest/home, genealogy, community, gallery, profile, responsiveness and production readiness. Source review complete for routes and shell. Browser verification is required during each implementation phase.

## Route inventory

### Guest/public
- `/`: guest landing; authenticated users redirect to `/dashboard`
- `/about`, `/login`, `/register`, `/join`, `/families`, `/community`
- `/f/[slug]/*`: public family routes
- `/memorial/*`: public memorial routes

### Personal/application
- `/dashboard`: personal home
- `/dashboard/feed`, `/dashboard/gallery`, `/dashboard/announcements`
- `/dashboard/preferences`, `/dashboard/settings`, `/dashboard/families`, `/dashboard/invitations`

### Genealogy
- `/dashboard/members`, `/dashboard/tree`, `/dashboard/lineage`, `/dashboard/branches`
- `/dashboard/couples`, `/dashboard/couples/[pairId]`, `/dashboard/kinship`
- `/dashboard/stats`, `/dashboard/timeline`

### Family life and memorial
- `/dashboard/events`, `/dashboard/events/[id]`, `/dashboard/family-events`, `/dashboard/family-events/[id]`
- `/dashboard/calendar`, `/dashboard/graves`, `/dashboard/map`, `/dashboard/cemetery-map`, `/dashboard/history`

### Tools/data
- `/dashboard/data`, `/dashboard/fengshui`, `/dashboard/tuvi`, `/dashboard/ai-relationship`

### Administration
- `/admin` plus users, families, subscriptions, analytics, bots, privacy, system settings, API keys, kinship terms, admin units and reminder logs
- family-level `/dashboard/users`, `/dashboard/moderation`, `/dashboard/settings`

## Current navigation inventory

`components/navConfig.ts` drives desktop and mobile menus.

1. Genealogy: dashboard, tree, members, lineage, stats, couples
2. Events: timeline, events, family events, calendar
3. Graves: graves, cemetery map, map
4. Tools: astrology, feng shui, kinship, AI relationship
5. Community: gallery, feed, groups, announcements, branches, families, invitations
6. Administration: users, history, settings, moderation, data, preferences

Shell: `AppShellInner`, `TopNav`, `DesktopSidebar`, `MobileSidebar`, `BottomNav`, `HeaderMenu`, `DashboardOverflowMenu`, `FamilySelector`, `GlobalSearch`, `AdvancedSearch`, `NotificationBell`.

## Findings

### P0 — navigation and shell
- Desktop sidebar is correct primary navigation, but six groups and specialist tools create too much cognitive load.
- Topbar still has multiple utility/menu surfaces. Runtime audit must confirm duplicate menu affordances between `MobileSidebar`, `DashboardOverflowMenu`, and `HeaderMenu`.
- Adjacent concepts need ownership: timeline/events/family-events/calendar; graves/map/cemetery-map; branches/families; settings/preferences.
- Dashboard page adds `min-h-screen bg-stone-50` inside an already colored shell. This can create double backgrounds and scrolling layers.
- Mobile bottom nav has sound five-slot shape but needs checks for drawer uniqueness, safe-area and content clearance.

### P1 — home and guest
- `app/page.tsx` correctly redirects authenticated visitors to `/dashboard`.
- Personal home has relevant family/event/feed data, but weather and fortune compete with daily family work.
- Default-family count and plan tier are fetched twice. Reuse initial per-family results.
- Up to nine family quick links exceeds 4–6 primary daily actions.

### P1 — information architecture
- Verify family context persistence and family-scoped queries on every core route.
- Community/gallery/announcements/family-events overlap. Gallery must be cross-system, not separate dead-end screens.
- Account, genealogy person and community identity must be separated during profile audit.

### P1 — completion
- Classify `TODO`, `FIXME`, `coming soon`, `not implemented`, `demo`, `mock`, `sample`, `lorem`, `disabled`; form placeholders and test fixtures are not production dead ends.
- Verify loading/error/empty states for gallery, feed, stats, groups and family switching.
- Check `vi`, `en`, `zh` missing/orphan keys after each UI change.

### P2 — consistency
- Standardize page headers, spacing, action height, icon labels, focus styles, drawers/dialogs and dark surfaces.
- Check chart/table overflow and bottom navigation at 360/390px.

## Target IA

### Desktop sidebar
- Tổng quan: Trang chủ, Bảng tin
- Gia phả: Thành viên, Cây gia phả, Nhánh, Quan hệ, Thống kê
- Đời sống dòng họ: Sự kiện, Lịch, Thông báo, Ảnh
- Mộ phần: Danh sách mộ, Bản đồ
- Cộng đồng: Nhóm
- Quản trị: permission-based items

Specialist tools move to utility/settings surfaces unless source/runtime evidence proves daily use.

### Top utility bar
Family context, one global search, notifications and account menu. No second navigation list.

### Mobile
Bottom nav: Trang chủ, Gia phả, Bảng tin, Ảnh, Menu. One Menu drawer owns all remaining navigation and account utilities.

## Priority
- **P0:** runtime shell audit, unify background, simplify nav, enforce one mobile drawer.
- **P1:** page header, personal-home query/action cleanup, family context.
- **P1:** gallery/feed/stats/profile workflow states.
- **P2:** responsive, accessibility, i18n, performance and E2E.

## Browser matrix
Verify `/`, `/dashboard`, members, tree, stats, events, gallery, feed, groups, graves, cemetery map and profile at 1440, 1280, 768, 390 and 360px. Record screenshots, console, failed requests, overflow, sticky overlap, drawer behavior and accessible names.
