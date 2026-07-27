# Design Specification: Family Dashboard Overhaul (v2.4.0)

**Date:** 2026-07-26  
**Author:** AI Agent (Superpowers Brainstorming)  
**Status:** Approved  
**Topic:** Family Dashboard (`/f/[slug]/dashboard`) Visual & Functional Overhaul  

---

## 1. Overview & Objectives

Currently, the Family Dashboard at `app/f/[slug]/dashboard/page.tsx` serves only as a simple navigation grid (portal/hub) containing links to Members, Tree, Events, Map, and Settings. It lacks rich data visualization, statistical summaries, upcoming event countdowns, and quick access to personal utility tools (Lunar Calendar, Feng Shui, Tu Vi, Date Picker).

### Goals
- **Transform `/f/[slug]/dashboard` into a fully functional, highly visual "Command Center"** for each individual family tree.
- **Maintain "Heritage Modern" Design System:** Use stone warm scales, teal/amber highlights, and `@phosphor-icons/react` duotone icons.
- **Ensure Responsive UX:** Optimize layout for both desktop (Bento Grid layout) and mobile (vertical stacked cards with swipeable/compact stats).
- **Parity Architecture:** Ensure seamless compatibility between **Cloud Mode (Supabase/RLS)** and **Self-hosted Mode (Prisma/PostgreSQL)** by utilizing the universal `getDb()` adapter.

---

## 2. Layout & UI Architecture (Bento Grid)

The page layout is structured into distinct, modular widgets using CSS Grid (`grid-cols-1 md:grid-cols-12`).

```
+-----------------------------------------------------------------------+
| Header: Family Name + Role Badge + Member Count + Data Health Bar   |
+-----------------------------------------------------------------------+
| Stats Row (4 Cards):                                                  |
| [Total Members]    [Generations]    [Gender Ratio]    [Deceased/Alive]|
+---------------------------------------------------+-------------------+
| Left Column (Span 7/8 on PC)                      | Right Column      |
|                                                   | (Span 5/4 on PC)  |
| +-----------------------------------------------+ | +---------------+ |
| | Quick Tools Panel                             | | | Mini Tree Card| |
| | [Lunar Calendar] [Tu Vi] [Feng Shui] [Good Day| | | (Shortcut)    | |
| +-----------------------------------------------+ | +---------------+ |
|                                                   |                   |
| +-----------------------------------------------+ | +---------------+ |
| | Upcoming Events Widget                        | | | Recent        | |
| | (Top 5 birthdays/death anniversaries < 30d)   | | | Activities    | |
| +-----------------------------------------------+ | | (Audit/Latest)| |
|                                                   | +---------------+ |
+---------------------------------------------------+-------------------+
| Bottom Navigation Grid (Existing 5 links as compact secondary bar)    |
+-----------------------------------------------------------------------+
```

### 2.1. Header & Data Health Widget
- Displays Family `name`, `description`, user membership role badge, and total member badge.
- **Data Health Bar:** A visual progress bar showing overall completeness of family data.
  - Formula: `(Members with birth date + Members with gender + Members with avatar / (Total * 3)) * 100%`.

### 2.2. Core Stats Row (4 Cards)
- **Total Members (`persons.length`)**
- **Generations Count:** Calculated from unique `generation` values (`new Set(persons.map(p => p.generation)).size`).
- **Gender Ratio:** Breakdown of Male (`gender === 'male'`) vs Female (`gender === 'female'`).
- **Deceased / Living:** Count of deceased (`is_deceased === true`) vs living members.

### 2.3. Quick Tools Panel (Tiện ích cá nhân & Dòng họ)
A horizontal quick-action bar linking directly to system utility features, styled natively within the family workspace context:
- **Lịch Âm (Lunar Calendar):** Links to `/dashboard/calendar` (or family context modal).
- **Tử Vi (Horoscope):** Links to `/dashboard/tuvi`.
- **Phong Thuỷ (Feng Shui):** Links to `/dashboard/fengshui`.
- **Xem Ngày Tốt (Good Date Finder):** Links to calendar/date utilities.

### 2.4. Upcoming Events Widget (Sự kiện sắp tới)
- Leverages the existing `computeEvents(persons, customEvents)` helper.
- Filters events occurring within the next 30 days (`daysUntil >= 0 && daysUntil <= 30`).
- Displays up to 5 items with badges indicating exact countdown (`Hôm nay`, `Ngày mai`, `Còn X ngày`).
- Distinguishes visually between Birthdays (`Cake` icon, amber), Death Anniversaries (`FlowerTulip` icon, purple), and Custom Events (`CalendarDots` icon, emerald).

### 2.5. Mini Tree Shortcut & Recent Activities Widget
- **Mini Tree Shortcut:** A styled promotional card with a family tree graphic background inviting users to view the interactive D3 chart (`/f/[slug]/tree`).
- **Recent Activities (Hoạt động gần đây):** Displays the 5 most recently created/updated family members or `audit_logs` entries to provide a sense of active community engagement.

---

## 3. Data Flow & Server Logic

### 3.1. Queries (`FamilyDashboardPage` Server Component)
To ensure optimal performance and avoid N+1 issues, data fetching is consolidated into a single `Promise.all` block after validating user membership:

```typescript
const db = getDb();
const [personsRes, customEventsRes] = await Promise.all([
  db.from("persons")
    .select("id, full_name, gender, is_deceased, birth_year, birth_month, birth_day, lunar_death_year, lunar_death_month, lunar_death_day, lunar_death_is_leap_month, generation, avatar_url, created_at, updated_at")
    .eq("family_id", family.id) // or branch_id if scoped
    .execute(),
  db.from("custom_events")
    .select("id, name, content, event_date, location, created_by")
    .eq("family_id", family.id)
    .execute()
]);
```

### 3.2. Processing & Calculation
All stats, upcoming event mapping, and health scores are computed server-side inside `FamilyDashboardPage` before rendering, passing clean, lightweight props or rendering directly in Server Components.

---

## 4. i18n Localization Strategy

To comply with the strict 0-missing-keys requirement across all 3 locales (`vi`, `en`, `zh`), new keys under namespace `dashboardFamily` or `families` will be added:
- `dataHealth`: "Độ hoàn thiện dữ liệu" / "Data Completeness" / "数据完整度"
- `stats.totalMembers`: "Tổng thành viên" / "Total Members" / "总成员"
- `stats.generations`: "Số thế hệ" / "Generations" / "代数"
- `stats.genderRatio`: "Tỷ lệ Nam / Nữ" / "Male / Female Ratio" / "男女比例"
- `stats.deceased`: "Đã khuất" / "Deceased" / "已故"
- `quickTools.title`: "Tiện ích & Tra cứu" / "Utilities & Lookup" / "实用工具与查询"
- `quickTools.lunar`: "Lịch Âm" / "Lunar Calendar" / "农历"
- `quickTools.tuvi`: "Tử Vi" / "Horoscope" / "紫微斗数"
- `quickTools.fengshui`: "Phong Thuỷ" / "Feng Shui" / "风水"
- `quickTools.goodDay`: "Xem Ngày" / "Auspicious Days" / "择日"
- `upcomingEvents.title`: "Sự kiện & Giỗ chạp sắp tới" / "Upcoming Events & Anniversaries" / "近期活动与纪念日"
- `upcomingEvents.empty`: "Không có sự kiện nào trong 30 ngày tới" / "No events in the next 30 days" / "未来30天内无活动"
- `recentActivity.title`: "Hoạt động mới nhất" / "Recent Activities" / "最新动态"

---

## 5. Security & Access Control

- Uses existing `getFamilyMembership(user.id, family.id)` to verify user role (`owner`, `admin`, `editor`, `member`).
- Owner-only actions (like archiving/deleting family) remain protected and conditionally rendered based on `membership.role === 'owner'`.
- All database calls use parameterized Supabase/Prisma queries enforced by the backend `getDb()` abstraction.

---

## 6. Testing & Quality Verification

- **Lint:** Run `pnpm lint` (`--max-warnings=0`) to ensure strict compliance.
- **Unit/Integration Tests:** Run `pnpm test` to verify no breaking changes across components and helpers.
- **Manual & E2E Verification:** Check layout in responsive viewport modes (mobile `375px`, tablet `768px`, desktop `1280px`). Ensure `computeEvents` executes accurately without throwing errors when missing optional date fields.
