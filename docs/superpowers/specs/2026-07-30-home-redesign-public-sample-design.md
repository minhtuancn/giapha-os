# Sub-project C: Home Redesign + Public Sample Families

Date: 2026-07-30
Status: Approved

## Goal
1. Homepage showcases Vietnamese heritage calendar (Dương/Âm lịch + Can Chi + Ngày tốt/xấu) as hero
2. Mobile-first responsive design
3. Public sample families visible to guest visitors as teaser

## Layout (mobile-first)

```
┌─────────────────────────────────┐
│ [Logo] Gia Phả OS        [☰]   │ ← TopNav (from B2)
├─────────────────────────────────┤
│                                 │
│  Thứ Năm, 30/07/2026            │ ← Dương lịch
│  06 Tháng 6, Bính Ngọ           │ ← Âm lịch + Can Chi
│  Giờ Ngọ (11:00-13:00)          │ ← Hoàng Đạo hour
│                                 │
│  ⭐ Hôm nay TỐT cho:            │ ← Rule engine output
│    • Cưới hỏi, khai trương     │
│  ⚠️ Tránh: xây nhà, mai táng   │
│                                 │
├─────────────────────────────────┤
│  Gia phả công khai              │
│  ┌────┐ ┌────┐ ┌────┐          │
│  │Ngx.│ │Trần│ │Lê  │          │ ← Sample family cards
│  │Hồ  │ │    │ │    │          │
│  └────┘ └────┘ └────┘          │
│  Xem tất cả →                  │
├─────────────────────────────────┤
│  [Dashboard] (if logged in)     │
│  [Đăng nhập / Đăng ký] (guest) │
└─────────────────────────────────┘
```

## Components

### Heritage calendar widget
- `components/home/HeritageCalendar.tsx` (new)
- `lib/calendar/lunar.ts` (new) — convert solar → lunar + Can Chi
- `lib/calendar/dayRules.ts` (new) — 12 Trực → activities
- `lib/calendar/dayRules.test.ts` (new) — unit tests

### Rule engine (pure functions)
```ts
function getDayInfo(date: Date): {
  solar: { day, month, year, weekday }
  lunar: { day, month, year, isLeapMonth }
  canChi: { year, month, day } // Can+Chi strings
  zodiacHour: string
  isGoodDay: boolean
  recommendedActivities: string[]
  avoidActivities: string[]
}
```

### Public sample families
- `app/gia-pha-cong-khai/page.tsx` (new) — list demo families
- `app/gia-pha-cong-khai/[slug]/page.tsx` (new) — view-only tree
- `app/page.tsx` (update) — embed 3 sample cards + calendar
- `components/home/SampleFamilyCard.tsx` (new)

### Data model
- Add `is_demo: bool` to `Family` table
- Seed 3 demo families (Nguyễn, Trần, Lê) via script
- API: `GET /api/v1/families?is_demo=true` for public list

## Rule engine details

### 12 Trực (basis)
- Kiến (建): good for travel, start work
- Trừ (除): good for cleaning, moving
- Mãn (滿): not good for new things
- Thất (危): bad for most activities
- Bại (敗): bad for important matters
- Thành (成): good for everything
- Thu (收): good for collecting, signing
- Khai (開): good for opening, weddings
- Bế (閉): bad for opening, good for closing
- Bình (平): neutral
- Định (定): good for settling matters
- Chấp (執): good for asserting authority

Mapping table → recommended/avoid activities. Standard Lịch Vạn Niên.

### Conversion logic
- Julian Day Number (JDN) from date
- JDN mod 60 → Can Chi index
- JDN mod 12 → Trực index
- Day of year + month → lunar date (use known lookup table or algorithm)

## Trade-offs
- Static seed vs dynamic admin: static for v1
- Full-page /lich route: not for MVP, just widget on home
- Demo families: 3 hardcoded with realistic sample data

## Files to Touch

### Calendar
- lib/calendar/lunar.ts (new)
- lib/calendar/canChi.ts (new)
- lib/calendar/dayRules.ts (new)
- lib/calendar/lunar.test.ts (new)
- lib/calendar/dayRules.test.ts (new)
- components/home/HeritageCalendar.tsx (new)
- messages/{vi,en,zh}.json (calendar labels)

### Public samples
- prisma/schema.prisma (add Family.is_demo)
- prisma/seed.ts (update — add 3 demo families)
- app/page.tsx (update)
- app/gia-pha-cong-khai/page.tsx (new)
- app/gia-pha-cong-khai/[slug]/page.tsx (new)
- app/api/v1/families/route.ts (update — is_demo filter)
- components/home/SampleFamilyCard.tsx (new)

## Verification
- Lunar conversion: 2026-07-30 → 06/06/Bính Ngọ (verify against external source)
- Rule engine: 2026-07-30 → "Ngày Hoàng Đạo / Tốt cho cưới hỏi"
- Public route accessible without auth
- Mobile responsive (375px wide)
