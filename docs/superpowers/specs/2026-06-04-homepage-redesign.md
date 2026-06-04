# Homepage Redesign & Community — Design Spec

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this spec.

**Goal:** Rebuild Gia Phả OS landing page with a fresh professional design (blue color scheme, lunar calendar with Can Chi, featured families, community section) and add an optional community module for inter-family connections.

**Architecture:** Landing page is a Next.js Server Component (`app/page.tsx`) that renders `components/LandingPage.tsx` (replaces `MarketingHomepage`). Blue color palette replaces amber. Community section is conditionally rendered. Lunar calendar widget uses `utils/dateHelpers` + Can Chi lookup. Featured families fetch from DB (public-only). All i18n keys updated.

**Tech Stack:** Next.js 16 App Router, React 19, Tailwind CSS 4, `lunar-javascript` (existing), next-intl.

---

## 1. Design System — Blue Palette

### Color Tokens
```css
--primary:       #3b82f6   /* Blue 500 — primary action, links */
--primary-dark:   #1d4ed8   /* Blue 700 — hover, gradient */
--primary-light:  #eff6ff   /* Blue 50 — section background */
--border:         #dbeafe   /* Blue 100 — borders, dividers */
--accent-purple:  #7c3aed   /* Violet — lunar / Can Chi highlight */
--accent-gold:    #f59e0b   /* Amber — solar / Dương lịch */
--accent-red:    #dc2626   /* Red — death/reminder */
--text-dark:      #0f172a   /* Slate 900 */
--text-body:      #475569   /* Slate 600 */
--text-muted:     #94a3b8   /* Slate 400 */
--bg-page:        #f8fafc   /* Slate 50 — page background */
--bg-card:        #ffffff   /* White — card background */
```

### Typography
- Headlines: `Playfair Display` (serif) — keeps Vietnamese elegance
- Body/UI: `Inter` (existing)
- Font scale: same as current (title/3xl/2xl, h3/lg, body/sm, caption/xs)

---

## 2. Landing Page Sections (in order)

### 2.1 PublicHeader
- Minimal header: logo + nav links (Giới thiệu, Liên hệ) + Đăng nhập CTA
- Sticky on scroll with backdrop-blur
- Theme toggle (light/dark/system) — keep existing behavior

### 2.2 Hero Section
- **Headline:** "Gìn giữ <blue>ký ức</blue>, truyền lại <blue>cội nguồn</blue>"
- **Sub:** Short description (current content, can shorten)
- **CTA 1:** "Tạo gia phả miễn phí" → `/login` (primary blue button)
- **CTA 2:** "Khám phá cộng đồng" → `#community` (outline button)
- **Badge:** "Phiên bản 2.0 · Mã nguồn mở" pill
- Background: subtle blue gradient (`#eff6ff` → `#f8fafc`)

### 2.3 Lunar/Solar Calendar Widget (NEW — below hero)
Display inline below hero, always visible, no click needed:

```
┌─────────────────────────────────────────────────────────────────┐
│ ☀️ Thứ Năm, 04/06/2026  │ 🌙 20/04 nhuận · Năm Bính Ngọ  │ 🔮 Ngày Ất Tỵ — Hoàng Đạo │
└─────────────────────────────────────────────────────────────────┘
```

- **Dương lịch:** Weekday + DD/MM/YYYY, color: amber icon
- **Âm lịch:** DD/MM (+ "nhuận" if leap) + **năm Can Chi** (Bính Ngọ, Ất Tỵ...)
- **Ngày Can Chi:** Ất Tỵ (computed from solar date, colored violet)
- **Tiết khí:** current solar term name (Mang Chủng, Lập Hạ...) + date
- **Hoàng Đạo:** if today is a good day, show "Hoàng Đạo" badge
- Component: `components/LunarCalendarBadge.tsx` (server-rendered, no client state)
- Lunar conversion via `utils/dateHelpers` + existing `lunar-javascript`
- Can Chi lookup: use `utils/canChi.ts` (new file — maps 0-11 to heavenly stems, 0-11 to earthly branches)

### 2.4 Community Section (NEW — prominent)
Full-width section with blue background:

**Stats bar:**
```
152 dòng họ   |  12.4k thành viên  |  38 ghép nối thành công  |  1.2k tin nhắn
```

**Search bar:** "Tìm kiếm dòng họ, họ tộc, địa danh..." → links to `/community`

**Featured families grid (3–6 cards):**
Each card shows:
- Family avatar/banner (gradient color or uploaded image)
- Family name + region
- Member count + generation count
- Founder's founding year with Can Chi (e.g., "Tổ: Canh Tý (1960)")
- **"Kết nối"** button → sends friend/connection request
- **"Xem công khai"** link → navigates to `/f/[slug]`

**Map placeholder:** Bản đồ dòng họ Việt Nam (future: interactive Leaflet map showing family distribution)

**Tính năng mới panel:**
- 💬 Nhắn tin liên dòng họ
- 🔗 Ghép nối gia phả (tìm dòng họ cùng họ, gốc)
- 📢 Diễn đàn dòng họ

### 2.5 Features Grid
- 3-column grid, all 12 features from current page
- Each feature card: icon + title + description
- Replace amber icons with appropriate colors (existing approach)
- Cards have blue border, hover shadow, `border-blue-100`

### 2.6 How It Works
- 3 steps with numbered circles (blue gradient background)
- Keep existing steps content
- Background: `#eff6ff` gradient

### 2.7 Featured Families CTA
- If user not logged in: "Tham gia cộng đồng" CTA
- If logged in: "Quản lý gia phả của bạn" → `/dashboard`

### 2.8 Pricing Table
- Keep existing `PricingTable` component, update colors to blue

### 2.9 Footer
- Keep existing `Footer` component
- Add link to `/community` in nav

---

## 3. Lunar & Can Chi — Technical Details

### 3.1 Can Chi Lookup Table

```typescript
// utils/canChi.ts
export const HEAVENLY_STEMS = ['Giáp','Ất','Bính','Đinh','Mậu','Ký','Canh','Tân','Nhâm','Quý'];
export const EARTHLY_BRANCHES = ['Tý','Sửu','Dần','Mão','Thìn','Tỵ','Ngọ','Mùi','Thân','Dậu','Tuất','Hợi'];

export function getCanChiYear(lunarYear: number): string {
  // 1984 = Giáp Tý → base offset
  const offset = (lunarYear - 1984 + 120) % 10;
  const stem = HEAVENLY_STEMS[(lunarYear - 4) % 10]; // 0-based stem
  const branch = EARTHLY_BRANCHES[(lunarYear - 4) % 12]; // 0-based branch
  return `${stem}${branch}`;
}

export function getCanChiDay(solarDate: Date): string {
  // Full Can Chi day calculation using solar date
  // Use Chinese calendar algorithm (days since 1 Jan 1900 mod 60)
  const daysSince1900 = Math.floor((solarDate.getTime() - new Date(1900,0,1).getTime()) / 86400000);
  const stem = HEAVENLY_STEMS[((daysSince1900 % 10) + 10) % 10];
  const branch = EARTHLY_BRANCHES[((daysSince1900 % 12) + 12) % 12];
  return `${stem}${branch}`;
}

export function getHoangDaoDay(solarDate: Date): boolean {
  // Returns true if solarDate is a Hoàng Đạo day (Trueday or good day)
  // Uses day branch index: Tý(0), Sửu(1), Dần(2) → Ngọ(6) is Hoàng Đạo
  const days = Math.floor((solarDate.getTime() - new Date(1900,0,1).getTime()) / 86400000);
  const branch = ((days % 12) + 12) % 12;
  return [2, 6, 9].includes(branch); // Dần, Ngọ, Thân = Hoàng Đạo
}

export function getCurrentSolarTerm(): { name: string; date: string } | null {
  // Returns the current or upcoming solar term (24 solar terms)
  // Use precomputed table of dates for current year
}
```

### 3.2 LunarCalendarBadge Component

```tsx
// components/LunarCalendarBadge.tsx
import { getCanChiYear, getCanChiDay, getHoangDaoDay } from '@/utils/canChi';
import { Solar, Lunar } from 'lunar-javascript';

export default async function LunarCalendarBadge() {
  const today = new Date();
  const solar = Solar.fromDate(today);
  const lunar = solar.getLunar();
  const canChiYear = getCanChiYear(lunar.getYear());
  const canChiDay = getCanChiDay(today);
  const isHoangDao = getHoangDaoDay(today);
  const day = String(lunar.getDay()).padStart(2, '0');
  const month = String(Math.abs(lunar.getMonth())).padStart(2, '0');
  const isLeap = lunar.getMonth() < 0;

  return (
    <div className="flex items-center gap-4 flex-wrap justify-center">
      <span>☀️ {formatSolarDate(today)}</span>
      <span>🌙 {day}/{month}{isLeap ? ' nhuận'} · Năm {canChiYear}</span>
      <span>🔮 {canChiDay}{isHoangDao ? ' — Hoàng Đạo' : ''}</span>
    </div>
  );
}
```

---

## 4. Community Module

### 4.1 Data Model

```sql
-- Family connections / friendships between families
CREATE TABLE family_connections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_family_id UUID NOT NULL REFERENCES families(id),
  target_family_id UUID NOT NULL REFERENCES families(id),
  status TEXT NOT NULL DEFAULT 'pending', -- pending / accepted / rejected
  message TEXT, -- optional intro message
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(requester_family_id, target_family_id)
);

-- Family profile (public info for community listing)
CREATE TABLE family_public_profiles (
  family_id UUID PRIMARY KEY REFERENCES families(id),
  display_name TEXT NOT NULL,
  region TEXT, -- e.g., "Ninh Bình", "Hải Dương"
  founder_name TEXT,
  founding_year INTEGER, -- year family started using Gia Phả OS
  avatar_url TEXT,
  banner_color TEXT, -- for gradient background if no banner
  is_listed_public BOOLEAN DEFAULT false, -- opt-in to community listing
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX ON family_connections(requester_family_id);
CREATE INDEX ON family_connections(target_family_id);
CREATE INDEX ON family_public_profiles(is_listed_public) WHERE is_listed_public = true;
```

### 4.2 Community Pages

| Route | Description |
|---|---|
| `/community` | Public community hub — browse families, search |
| `/community/[familyId]` | Public family profile for community viewing |
| `/dashboard/connections` | Manage family connections (accept/reject) |
| `/dashboard/community-settings` | Toggle "Listed in community", edit public profile |

### 4.3 Community Hub (`/community`)
- Stats bar at top
- Search bar (by family name, region)
- Filterable list of public family profiles
- Each card: avatar + name + region + member count + "Kết nối" + "Xem"

### 4.4 Connection Flow
1. User A clicks "Kết nối" on family B's card
2. Creates `family_connection` row with `status: pending`
3. Admin of family B receives notification
4. Admin accepts → status becomes `accepted`
5. Both families can now see each other's public info + send messages

### 4.5 Messages Between Families (v1 — simple)
- Simple threaded comments on each family connection
- No real-time chat needed for v1
- Table: `family_connection_messages(id, connection_id, sender_user_id, content, created_at)`

---

## 5. i18n Keys to Update

Add new keys to `messages/vi.json`, `messages/en.json`, `messages/zh.json`:

```json
"landing": {
  "communityTitle": "Cộng đồng dòng họ",
  "communityDesc": "Kết nối với {count} dòng họ trên toàn quốc",
  "searchFamilies": "Tìm kiếm dòng họ, họ tộc, địa danh...",
  "connectFamily": "Kết nối",
  "viewPublic": "Xem công khai",
  "familyCount": "{count} thành viên",
  "generationCount": "{count} thế hệ",
  "founderYear": "Tổ: {canChi} ({year})",
  "foundIn": "Khởi tạo: {canChi} ({year})",
  "lunarYear": "Năm {canChi}",
  "hoangDao": "Hoàng Đạo",
  "upcomingFeatures": "Tính năng sắp ra mắt",
  "msgConnect": "Nhắn tin liên dòng họ",
  "msgMerge": "Ghép nối gia phả",
  "msgForum": "Diễn đàn dòng họ",
  "mapFamilies": "Bản đồ dòng họ Việt Nam",
  "joinCommunity": "Tham gia cộng đồng",
  "alreadyJoined": "152 dòng họ đã tham gia. Kết nối gia tộc bạn ngay hôm nay."
}
```

---

## 6. Implementation Order

1. **Can Chi utility** — `utils/canChi.ts`
2. **LunarCalendarBadge component** — embedded in landing page
3. **Color system** — update Tailwind config + CSS variables (replace amber with blue)
4. **Landing page components** — rewrite `components/MarketingHomepage.tsx` into `components/LandingPage.tsx` with blue palette
5. **App/page.tsx** — update import to use `LandingPage`
6. **Community database schema** — migration file
7. **Public family profile table** + API endpoints
8. **Community hub page** — `/community`
9. **Family connection flow** — API + UI
10. **Community settings** — toggle listing + profile editor
11. **i18n** — update all 3 locale files
12. **Footer + Header** — update nav to include `/community`

---

## 7. Self-Review Checklist

- [ ] No placeholders or TODOs — all features described in sufficient detail
- [ ] Blue color palette applied consistently to all sections
- [ ] Can Chi correctly computed for year and day
- [ ] LunarCalendarBadge renders server-side with no client state
- [ ] Community section is opt-in (families must enable `is_listed_public`)
- [ ] Connection flow respects privacy (only public info shared)
- [ ] All new i18n keys mapped to vi/en/zh
- [ ] Feature grid still covers all 12 features
- [ ] Landing page uses existing components where possible (PricingTable, Footer, PublicHeader)