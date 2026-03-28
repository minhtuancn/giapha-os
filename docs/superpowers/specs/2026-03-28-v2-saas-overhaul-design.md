# Gia Phả OS v2 — SaaS Overhaul Design Spec

> Date: 2026-03-28
> Scope: Big Bang refactor — display fixes, homepage marketing, CRUD mở rộng, free tier, dark mode, chuẩn hóa

---

## 1. Context & Goals

Gia Phả OS chuyển từ single-tenant self-hosted sang **SaaS multi-tenant** — nhiều dòng họ trên cùng platform. Cần:

- Homepage marketing chuyên nghiệp thu hút đăng ký mới
- Free tier (5 thế hệ, 50 thành viên) + Paid tier tương lai
- Fix bugs hiển thị (tuổi mụ, mộ phần, login CTA thừa)
- CRUD mở rộng thông tin thành viên
- Dark mode hoàn chỉnh toàn bộ hệ thống
- Chuẩn hóa dữ liệu và giao diện

---

## 2. Tuổi mụ & Hiển thị người đã mất

### 2.1 Logic

```
tuoiMu(birth_year, death_year) = death_year - birth_year + 1
tuoiHienTai(birth_year) = currentYear - birth_year + 1  // người còn sống
soNamMat(death_year) = currentYear - death_year
```

Tuổi mụ (tuổi âm lịch Việt Nam): luôn cộng thêm 1 so với tuổi dương lịch.

### 2.2 Hiển thị

| Context | Format | Ví dụ |
|---------|--------|-------|
| PersonCard (người mất) | `{birth_year}-{death_year} · HT {tuoiMu} tuổi · {soNamMat} năm` | `1920-1985 · HT 66 tuổi · 41 năm` |
| PersonCard (người sống) | `{birth_year} · {tuoiHienTai} tuổi` | `1980 · 47 tuổi` |
| PersonCard (thiếu data) | `Chưa rõ` | `Chưa rõ` |
| Detail modal/page | Đầy đủ: "Hưởng thọ 66 tuổi", "Đã mất 41 năm", ngày mất âm/dương | |

### 2.3 Files

| File | Action | Chi tiết |
|------|--------|---------|
| `utils/ageHelpers.ts` | CREATE | `calcTuoiMu()`, `calcSoNamMat()`, `calcTuoiHienTai()`, `formatAgeCard()`, `formatAgeDetail()` |
| `components/PersonCard.tsx` | EDIT | Thay logic hiển thị tuổi bằng `formatAgeCard(person)` |
| `components/MemberDetailModal.tsx` | EDIT | Dùng `formatAgeDetail(person)` trong detail view |
| `components/DashboardMemberList.tsx` | EDIT | Sort/filter dùng tuổi mụ |
| `components/PublicDashboard.tsx` | EDIT | Recent members dùng `formatAgeCard()` |
| `app/public/[token]/page.tsx` | EDIT | Public list dùng `formatAgeCard()` |
| `messages/vi.json` | EDIT | Thêm `members.huongTho`, `members.daMat`, `members.tuoi`, `members.nam`, `members.chuaRo` |
| `messages/en.json` | EDIT | `members.livedTo`, `members.passedAway`, `members.age`, `members.years`, `members.unknown` |
| `messages/zh.json` | EDIT | Tương ứng Chinese |

---

## 3. Sinh phần — Mộ cho người còn sống

### 3.1 Logic

- `grave_records.grave_type`: `'standard'` (mặc định, người đã mất) hoặc `'prepared'` (sinh phần)
- Sinh phần: admin/editor có thể tạo cho người sống, chỉ hiện trong dashboard (không public)
- Public views: filter `WHERE grave_type = 'standard'` hoặc `WHERE is_deceased = true`

### 3.2 Files

| File | Action | Chi tiết |
|------|--------|---------|
| `docs/migrations/v1.9.3_overhaul.sql` | CREATE | `ALTER TABLE grave_records ADD COLUMN IF NOT EXISTS grave_type TEXT DEFAULT 'standard'` |
| `app/dashboard/members/[id]/page.tsx` | EDIT | Bỏ check `is_deceased` cho grave section. Thay: luôn hiện cho admin/editor. Label "Sinh phần" nếu người sống |
| `app/dashboard/members/[id]/grave/actions.ts` | EDIT | Auto set `grave_type = 'prepared'` khi person chưa mất |
| `app/public/[token]/page.tsx` | EDIT | Filter grave chỉ hiện `standard` |
| `components/MemberDetailModal.tsx` | EDIT | Badge "Sinh phần" khi `grave_type = 'prepared'` |
| `messages/*.json` | EDIT | `graves.prepared`, `graves.sinhPhan` |

---

## 4. Homepage Marketing

### 4.1 Structure

Trang mới hoàn toàn, bỏ PublicDashboard khỏi homepage.

```
┌─────────────────────────────────────────┐
│ Header: Logo    [Giới thiệu] [Đăng nhập]│
├─────────────────────────────────────────┤
│ HERO                                     │
│ "Gìn giữ ký ức — truyền lại cội nguồn" │
│ Mô tả ngắn 1 dòng                       │
│ [  Tạo gia phả miễn phí  ]              │
│ Ảnh minh họa cây gia phả                │
├─────────────────────────────────────────┤
│ FEATURES (4 cards, 2x2 grid)            │
│ ┌──────────┐ ┌──────────┐              │
│ │Cây gia phả│ │Hồ sơ TV  │              │
│ └──────────┘ └──────────┘              │
│ ┌──────────┐ ┌──────────┐              │
│ │Nhắc giỗ  │ │Thống kê  │              │
│ └──────────┘ └──────────┘              │
├─────────────────────────────────────────┤
│ HOW IT WORKS (3 steps)                   │
│ 1. Đăng ký → 2. Thêm TV → 3. Chia sẻ  │
├─────────────────────────────────────────┤
│ PRICING                                  │
│ ┌─────────┐  ┌─────────┐               │
│ │  Free    │  │  Pro     │               │
│ │ 5 thế hệ│  │Coming    │               │
│ │ 50 TV   │  │  soon    │               │
│ │[Bắt đầu]│  │[Liên hệ]│               │
│ └─────────┘  └─────────┘               │
├─────────────────────────────────────────┤
│ Footer: Links, copyright                 │
└─────────────────────────────────────────┘
```

### 4.2 Nguyên tắc

- **1 CTA chính** trên toàn trang: "Tạo gia phả miễn phí" → `/register`
- "Đăng nhập" chỉ ở header, nhỏ gọn
- Không hiện dữ liệu gia phả trên homepage
- Mobile: hero full-width, features 1 cột, pricing stack
- Dark mode ready từ đầu

### 4.3 Files

| File | Action | Chi tiết |
|------|--------|---------|
| `app/page.tsx` | REWRITE | Bỏ toàn bộ PublicDashboard logic. Render `MarketingHomepage` |
| `components/MarketingHomepage.tsx` | CREATE | Server Component, 5 sections, dùng `getTranslations()` |
| `components/PricingTable.tsx` | CREATE | 2 cards Free/Pro, responsive |
| `components/LandingHero.tsx` | DELETE | Thay bằng MarketingHomepage |
| `components/PublicHeader.tsx` | EDIT | 2 nút: "Giới thiệu" + "Đăng nhập". Bỏ "Trang chủ" |
| `messages/vi.json` | EDIT | Cập nhật `landing.*`, thêm `pricing.*` |
| `messages/en.json` | EDIT | Tương ứng English |
| `messages/zh.json` | EDIT | Tương ứng Chinese |

---

## 5. CRUD mở rộng & Upload ảnh

### 5.1 Fields mới trong `persons` table

```sql
ALTER TABLE persons ADD COLUMN IF NOT EXISTS occupation_detail TEXT;
ALTER TABLE persons ADD COLUMN IF NOT EXISTS company TEXT;
ALTER TABLE persons ADD COLUMN IF NOT EXISTS position TEXT;
ALTER TABLE persons ADD COLUMN IF NOT EXISTS education_level TEXT;
ALTER TABLE persons ADD COLUMN IF NOT EXISTS school_name TEXT;
ALTER TABLE persons ADD COLUMN IF NOT EXISTS achievements JSONB DEFAULT '[]';
ALTER TABLE persons ADD COLUMN IF NOT EXISTS hobbies TEXT;
ALTER TABLE persons ADD COLUMN IF NOT EXISTS last_words TEXT;
ALTER TABLE persons ADD COLUMN IF NOT EXISTS social_links JSONB DEFAULT '{}';
ALTER TABLE persons ADD COLUMN IF NOT EXISTS address TEXT;
ALTER TABLE persons ADD COLUMN IF NOT EXISTS email TEXT;
```

Note: `phone` đã tồn tại trong DB. `email` là của thành viên gia đình, không phải email login.

### 5.2 Avatar resize

- Endpoint: `POST /api/v1/upload/avatar`
- Nhận: `multipart/form-data` với field `file`
- Resize: `sharp` → ≤ 600x600 px, giữ tỷ lệ, format JPEG quality 85
- Lưu: storage adapter (Supabase bucket `avatars` hoặc local `public/uploads/avatars/`)
- Trả: `{ url: string }`
- Auth: `verifyAuth()`, bất kỳ role

### 5.3 MemberForm layout

Chia thành collapsible sections:

1. **Thông tin cơ bản** (mở mặc định): Họ tên, giới tính, năm sinh/mất, thế hệ, chi/nhánh
2. **Nghề nghiệp & Học vấn** (collapsed): Nghề chi tiết, công ty, chức vụ, trường, bằng cấp
3. **Cá nhân** (collapsed): Sở thích, thành tích, di ngôn/lời dặn
4. **Liên hệ & Mạng xã hội** (collapsed): SĐT, email, địa chỉ, Facebook, Zalo, TikTok
5. **Ảnh** (collapsed): Avatar upload + Gallery (gallery disabled cho free tier)

### 5.4 Files

| File | Action | Chi tiết |
|------|--------|---------|
| `docs/migrations/v1.9.3_overhaul.sql` | EDIT | Thêm ALTER TABLE statements cho fields mới |
| `app/api/v1/upload/avatar/route.ts` | CREATE | Upload + resize endpoint |
| `app/api/v1/persons/route.ts` | EDIT | Thêm fields mới vào `ALLOWED_FIELDS` |
| `app/api/v1/persons/[id]/route.ts` | EDIT | PATCH handler cho fields mới |
| `components/MemberForm.tsx` | EDIT | Thêm 4 sections mới, collapsible UI |
| `components/MemberDetailModal.tsx` | EDIT | Hiện thông tin mở rộng |
| `types/index.ts` | EDIT | Cập nhật Person type |
| `package.json` | EDIT | Thêm `sharp` dependency |
| `messages/*.json` | EDIT | Keys mới cho tất cả fields |

---

## 6. Free Tier Enforcement

### 6.1 Plan model

```typescript
// lib/plan/limits.ts
export const FREE_LIMITS = {
  maxGenerations: 5,
  maxMembers: 50,
} as const;

export const PRO_FEATURES = [
  'ai_chat',
  'bot_reminders',
  'export_pdf',
  'photo_gallery',
] as const;
```

### 6.2 Database

```sql
-- In family_settings
INSERT INTO family_settings (setting_key, setting_value)
VALUES ('plan_tier', 'free')
ON CONFLICT (setting_key) DO NOTHING;
```

### 6.3 Check flow

```
User action → checkLimit() → allowed? → proceed
                            → blocked? → show UpgradePrompt
```

### 6.4 UX

- Thêm member thứ 51 → modal "Đạt giới hạn 50 thành viên"
- Generation > 5 → modal "Đạt giới hạn 5 thế hệ"
- Click AI/Bot/Export → "Tính năng Pro"
- Nút vẫn hiện nhưng disabled + tooltip cho pro features

### 6.5 Files

| File | Action | Chi tiết |
|------|--------|---------|
| `lib/plan/index.ts` | CREATE | `getPlan()`, `checkMemberLimit()`, `checkGenerationLimit()`, `isProFeature()` |
| `lib/plan/limits.ts` | CREATE | Constants |
| `components/UpgradePrompt.tsx` | CREATE | Modal "Nâng cấp Pro" |
| `app/api/v1/persons/route.ts` | EDIT | POST: check member count + generation limit |
| `components/MemberForm.tsx` | EDIT | Validate generation ≤ 5 free |
| `app/dashboard/settings/page.tsx` | EDIT | Hiện plan hiện tại |
| `components/PricingTable.tsx` | (đã tạo ở Section 4) | Dùng lại |
| `messages/*.json` | EDIT | `pricing.*` keys |

---

## 7. Dark Mode — Full Sweep

### 7.1 Color tokens

| Light | Dark | Dùng cho |
|-------|------|----------|
| `bg-white` | `dark:bg-stone-800` | Cards, modals, containers |
| `bg-[#fafaf9]` / `bg-stone-50` | `dark:bg-stone-900` | Page backgrounds |
| `bg-stone-100` | `dark:bg-stone-700` | Inputs, hover |
| `text-stone-900` | `dark:text-stone-100` | Headings |
| `text-stone-700` | `dark:text-stone-200` | Body text |
| `text-stone-500` | `dark:text-stone-400` | Secondary |
| `border-stone-200` | `dark:border-stone-700` | Borders |
| `shadow-sm` | `dark:shadow-stone-900/20` | Shadows |

### 7.2 Files (153 fixes across ~100 files)

**Core components (~40 fixes):**
`PersonCard.tsx`(3), `MemberForm.tsx`(12), `MemberDetailModal.tsx`(8), `DashboardMemberList.tsx`(6), `FamilyStats.tsx`(5), `TimelineList.tsx`(4), `GlobalSearch.tsx`(4), `ActivityFeed.tsx`(3), `EventsList.tsx`(3), `BaseToolbar.tsx`(3), `LoadingComponent.tsx`(1)

**Settings/Admin (~60 fixes):**
`NotificationSettings.tsx`(5), `BotSettings.tsx`(4), `ZaloBotSettings.tsx`(3), `InvitationManager.tsx`(3), `settings/page.tsx`(6), `users/page.tsx`(4), `family-events/*.tsx`(8), `members/[id]/*.tsx`(5), remaining(~22)

**Specialized (~50 fixes):**
`GraveEventForm.tsx`(3), `RichNoteEditor.tsx`(2), `CemeteryMapView.tsx`(2), `KinshipCalculator.tsx`(3), `kinship/page.tsx`(2), `timeline/page.tsx`(2), `stats/page.tsx`(2), remaining(~34)

### 7.3 Execution

Dùng parallel agents — mỗi agent xử lý 1 nhóm files, apply tokens chuẩn. Mechanical work, không logic change.

---

## 8. Chuẩn hóa dữ liệu & Giao diện

### 8.1 Data cleanup

| Task | SQL/Action |
|------|-----------|
| Xóa test persons | `DELETE FROM persons WHERE full_name LIKE '%Test%' OR full_name LIKE '%E2E%'` |
| Privacy defaults | Người đã mất → `privacy_level = 'public'`, người sống → `'masked'` |
| Null birth_year | Hiện "Chưa rõ" thay vì trống |

### 8.2 UI standards

| Element | Standard |
|---------|----------|
| Titles | `text-2xl sm:text-3xl font-serif font-bold` |
| Headings | `text-lg font-bold` |
| Body | `text-sm` |
| Caption | `text-xs text-stone-500` |
| Card spacing | `gap-4` mobile, `gap-6` desktop |
| Border radius | Cards `rounded-2xl`, inputs `rounded-xl`, buttons `rounded-xl` |
| Page padding | `p-4 sm:p-6 lg:p-8` |
| Max width | Forms `max-w-2xl`, layouts `max-w-7xl` |

### 8.3 Files

| File | Action |
|------|--------|
| `app/globals.css` | Thêm utility classes `.card-base`, `.input-base` |
| `app/dashboard/layout.tsx` | Chuẩn padding |
| `components/PersonCard.tsx` | Chuẩn spacing, font |
| `components/DashboardHeader.tsx` | Chuẩn height |
| DB cleanup | SQL script xóa test data |

---

## 9. Migration SQL — v1.9.3_overhaul.sql

Tất cả database changes gộp 1 migration:

```sql
-- Grave type
ALTER TABLE grave_records ADD COLUMN IF NOT EXISTS grave_type TEXT DEFAULT 'standard';

-- Extended person fields
ALTER TABLE persons ADD COLUMN IF NOT EXISTS occupation_detail TEXT;
ALTER TABLE persons ADD COLUMN IF NOT EXISTS company TEXT;
ALTER TABLE persons ADD COLUMN IF NOT EXISTS position TEXT;
ALTER TABLE persons ADD COLUMN IF NOT EXISTS education_level TEXT;
ALTER TABLE persons ADD COLUMN IF NOT EXISTS school_name TEXT;
ALTER TABLE persons ADD COLUMN IF NOT EXISTS achievements JSONB DEFAULT '[]';
ALTER TABLE persons ADD COLUMN IF NOT EXISTS hobbies TEXT;
ALTER TABLE persons ADD COLUMN IF NOT EXISTS last_words TEXT;
ALTER TABLE persons ADD COLUMN IF NOT EXISTS social_links JSONB DEFAULT '{}';
ALTER TABLE persons ADD COLUMN IF NOT EXISTS address TEXT;
ALTER TABLE persons ADD COLUMN IF NOT EXISTS email TEXT;

-- Plan tier
INSERT INTO family_settings (setting_key, setting_value)
VALUES ('plan_tier', 'free') ON CONFLICT (setting_key) DO NOTHING;

-- Indexes
CREATE INDEX IF NOT EXISTS idx_persons_email ON persons(email) WHERE email IS NOT NULL;
```

---

## 10. Implementation Order

Thực hiện theo thứ tự file, mỗi bước phụ thuộc bước trước:

### Step 1: Database + Utils (foundation)
1. `docs/migrations/v1.9.3_overhaul.sql` — Run migration
2. `utils/ageHelpers.ts` — CREATE tuổi mụ functions
3. `lib/plan/limits.ts` — CREATE plan constants
4. `lib/plan/index.ts` — CREATE plan check functions
5. `types/index.ts` — EDIT Person type thêm fields
6. `package.json` — ADD `sharp` dependency

### Step 2: API endpoints
7. `app/api/v1/upload/avatar/route.ts` — CREATE upload+resize
8. `app/api/v1/persons/route.ts` — EDIT: fields + plan check
9. `app/api/v1/persons/[id]/route.ts` — EDIT: fields

### Step 3: Core components
10. `components/PersonCard.tsx` — EDIT: tuổi mụ + dark mode
11. `components/MemberForm.tsx` — EDIT: extended fields + sections + dark mode
12. `components/MemberDetailModal.tsx` — EDIT: full detail + sinh phần + dark mode
13. `components/DashboardMemberList.tsx` — EDIT: tuổi mụ sort + dark mode
14. `components/UpgradePrompt.tsx` — CREATE
15. `components/PricingTable.tsx` — CREATE

### Step 4: Homepage
16. `components/MarketingHomepage.tsx` — CREATE
17. `app/page.tsx` — REWRITE
18. `components/PublicHeader.tsx` — EDIT: bỏ CTA thừa
19. `components/LandingHero.tsx` — DELETE

### Step 5: Dashboard pages
20. `app/dashboard/members/[id]/page.tsx` — EDIT: sinh phần
21. `app/dashboard/members/[id]/grave/actions.ts` — EDIT: grave_type
22. `app/dashboard/settings/page.tsx` — EDIT: plan display
23. `app/public/[token]/page.tsx` — EDIT: tuổi mụ + filter grave

### Step 6: Dark mode sweep (~100 files)
24-123. Apply dark tokens to all remaining files (parallel agents)

### Step 7: i18n + Cleanup
124. `messages/vi.json` — ALL new keys
125. `messages/en.json` — ALL new keys
126. `messages/zh.json` — ALL new keys
127. `app/globals.css` — UI standard classes
128. DB cleanup — xóa test data, fix privacy defaults

### Step 8: Test
129. Update E2E tests cho tuổi mụ, homepage, dark mode
130. Run full test suite (37 E2E + 290 unit)
131. Visual review tất cả pages light + dark

---

## 11. Success Criteria

- [ ] PersonCard hiện tuổi mụ đúng format: `HT {X} tuổi · {Y} năm`
- [ ] Sinh phần tạo được cho người sống, không hiện public
- [ ] Homepage mới: 1 CTA chính, pricing table, không login CTA thừa
- [ ] MemberForm có 5 sections collapsible
- [ ] Avatar resize ≤ 600x600 hoạt động
- [ ] Free tier: block khi > 50 members hoặc > 5 generations
- [ ] Dark mode hoạt động trên 100% pages
- [ ] 37+ E2E tests pass
- [ ] Không có test data trong production DB
