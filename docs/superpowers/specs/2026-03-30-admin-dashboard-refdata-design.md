# Admin Dashboard, Reference Data & Calendar System — Design Spec

**Ngày:** 2026-03-30
**Trạng thái:** Approved
**Phiên bản mục tiêu:** v2.2.0

---

## Tổng quan

Spec này bao gồm 4 subsystem độc lập, được implement qua 4 plan file riêng:

| Plan | Nội dung |
|---|---|
| Plan A | Admin Dashboard (stat cards + analytics) + Management (Users, Families, Bots, Subscriptions) |
| Plan B | Kinship Terms Management (xưng hô theo vùng miền) |
| Plan C | Administrative Units (đơn vị hành chính: tỉnh + xã) |
| Plan D | Lunar/Solar Calendar System (âm/dương lịch + Can Chi + cron) |

---

## Plan A — Admin Dashboard & Management Pages

### Mục tiêu

Nâng cấp `/admin` thành dashboard thực sự với stat cards + mini chart; thêm trang analytics đầy đủ; thêm 4 trang quản lý mới.

### Architecture

- Tất cả trang admin: Server Components, guard bằng `getIsAdmin()` redirect về `/dashboard`
- Analytics charts: `AnalyticsClient.tsx` duy nhất dùng `'use client'` (Recharts cần browser)
- Data analytics: API route `/api/admin/analytics?period=30|90|365` trả JSON
- Stat cards trên `/admin`: `getDb()` trực tiếp, queries song song với `Promise.all`
- Mini bar chart trên `/admin`: CSS thuần (không cần Recharts)

### File Map

| File | Action | Mô tả |
|---|---|---|
| `app/admin/page.tsx` | Sửa | Thêm stat cards + mini CSS chart |
| `app/admin/analytics/page.tsx` | Tạo | Shell server component |
| `app/admin/analytics/AnalyticsClient.tsx` | Tạo | `'use client'` — 4 Recharts charts |
| `app/admin/users/page.tsx` | Tạo | User management (move + enhance từ /dashboard/users) |
| `app/admin/families/page.tsx` | Tạo | Family management |
| `app/admin/bots/page.tsx` | Tạo | Bot health + retry |
| `app/admin/subscriptions/page.tsx` | Sửa | Thêm reset history |
| `app/api/admin/analytics/route.ts` | Tạo | Analytics data API |
| `docs/migrations/v2.2.0-ai-usage-events.sql` | Tạo | Bảng ai_usage_events |
| `apps/api/prisma/schema.prisma` | Sửa | Thêm AiUsageEvent model |
| `lib/db/prisma-adapter.ts` | Sửa | Thêm ai_usage_events mapping |

### Data Model mới

```sql
-- Track từng AI request để vẽ chart theo thời gian
CREATE TABLE ai_usage_events (
  id           UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id      UUID REFERENCES auth_users(id) ON DELETE SET NULL,
  family_id    UUID REFERENCES families(id) ON DELETE SET NULL,
  model        TEXT NOT NULL,
  tokens_used  INTEGER,
  request_type TEXT CHECK (request_type IN ('chat','summary','search','other')),
  created_at   TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX ON ai_usage_events (created_at DESC);
CREATE INDEX ON ai_usage_events (family_id);
```

```sql
-- Reset history cho subscription (thêm cột)
ALTER TABLE subscriptions ADD COLUMN reset_history JSONB NOT NULL DEFAULT '[]';
```

### /admin — Dashboard Home (rewrite)

**Stat cards (4):** Total Users (+ delta tháng này), Total Families (+ total persons), AI Quota % (progress bar + số tuyệt đối), Reminder Success % (+ số lỗi tuần này)

**Mini bar chart (CSS):** AI requests 7 ngày gần nhất, data từ `ai_usage_events GROUP BY DATE(created_at)`, link "Xem chi tiết →" sang `/admin/analytics`

**Link cards compact (2 cột):** Giữ 4 trang hiện có (AI Settings, Subscriptions, Reminder Logs, System Settings) + thêm Users, Families, Bots. Bỏ disabled Analytics (đã có trang riêng).

Tất cả queries chạy song song:
```typescript
const [users, families, aiQuota, reminderStats, aiLast7Days] = await Promise.all([...])
```

### /admin/analytics — Analytics Page

**Date range selector:** 30 ngày / 90 ngày / 365 ngày — state qua URL search param `?period=30`

**4 biểu đồ Recharts:**
1. `BarChart` — AI Requests theo ngày (`ai_usage_events GROUP BY DATE`)
2. `LineChart` — User mới theo tháng (`auth_users GROUP BY DATE_TRUNC('month', created_at)`)
3. `PieChart` — Reminder status (sent / failed / pending từ `reminder_logs`)
4. `AreaChart` — Gia phả mới theo tháng (`families GROUP BY DATE_TRUNC('month', created_at)`)

API route `/api/admin/analytics?period=30` trả:
```typescript
{
  aiUsageByDay: { date: string; count: number }[]
  userGrowthByMonth: { month: string; count: number }[]
  reminderStats: { sent: number; failed: number; pending: number }
  familiesByMonth: { month: string; count: number }[]
}
```

### /admin/users — User Management

**Filter tabs:** Tất cả / Chờ duyệt (badge count) / Bị khoá

**Table columns:** Tên + email, Role (badge), Trạng thái (badge), Thao tác

**Thao tác per row (dropdown):** Đổi role (admin/editor/member), Approve (nếu pending), Khoá/Mở khoá, Xoá tài khoản

**Server actions:** `approveUser(id)`, `setUserRole(id, role)`, `toggleUserActive(id)`, `deleteUser(id)` — tất cả gọi RPC functions đã có trong DB (`set_user_role`, `set_user_active_status`, `delete_user`)

**Tạo user mới:** Modal form (email + password + role) → gọi `admin_create_user` RPC

### /admin/families — Family Management

**Filter tabs:** Active / Archived / Xoá mềm (đang đếm ngược 30 ngày)

**Table columns:** Tên family + slug, Số thành viên, Trạng thái, Is Template, Thao tác

**Thao tác:** Toggle template, Force archive, Force delete ngay (bỏ qua 30 ngày grace period), Xem members

**Server actions:** `setFamilyTemplate(id, bool)` (đã có), `adminArchiveFamily(id)`, `adminForceDelete(id)` — xoá vĩnh viễn + cascade members

**Chi tiết family:** Trang `/admin/families/[id]` — list members, owner, ngày tạo

### /admin/bots — Bot Management

**List bots:** Tên bot, platform (Zalo/Telegram), gia phả liên kết, trạng thái (online/offline), số reminder tháng này, số lỗi gần nhất

**Failed reminders section:** List các reminder bị lỗi — tên sự kiện, platform, ngày dự kiến, error message, nút Retry

**Server action:** `retryFailedReminder(reminderId)` — đổi status về 'pending', cron sẽ pick up lần sau

**Test gửi:** Nút "Test gửi" per bot → gọi webhook test endpoint

### /admin/subscriptions (enhanced)

Giữ UI hiện tại, thêm:
- **Reset history table:** Ai reset, lúc nào, quota tại thời điểm reset
- Mỗi lần `resetQuota()` → append vào `subscriptions.reset_history` JSONB array

---

## Plan B — Kinship Terms Management

### Mục tiêu

Chuyển từ hard-coded TypeScript sang DB-driven, hỗ trợ 3 vùng miền (Bắc/Trung/Nam). Family có default region, user có thể override cá nhân.

### Architecture

- Terms load một lần tại server → pass xuống component (không query per render)
- Cache terms in-memory với `unstable_cache` (Next.js) — TTL 1 giờ, invalidate khi admin sửa
- `kinshipHelpers.ts` refactor: nhận `termsMap: KinshipTermsMap` parameter thay vì dùng constants
- Region resolution: user preference → family default → 'bac' (default)

### File Map

| File | Action | Mô tả |
|---|---|---|
| `docs/migrations/v2.2.0-kinship-terms.sql` | Tạo | Bảng kinship_terms + seed data |
| `types/index.ts` | Sửa | Thêm `KinshipRegion`, `KinshipTerm`, `KinshipTermsMap` types |
| `utils/kinshipHelpers.ts` | Sửa | Nhận termsMap param, bỏ hard-coded constants |
| `lib/kinship/terms.ts` | Tạo | `getKinshipTerms(region)` — DB query + cache |
| `app/admin/kinship-terms/page.tsx` | Tạo | Admin CRUD UI |
| `app/admin/kinship-terms/actions.ts` | Tạo | Server actions: upsert/reset term |
| `app/api/v1/kinship-terms/route.ts` | Tạo | Public GET (dùng trong client components) |
| `apps/api/prisma/schema.prisma` | Sửa | Thêm KinshipTerm model |
| `lib/db/prisma-adapter.ts` | Sửa | Thêm kinship_terms mapping |

### Data Model

```sql
CREATE TABLE kinship_terms (
  id           UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  region       TEXT NOT NULL CHECK (region IN ('bac','trung','nam','default')),
  term_key     TEXT NOT NULL,  -- 'father', 'mother', 'paternal_grandfather', v.v.
  male_term    TEXT NOT NULL,  -- xưng hô khi người được gọi là nam
  female_term  TEXT NOT NULL,  -- xưng hô khi người được gọi là nữ
  description  TEXT,
  example      TEXT,
  updated_at   TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (region, term_key)
);

-- Seed: region='default' = bộ Bắc hiện tại (hard-coded values migrate sang DB)
-- Seed: region='bac' = giống default
-- Seed: region='trung' = các term đặc trưng miền Trung (ba/má/mệ/o/cậu...)
-- Seed: region='nam' = các term đặc trưng miền Nam (ba/má/nội/ngoại...)
```

**Term keys chuẩn** (ánh xạ 1-1 với logic hiện tại trong `kinshipHelpers.ts`):
`father`, `mother`, `paternal_grandfather`, `paternal_grandmother`, `maternal_grandfather`, `maternal_grandmother`, `great_grandfather_paternal`, `great_grandmother_paternal`, `son`, `daughter`, `grandson`, `granddaughter`, `elder_brother`, `elder_sister`, `younger_sibling`, `paternal_uncle_senior`, `paternal_uncle_junior`, `paternal_aunt`, `maternal_uncle`, `maternal_aunt`, `nephew_niece`, v.v. (đầy đủ theo `resolveBloodTerms` và `resolveSpecialTerm`)

```sql
-- User preference cho region
ALTER TABLE user_preferences ADD COLUMN kinship_region TEXT
  DEFAULT NULL CHECK (kinship_region IN ('bac','trung','nam') OR kinship_region IS NULL);

-- Family default region
ALTER TABLE families ADD COLUMN kinship_region TEXT
  NOT NULL DEFAULT 'bac' CHECK (kinship_region IN ('bac','trung','nam'));
```

### Refactor kinshipHelpers.ts

```typescript
// Trước: dùng constant nội bộ
export function computeKinship(personA, personB, persons, relationships) { ... }

// Sau: nhận termsMap từ ngoài
export function computeKinship(
  personA: Person,
  personB: Person,
  persons: Person[],
  relationships: Relationship[],
  termsMap: KinshipTermsMap  // { [term_key]: { male: string; female: string } }
) { ... }
```

Caller (server component) load terms một lần:
```typescript
const region = resolveRegion(userPreference, familyDefaultRegion)
const termsMap = await getKinshipTerms(region) // cached
const result = computeKinship(a, b, persons, rels, termsMap)
```

### Admin UI /admin/kinship-terms

**Layout:** Tab chọn vùng (Bắc / Trung / Nam), bên dưới là bảng tất cả term keys với 2 cột male_term + female_term editable inline.

**Inline edit:** Click vào ô term → input text → blur/Enter lưu ngay (server action `upsertKinshipTerm`)

**Reset về default:** Nút "Reset về mặc định" per vùng → confirm dialog → xoá tất cả terms của vùng đó, fallback về 'default'

**Preview:** Chọn 2 người bất kỳ trong gia phả → xem kết quả tính xưng hô với bộ terms đang edit

---

## Plan C — Administrative Units

### Mục tiêu

Bảng tỉnh + xã (2 cấp, bỏ huyện theo cải cách hành chính 2025). Dùng cho địa chỉ/quê quán người, tìm kiếm theo địa phương, bản đồ phân bố gia tộc.

### Architecture

- Seed data: 63 tỉnh/thành + ~10,000 xã/phường từ dataset `dvhcvn` (npm package `@kduy910309/dvhcvn` hoặc JSON từ `github.com/madnh/hanhchinhvn`) — chọn source có cấu trúc tỉnh/xã 2 cấp phù hợp cải cách 2025
- Dropdown: chọn tỉnh trước → load xã theo tỉnh (lazy load tránh tải ~10k records cùng lúc)
- Bản đồ: Leaflet (đã có trong project) + GeoJSON tỉnh thành Việt Nam
- Person: lưu `province_id` + `commune_id` (nullable)

### File Map

| File | Action | Mô tả |
|---|---|---|
| `docs/migrations/v2.2.0-admin-units.sql` | Tạo | Bảng provinces + communes + seed |
| `types/index.ts` | Sửa | Thêm `Province`, `Commune` types |
| `app/admin/admin-units/page.tsx` | Tạo | CRUD tỉnh/xã (thêm/sửa/xoá) |
| `app/api/v1/provinces/route.ts` | Tạo | GET list provinces |
| `app/api/v1/communes/route.ts` | Tạo | GET communes by province_id |
| `components/LocationPicker.tsx` | Tạo | Dropdown tỉnh → xã |
| `components/FamilyDistributionMap.tsx` | Tạo | Leaflet map + GeoJSON |
| `apps/api/prisma/schema.prisma` | Sửa | Thêm Province + Commune models |
| `lib/db/prisma-adapter.ts` | Sửa | Thêm provinces + communes mapping |

### Data Model

```sql
CREATE TABLE provinces (
  id    SMALLINT PRIMARY KEY,  -- mã tỉnh chính thức (01-96)
  name  TEXT NOT NULL,         -- "Hà Nội", "TP. Hồ Chí Minh"
  code  TEXT NOT NULL UNIQUE   -- "ha-noi", "ho-chi-minh"
);

CREATE TABLE communes (
  id          INTEGER PRIMARY KEY,  -- mã xã chính thức
  province_id SMALLINT NOT NULL REFERENCES provinces(id),
  name        TEXT NOT NULL,        -- "Xã Đông Anh", "Phường Bến Nghé"
  code        TEXT NOT NULL,        -- slug
  type        TEXT CHECK (type IN ('xa','phuong','thi-tran'))
);
CREATE INDEX ON communes (province_id);

-- Thêm vào bảng persons
ALTER TABLE persons ADD COLUMN birth_province_id SMALLINT REFERENCES provinces(id);
ALTER TABLE persons ADD COLUMN birth_commune_id  INTEGER  REFERENCES communes(id);
ALTER TABLE persons ADD COLUMN residence_province_id SMALLINT REFERENCES provinces(id);
ALTER TABLE persons ADD COLUMN residence_commune_id  INTEGER  REFERENCES communes(id);
```

### LocationPicker Component

```typescript
// Dropdown cascade: tỉnh → xã
// Khi chọn tỉnh → fetch /api/v1/communes?province_id=X
// Emit: onChange({ province_id, commune_id })
<LocationPicker
  value={{ province_id, commune_id }}
  onChange={setValue}
  label="Quê quán"
/>
```

### FamilyDistributionMap

Leaflet map hiển thị số lượng thành viên theo tỉnh, dùng GeoJSON provinces của Việt Nam. Tooltip hiện tên tỉnh + số người. Click tỉnh → filter danh sách thành viên theo tỉnh đó.

Dùng tại: `/dashboard/members` (sidebar map), `/admin/families/[id]` (phân bố gia tộc)

### Admin UI /admin/admin-units

List tỉnh + số xã. Click tỉnh → expand list xã. Cho phép thêm/sửa/xoá xã (để cập nhật khi có thay đổi hành chính). Import CSV nếu cần cập nhật hàng loạt.

---

## Plan D — Lunar/Solar Calendar System

### Mục tiêu

1. DateInput component toggle âm/dương — nhập một, tự động convert cái còn lại
2. Hiển thị ngày âm lịch + Can Chi đầy đủ
3. Cron lịch giỗ tính theo ngày âm lịch của ngày mất — convert sang dương lịch đúng năm hiện tại
4. Schema bổ sung `lunar_birth_year`, `lunar_death_year` để tính Can Chi

### Architecture

- Thư viện: `lunar-javascript` (MIT, hỗ trợ Can Chi, leap month, convert solar↔lunar)
- Conversion chạy ở **client side** (DateInput interactive), cũng có server-side util cho cron
- Cron: `/api/cron/reminders` tính ngày giỗ = convert `(năm_hiện_tại, lunar_death_month, lunar_death_day)` → solar date → so sánh với hôm nay
- Can Chi: tính từ lunar year (không phải solar year)

### File Map

| File | Action | Mô tả |
|---|---|---|
| `docs/migrations/v2.2.0-lunar-years.sql` | Tạo | Thêm cột lunar_birth_year, lunar_death_year |
| `lib/calendar/lunar.ts` | Tạo | Wrapper lunar-javascript: convert, formatCanChi |
| `components/DateInput.tsx` | Tạo | Toggle âm/dương + auto-convert |
| `app/api/cron/reminders/route.ts` | Sửa | Tính ngày giỗ theo lunar date |
| `types/index.ts` | Sửa | Thêm `LunarDate`, `CanChi` types |

### Schema Changes

```sql
-- Bổ sung năm âm lịch (cần để tính Can Chi chính xác)
ALTER TABLE persons ADD COLUMN lunar_birth_year  SMALLINT;
ALTER TABLE persons ADD COLUMN lunar_death_year  SMALLINT;

-- Hiện tại đã có: lunar_birth_month, lunar_birth_day, lunar_death_month, lunar_death_day
-- Thêm leap month flag
ALTER TABLE persons ADD COLUMN lunar_birth_is_leap_month BOOLEAN DEFAULT FALSE;
ALTER TABLE persons ADD COLUMN lunar_death_is_leap_month BOOLEAN DEFAULT FALSE;
```

### lib/calendar/lunar.ts

```typescript
import Lunar from 'lunar-javascript'

export interface LunarDate {
  year: number
  month: number
  day: number
  isLeapMonth: boolean
  canChi: { year: string; month: string; day: string }
  // e.g. canChi.year = "Giáp Tý", canChi.month = "Quý Mão", canChi.day = "Bính Ngọ"
}

// Solar → Lunar
export function solarToLunar(year: number, month: number, day: number): LunarDate

// Lunar → Solar (năm dương lịch được tính tự động)
export function lunarToSolar(lunarYear: number, lunarMonth: number, lunarDay: number, isLeap?: boolean): { year: number; month: number; day: number }

// Tính ngày giỗ năm hiện tại: lunar death date → solar date của năm this_year
export function getAnniversarySolarDate(
  lunarMonth: number,
  lunarDay: number,
  targetSolarYear: number
): { year: number; month: number; day: number }

// Format hiển thị: "15/3 âm lịch · Năm Giáp Tý · Tháng Quý Mão · Ngày Bính Ngọ"
export function formatLunarDisplay(date: LunarDate): string
```

### DateInput Component

```typescript
// Toggle: "Dương lịch" | "Âm lịch"
// Khi đổi mode hoặc nhập giá trị → auto-convert và điền sang ô kia (read-only)
// Emit: onChange({ solar: {year,month,day}, lunar: {year,month,day,isLeap} })

<DateInput
  label="Ngày sinh"
  value={dateValue}
  onChange={setDateValue}
  // Hiển thị dưới ô nhập: "Năm Giáp Tý · Tháng Quý Mão" (nếu đã nhập đủ)
/>
```

**UI:**
- Toggle button: [Dương lịch ●] [Âm lịch] hoặc [Dương lịch] [● Âm lịch]
- Mode active: 3 input nhỏ (ngày / tháng / năm), editable
- Mode passive: 3 ô read-only hiển thị kết quả convert
- Dưới cùng: Can Chi label nếu đủ dữ liệu (year + month + day)
- Checkbox "Tháng nhuận" hiện khi mode = âm lịch

### Cron: Tính ngày giỗ theo âm lịch

```typescript
// app/api/cron/reminders/route.ts — logic hiện tại dùng death_day/death_month dương lịch
// Sửa để ưu tiên lunar date:

function getDeathAnniversaryDate(person: Person, targetYear: number): Date {
  if (person.lunar_death_month && person.lunar_death_day) {
    // Có âm lịch → convert sang dương lịch năm targetYear
    const solar = getAnniversarySolarDate(
      person.lunar_death_month,
      person.lunar_death_day,
      targetYear
    )
    return new Date(solar.year, solar.month - 1, solar.day)
  }
  // Fallback: dùng dương lịch (cũ)
  return new Date(targetYear, (person.death_month ?? 1) - 1, person.death_day ?? 1)
}
```

### Hiển thị ngày tháng

Tại trang member detail (`/dashboard/members/[id]`), `/f/[slug]/members`, public pages:

```
Ngày mất: 25/04/2004 (dương lịch)
          15/03/2004 âm lịch · Năm Giáp Thân · Tháng Quý Mão · Ngày Bính Tuất
```

Component `LunarDateDisplay` nhận solar date → tính lunar → hiển thị cả hai.

---

## Thứ tự implement

1. **Plan A** (Admin Dashboard + Management) — độc lập hoàn toàn
2. **Plan C** (Admin Units) — độc lập, có thể song song với Plan A
3. **Plan D** (Calendar) — độc lập với A và C; nên làm trước Plan B để `LunarDateDisplay` có thể tái sử dụng trong kinship UI, nhưng không bắt buộc
4. **Plan B** (Kinship Terms) — độc lập với A/C; nếu Plan D đã xong thì dùng `LunarDateDisplay` luôn, nếu chưa thì bỏ qua phần hiển thị Can Chi trong kinship UI

## Dependencies bên ngoài mới

| Package | Plan | Mục đích |
|---|---|---|
| `recharts` | A | Charts trong analytics page |
| `lunar-javascript` | D | Solar↔Lunar convert + Can Chi |

## Testing

- Plan A: Jest test cho analytics query helpers (date grouping logic)
- Plan B: Jest test cho `computeKinship` với custom termsMap (regression test so với hard-coded)
- Plan C: Jest test cho LocationPicker logic (province → commune cascade)
- Plan D: Jest test cho `solarToLunar`, `lunarToSolar`, `getAnniversarySolarDate` — các edge cases: tháng nhuận, ngày cuối tháng âm, năm nhuận dương
