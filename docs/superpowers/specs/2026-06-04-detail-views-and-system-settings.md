# Detail Views & System Settings — Design Spec

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this spec task-by-task.

**Goal:** Add full detail-view pages for all system entities and a professional System Settings panel with localization, date formatting, lunar calendar support, and theme/UI configuration.

**Architecture:** Route-per-entity detail pages (`/dashboard/{entity}/[id]`) using Server Components + Prisma fetch. Shared detail components library. System Settings stored as key-value in `system_settings` table, cached and exposed via a singleton `SettingsProvider`. A centralized `format` utility respects the active settings for dates (solar + lunar), numbers, currency, and locale. Admin-only settings page with sectioned form. Lunar calendar display uses an offline Am-Duong conversion library.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript strict, Prisma (PostgreSQL), Tailwind CSS 4, `lunar-javascript` (or equivalent offline lunar converter), Server Components by default.

---

## 1. Entity Detail Views — Complete List

### 1.1 Existing (upgrade/restyle)
| Entity | Route | Notes |
|---|---|---|
| Person (Member) | `/dashboard/members/[id]` | Already exists — restyle to new pattern |
| Settings | `/dashboard/settings/*` | Reorganize into unified panel |

### 1.2 New Detail Pages
| # | Entity | Route | Key Data to Show |
|---|---|---|---|
| 1 | User | `/dashboard/users/[id]` | Profile, role, login history, preferences, associated families |
| 2 | Branch | `/dashboard/branches/[id]` | Root person, member count, color/icon, members list |
| 3 | Custom Event | `/dashboard/events/[id]` | Type, dates (solar+lunar), description, persons involved, photos |
| 4 | Family Event | `/dashboard/family-events/[id]` | Event type (gio_ho/cuoi/hoi/tang), dates, attendees, photos |
| 5 | Grave | `/dashboard/graves/[id]` | Person, burial type, GPS map, cemetery, timeline events, photos |
| 6 | Invitation | `/dashboard/invitations/[id]` | Token, status (pending/accepted/expired), invited email/phone, created by |
| 7 | Announcement | `/dashboard/announcements/[id]` | Title, content, pinned status, publish date, target audience |
| 8 | Family | `/dashboard/families/[id]` | Name, code, members list, settings, subscription |
| 9 | Bot Config | `/dashboard/bots/[id]` | Platform (Telegram/Zalo), token, AI model, usage stats, conversation log |

### 1.3 Admin Detail Pages
| # | Entity | Route | Notes |
|---|---|---|---|
| 10 | System User | `/admin/users/[id]` | Full user data, activity log, subscription, admin actions (suspend) |
| 11 | Subscription | `/admin/subscriptions/[id]` | Plan, quota, billing, AI usage |
| 12 | API Key | `/admin/api-keys/[id]` | Key, owner, permissions, rate-limit, usage |
| 13 | Reminder Log | `/admin/reminder-logs/[id]` | Type, recipient, status, attempts, error |
| 14 | AI Usage | `/admin/ai-settings/[id]` | Model, token usage, cost, user |

### 1.3 Component Pattern (Reusable Detail UI)

```
components/detail/
├── DetailPage.tsx           — Wrapper with breadcrumb, header, sections
├── DetailHeader.tsx         — Avatar/icon + title + status badge + action buttons
├── DetailSection.tsx        — Card with optional title + content
├── DetailField.tsx          — Single field: label + value (auto-format via Settings)
├── DetailTimeline.tsx       — Chronological timeline of events for entity
├── DetailRelationships.tsx  — Related entities list
├── DetailSkeleton.tsx       — Loading skeleton
├── DetailError.tsx          — Error state with retry
├── DetailEmpty.tsx          — "No data" state
├── DetailBreadcrumb.tsx     — Auto-generated breadcrumb
└── index.ts                 — Re-exports
```

### 1.4 Data Flow (per detail page)

```
app/dashboard/{entity}/[id]/page.tsx (Server Component)
├── import { getDb } from "@/lib/db"
├── import { getProfile } from "@/utils/auth/queries"
├── fetch entity by id
├── check role-based access
├── if not found → notFound()
├── if forbidden → redirect()
└── render DetailPage<Props>

lib/api/entity.ts (optional — shared fetch helpers)
├── getEntityById(id, include?)
└── getEntityRelations(id, type?)
```

---

## 2. System Settings

### 2.1 Data Model

```sql
-- Add to system_settings table or use existing key-value pattern
-- Columns: key (text PK), value (jsonb), updated_at (timestamptz), updated_by (uuid)

INSERT INTO system_settings (key, value) VALUES
('general', '{"site_name": "Gia Phả OS", "timezone": "Asia/Ho_Chi_Minh", "theme": "system"}'::jsonb),
('localization', '{"locale": "vi", "date_format": "DD/MM/YYYY", "number_format": "vi", "time_format": "HH:mm"}'::jsonb),
('currency', '{"code": "VND", "decimal_places_VND": 0, "decimal_places_default": 2, "symbol_position": "suffix"}'::jsonb),
('calendar', '{"default_view": "both", "lunar_enabled": true, "lunar_region": "VN"}'::jsonb);
```

### 2.2 Setting Categories

#### 2.2.1 General
- **Site Name:** text input
- **Theme:** Sáng / Tối / Tự động
- **Múi giờ:** dropdown (default UTC+7)

#### 2.2.2 Localization
- **Ngôn ngữ:** Tiếng Việt / English / 中文
- **Định dạng ngày:** DD/MM/YYYY / MM/DD/YYYY / YYYY-MM-DD
- **Định dạng giờ:** HH:mm / hh:mm A
- **Định dạng số:** 1.234,56 (VN) / 1,234.56 (US)

#### 2.2.3 Currency
- **Tiền tệ:** VND / USD / (mở rộng)
- **Số thập phân VND:** 0 (fixed per request)
- **Số thập phân mặc định:** 0-4
- **Vị trí ký hiệu:** Trước / Sau số

#### 2.2.4 Calendar & Lunar
- **Hiển thị ngày mặc định:** Chỉ Dương / Chỉ Âm / Cả hai (Dương chính Âm phụ) / Cả hai (Âm chính Dương phụ)
- **Âm lịch:** Bật / Tắt
- **Khu vực Âm lịch:** Việt Nam (UTC+7) / Trung Quốc (UTC+8)

### 2.3 Settings Route Structure

```
app/admin/
├── system-settings/            ← Trang chính (tabbed)
│   ├── page.tsx                → Điều hướng tới general
│   └── tabs/
│       ├── general/page.tsx    → General settings form
│       ├── localization/page.tsx → Localization form
│       ├── currency/page.tsx   → Currency form
│       └── calendar/page.tsx   → Calendar & lunar form
│
├── layout.tsx                  → Admin layout (sidebar)
└── ...
```

Alternative: Single-page tabbed form with `useSearchParams`. Choose based on preference.

### 2.4 Settings Runtime — Client Cache

```typescript
// lib/settings/cache.ts
// Fetched once, cached in module scope, invalidated on mutation via revalidatePath
// Used by format functions and by <SettingsProvider>

interface SystemSettings {
  general: { siteName: string; timezone: string; theme: 'light' | 'dark' | 'system' }
  localization: { locale: string; dateFormat: string; numberFormat: string; timeFormat: string }
  currency: { code: string; decimalPlacesVND: number; decimalPlacesDefault: number; symbolPosition: 'prefix' | 'suffix' }
  calendar: { defaultView: 'solar' | 'lunar' | 'both-primary-solar' | 'both-primary-lunar'; lunarEnabled: boolean; lunarRegion: 'VN' | 'CN' }
}
```

---

## 3. Format Utility (Trung tâm)

```typescript
// utils/format.ts — All format functions read from settings cache

export function formatDate(date: Date | string, options?: { showLunar?: boolean }): string
  // Returns: "04/06/2026" or "04/06/2026 (20/04 AL)" based on settings.calendar.defaultView

export function formatDateTime(date: Date | string): string
  // Combines formatDate + time, respects locale

export function formatNumber(num: number, options?: { decimals?: number }): string
  // Returns: "1.234.567,89" (vi) or "1,234,567.89" (en)

export function formatCurrency(amount: number, currencyCode?: string): string
  // VND: "100.000 ₫" (0 decimals)
  // USD: "$ 1,234.56" (2 decimals)

export function toLunarDate(solarDate: Date): LunarDate | null
  // Uses lunar-javascript to convert solar → lunar

export function formatLunar(lunarDate: LunarDate): string
  // Returns: "20/04 Âm lịch" or "20/4 AL"
```

### 3.1 Lunar Conversion Library

Use `lunar-javascript` (offline, based on Vietnamese calendar algorithm by Ho Ngoc Duc). Already convention in this project: DB stores both `lunar_date` alongside `date`. The library adds runtime conversion for display.

---

## 4. UI/UX Guidelines

- **Card-based layout:** Mỗi section của detail page là một card với tiêu đề rõ ràng.
- **Grid fields:** DetailField tự động dàn grid 2-4 cột tùy độ dài (responsive: 1 col trên mobile).
- **Status badges:** Màu sắc chuẩn (xanh=active, đỏ=suspended, vàng=pending, xám=inactive).
- **Breadcrumb:** Luôn hiển thị trên đầu mỗi detail page.
- **Actions:** Nút Edit / Delete ở góc phải header, hiện dựa trên role.
- **Loading skeleton:** Mỗi detail page có skeleton riêng theo layout.
- **Error handling:** Nếu fetch lỗi → detail error card + nút thử lại.
- **Empty state:** Nếu entity không có dữ liệu cho section → empty state với icon + message.
- **Optimistic updates:** Sau khi Edit qua form, revalidate `revalidatePath` để update UI.
- **Responsive:** Tất cả detail views hoạt động trên mobile (768px+).

---

## 5. Related API Enhancements

| Endpoint | Action |
|---|---|
| `GET /api/v1/users/[id]` | NEW — user detail |
| `GET /api/v1/branches/[id]` | NEW — branch detail |
| `GET /api/v1/events/[id]` | NEW — custom event detail |
| `GET /api/v1/family-events/[id]` | NEW — family event detail |
| `GET /api/v1/graves/[id]` | NEW — grave detail (expand existing) |
| `GET /api/v1/invitations/[id]` | NEW — invitation detail |
| `GET /api/v1/announcements/[id]` | NEW — announcement detail |
| `GET /api/v1/families/[id]` | NEW — family detail |
| `GET /api/v1/settings` | NEW — get all system settings |
| `PUT /api/v1/settings` | NEW — update system setting key |

---

## 6. Implementation Order (Tasks)

1. **System Settings foundation** — DB schema + `lib/settings/` cache + API
2. **Format Utility** — `utils/format.ts` (date, number, currency, lunar)
3. **Detail UI Components** — `components/detail/*`
4. **Settings Admin Page** — Tabbed form, all categories
5. **User Detail View** — `/dashboard/users/[id]`
6. **Branch Detail View** — `/dashboard/branches/[id]`
7. **Custom Event Detail View** — `/dashboard/events/[id]`
8. **Family Event Detail View** — `/dashboard/family-events/[id]`
9. **Grave Detail View** — `/dashboard/graves/[id]`
10. **Invitation Detail View** — `/dashboard/invitations/[id]`
11. **Announcement Detail View** — `/dashboard/announcements/[id]`
12. **Family Detail View** — `/dashboard/families/[id]`
13. **Bot Config Detail View** — `/dashboard/bots/[id]`
14. **Admin Detail Views** — System users, Subscriptions, API Keys
15. **Restyle existing Member Detail** — Apply new pattern

---

## 7. Self-Review Checklist

- [ ] No placeholders or TODOs
- [ ] All entity detail views specified
- [ ] System settings stored in existing `system_settings` table
- [ ] Lunar calendar display with offline conversion
- [ ] Format utility covers all requested cases (dates, numbers, currency, VND decimal 0)
- [ ] Role-based access respected (admin/editor/member)
- [ ] Loading, error, empty states planned
- [ ] Component library is reusable
- [ ] API endpoints mapped
- [ ] Each task is an independent unit
