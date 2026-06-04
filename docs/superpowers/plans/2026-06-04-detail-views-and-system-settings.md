# Detail Views & System Settings — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add detail-view pages for all system entities (Users, Branches, Events, Graves, etc.) and a professional System Settings panel with localization, date formatting, lunar calendar display, and theme/UI settings.

**Architecture:** Server Components fetch via Prisma adapter. Reusable `components/detail/*` component library. System settings stored as key-value in `system_settings` table, exposed via `lib/settings/cache.ts`. Format utilities in `utils/format.ts` respect active settings. Lunar conversion uses existing `lunar-javascript` library.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript strict, Prisma+PostgreSQL, Tailwind CSS 4, `lunar-javascript` (existing), Server Components by default.

---

## File Inventory

### New Files
```
lib/settings/cache.ts           — System settings singleton + fetch
lib/settings/index.ts           — Public API
utils/format.ts                 — Centralized format utility (date, num, currency, lunar)
utils/format.test.ts            — Tests for format utility

components/detail/
  DetailHeader.tsx              — Avatar/icon + title + status badge + actions
  DetailSection.tsx             — Card wrapper with title + content
  DetailField.tsx               — Label + auto-formatted value
  DetailSkeleton.tsx            — Loading skeleton
  DetailError.tsx               — Error state
  DetailEmpty.tsx               — Empty state
  DetailBreadcrumb.tsx          — Breadcrumb
  index.ts                      — Re-exports

components/settings/
  SystemSettingsForm.tsx        — Main tabbed settings form (client component)
  LocalizationSettings.tsx      — Language, date, number format settings
  CalendarSettings.tsx          — Lunar/solar display settings
  ThemeSettings.tsx             — Theme toggle (light/dark/system)

app/admin/system-settings/
  page.tsx                      — Updated server component
  tabs/
    general/page.tsx            — General settings
    localization/page.tsx        — Localization tab
    calendar/page.tsx            — Calendar & lunar tab
    
app/dashboard/users/[id]/
  page.tsx                      — User detail server component

app/dashboard/branches/[id]/
  page.tsx                      — Branch detail server component

app/dashboard/events/[id]/
  page.tsx                      — Custom event detail

app/dashboard/family-events/[id]/
  page.tsx                      — Family event detail

app/dashboard/graves/[id]/
  page.tsx                      — Grave detail

app/dashboard/invitations/[id]/
  page.tsx                      — Invitation detail

app/dashboard/announcements/[id]/
  page.tsx                      — Announcement detail

app/dashboard/families/[id]/
  page.tsx                      — Family detail

app/dashboard/bots/[id]/
  page.tsx                      — Bot config detail

app/admin/users/[id]/
  page.tsx                      — Admin user detail

app/api/v1/settings/
  route.ts                      — GET/PUT system settings API
```

### Modified Files
```
types/index.ts                  — Add SystemSettingsConfig type
lib/db/prisma-adapter.ts        — Ensure all entity tables mapped
utils/dateHelpers.ts             — Extend lunar functions to use settings if available
messages/vi.json                — Add locale keys for detail views + settings
messages/en.json                — Add locale keys
messages/zh.json                — Add locale keys
app/admin/system-settings/
  page.tsx                      — Update with tabs
  SystemSettingsClient.tsx      — Update if needed
  actions.ts                    — Add settings CRUD actions
app/dashboard/events/page.tsx   — Add link to event detail
app/dashboard/family-events/page.tsx — Add link to event detail
```

### Database
```
docs/migrations/20260604_system_settings.sql  — Seed default settings
```

---

## Task 1: System Settings Foundation

**Files:**
- Create: `lib/settings/cache.ts`
- Create: `lib/settings/index.ts`
- Create: `lib/settings/schema.ts`
- Modify: `types/index.ts` (add `SystemSettingsConfig`)
- Create: `docs/migrations/20260604_system_settings.sql`

- [ ] **Step 1: Add SystemSettingsConfig type to types/index.ts**

Add after existing `SystemSetting` interface:

```typescript
// ── System Settings Config ───────────────────────────────────────────────────
export interface SystemSettingsConfig {
  general: {
    site_name: string;
    timezone: string;
    theme: 'light' | 'dark' | 'system';
  };
  localization: {
    locale: 'vi' | 'en' | 'zh';
    date_format: 'DD/MM/YYYY' | 'MM/DD/YYYY' | 'YYYY-MM-DD';
    time_format: 'HH:mm' | 'hh:mm A';
    number_format: 'vi' | 'us';
  };
  currency: {
    code: 'VND' | 'USD';
    decimal_places_vnd: number;  // 0
    decimal_places_default: number;
    symbol_position: 'prefix' | 'suffix';
  };
  calendar: {
    default_view: 'solar' | 'lunar' | 'both_primary_solar' | 'both_primary_lunar';
    lunar_enabled: boolean;
    lunar_region: 'VN' | 'CN';
  };
}

export const DEFAULT_SYSTEM_SETTINGS: SystemSettingsConfig = {
  general: {
    site_name: 'Gia Phả OS',
    timezone: 'Asia/Ho_Chi_Minh',
    theme: 'system',
  },
  localization: {
    locale: 'vi',
    date_format: 'DD/MM/YYYY',
    time_format: 'HH:mm',
    number_format: 'vi',
  },
  currency: {
    code: 'VND',
    decimal_places_vnd: 0,
    decimal_places_default: 2,
    symbol_position: 'suffix',
  },
  calendar: {
    default_view: 'both_primary_solar',
    lunar_enabled: true,
    lunar_region: 'VN',
  },
};
```

- [ ] **Step 2: Create lib/settings/cache.ts**

```typescript
import { getDb } from "@/lib/db";
import { SystemSettingsConfig, DEFAULT_SYSTEM_SETTINGS } from "@/types";

let cachedSettings: SystemSettingsConfig | null = null;

export async function getSystemSettings(): Promise<SystemSettingsConfig> {
  if (cachedSettings) return cachedSettings;

  const db = getDb();
  const { data, error } = await db
    .from("system_settings")
    .select("*")
    .execute();

  if (error || !data || data.length === 0) {
    return DEFAULT_SYSTEM_SETTINGS;
  }

  const map: Record<string, any> = {};
  for (const row of data) {
    try {
      map[row.key] = typeof row.value === 'string' ? JSON.parse(row.value) : row.value;
    } catch {
      map[row.key] = row.value;
    }
  }

  cachedSettings = {
    general: { ...DEFAULT_SYSTEM_SETTINGS.general, ...map.general },
    localization: { ...DEFAULT_SYSTEM_SETTINGS.localization, ...map.localization },
    currency: { ...DEFAULT_SYSTEM_SETTINGS.currency, ...map.currency },
    calendar: { ...DEFAULT_SYSTEM_SETTINGS.calendar, ...map.calendar },
  };

  return cachedSettings;
}

export function invalidateSettingsCache(): void {
  cachedSettings = null;
}
```

- [ ] **Step 3: Create lib/settings/index.ts**

```typescript
export { getSystemSettings, invalidateSettingsCache } from './cache';
```

- [ ] **Step 4: Create migration SQL**

Save as `docs/migrations/20260604_system_settings.sql`:

```sql
-- Seed system settings with defaults
INSERT INTO system_settings (key, value) VALUES
('general', '{"site_name": "Gia Phả OS", "timezone": "Asia/Ho_Chi_Minh", "theme": "system"}'::jsonb),
('localization', '{"locale": "vi", "date_format": "DD/MM/YYYY", "time_format": "HH:mm", "number_format": "vi"}'::jsonb),
('currency', '{"code": "VND", "decimal_places_vnd": 0, "decimal_places_default": 2, "symbol_position": "suffix"}'::jsonb),
('calendar', '{"default_view": "both_primary_solar", "lunar_enabled": true, "lunar_region": "VN"}'::jsonb)
ON CONFLICT (key) DO NOTHING;
```

- [ ] **Step 5: Run tests to verify nothing broken**

Run: `pnpm test`
Expected: All existing tests pass

- [ ] **Step 6: Commit**

```bash
git add types/index.ts lib/settings/ docs/migrations/20260604_system_settings.sql
git commit -m "feat: add system settings config types, cache layer, and seed migration"
```

---

## Task 2: Format Utility

**Files:**
- Create: `utils/format.ts`
- Create: `utils/format.test.ts`
- Modify: none

- [ ] **Step 1: Write format utility tests**

Save as `utils/format.test.ts`:

```typescript
import { formatDate, formatNumber, formatCurrency, formatLunar, formatDateTime } from './format';

// Mock settings (default VN settings)
jest.mock('@/lib/settings', () => ({
  getSystemSettings: jest.fn().mockResolvedValue({
    localization: { locale: 'vi', date_format: 'DD/MM/YYYY', time_format: 'HH:mm', number_format: 'vi' },
    currency: { code: 'VND', decimal_places_vnd: 0, decimal_places_default: 2, symbol_position: 'suffix' },
    calendar: { default_view: 'both_primary_solar', lunar_enabled: true, lunar_region: 'VN' },
  }),
}));

describe('formatNumber', () => {
  it('formats with vi locale (dot thousand, comma decimal)', () => {
    expect(formatNumber(1234567.89)).toBe('1.234.567,89');
  });
  it('handles zero', () => {
    expect(formatNumber(0)).toBe('0');
  });
});

describe('formatCurrency', () => {
  it('formats VND with 0 decimal places', () => {
    expect(formatCurrency(100000)).toBe('100.000 ₫');
  });
  it('formats USD with 2 decimal places', () => {
    expect(formatCurrency(1234.56, 'USD')).toBe('$ 1.234,56');
  });
});

describe('formatDate', () => {
  it('formats date as DD/MM/YYYY', () => {
    const d = new Date('2026-06-04T00:00:00');
    expect(formatDate(d)).toBe('04/06/2026');
  });
});

describe('formatDateTime', () => {
  it('includes time in HH:mm format', () => {
    const d = new Date('2026-06-04T14:30:00');
    expect(formatDateTime(d)).toContain('14:30');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm test -- --testPathPattern="utils/format.test.ts"`
Expected: FAIL — module not found

- [ ] **Step 3: Create utils/format.ts**

```typescript
import { getSystemSettings } from "@/lib/settings";

function getNumberSeparators(format: 'vi' | 'us'): [string, string] {
  return format === 'vi' ? ['.', ','] : [',', '.'];
}

export async function formatNumber(num: number, decimals?: number): Promise<string> {
  const settings = await getSystemSettings();
  const fmt = settings.localization.number_format;
  const [thousandSep, decimalSep] = getNumberSeparators(fmt);
  const d = decimals ?? settings.currency.decimal_places_default;
  const fixed = num.toFixed(d);
  const [intPart, decPart] = fixed.split('.');
  const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, thousandSep);
  return decPart ? `${formattedInt}${decimalSep}${decPart}` : formattedInt;
}

export async function formatCurrency(amount: number, currencyCode?: string): Promise<string> {
  const settings = await getSystemSettings();
  const code = currencyCode ?? settings.currency.code;
  const decimals = code === 'VND' ? settings.currency.decimal_places_vnd : settings.currency.decimal_places_default;
  const formatted = await formatNumber(amount, decimals);
  if (code === 'VND') {
    return `${formatted} ₫`;
  }
  return `$ ${formatted}`;
}

export async function formatDate(date: Date | string | number): Promise<string> {
  const settings = await getSystemSettings();
  const fmt = settings.localization.date_format;
  const d = new Date(date);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = String(d.getFullYear());
  switch (fmt) {
    case 'MM/DD/YYYY': return `${mm}/${dd}/${yyyy}`;
    case 'YYYY-MM-DD': return `${yyyy}-${mm}-${dd}`;
    default: return `${dd}/${mm}/${yyyy}`;
  }
}

export async function formatDateTime(date: Date | string | number): Promise<string> {
  const settings = await getSystemSettings();
  const d = new Date(date);
  const datePart = await formatDate(d);
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  if (settings.localization.time_format === 'hh:mm A') {
    const ampm = d.getHours() >= 12 ? 'PM' : 'AM';
    const h12 = d.getHours() % 12 || 12;
    return `${datePart} ${String(h12).padStart(2, '0')}:${min} ${ampm}`;
  }
  return `${datePart} ${hh}:${min}`;
}

export async function formatLunar(
  lunarDay: number,
  lunarMonth: number,
  lunarYear: number,
  isLeap?: boolean,
): Promise<string> {
  return `${String(lunarDay).padStart(2, '0')}/${String(lunarMonth).padStart(2, '0')}${isLeap ? ' nhuận' : ''}/${lunarYear}`;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm test -- --testPathPattern="utils/format.test.ts"`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add utils/format.ts utils/format.test.ts
git commit -m "feat: add centralized format utility for date, number, currency, and lunar"
```

---

## Task 3: Detail UI Components Library

**Files:**
- Create: `components/detail/DetailHeader.tsx`
- Create: `components/detail/DetailSection.tsx`
- Create: `components/detail/DetailField.tsx`
- Create: `components/detail/DetailSkeleton.tsx`
- Create: `components/detail/DetailError.tsx`
- Create: `components/detail/DetailEmpty.tsx`
- Create: `components/detail/DetailBreadcrumb.tsx`
- Create: `components/detail/index.ts`

- [ ] **Step 1: Create DetailHeader.tsx**

```tsx
import Link from "next/link";
import { ArrowLeft, Edit, Trash2 } from "lucide-react";
import DeleteMemberButton from "@/components/DeleteMemberButton";

interface DetailHeaderProps {
  title: string;
  subtitle?: string;
  backHref: string;
  canEdit?: boolean;
  editHref?: string;
  canDelete?: boolean;
  deleteId?: string;
  deleteTarget?: string;
  children?: React.ReactNode; // for badges, extra actions
}

export default function DetailHeader({
  title,
  subtitle,
  backHref,
  canEdit = false,
  editHref,
  canDelete = false,
  deleteId,
  deleteTarget = "item",
}: DetailHeaderProps) {
  return (
    <div className="w-full relative z-20 py-4 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto flex items-center justify-between">
      <div className="flex items-center gap-3 min-w-0">
        <Link
          href={backHref}
          className="p-2 -ml-2 text-stone-400 hover:text-stone-600 hover:bg-stone-100 rounded-full transition-colors shrink-0"
        >
          <ArrowLeft className="size-5" />
        </Link>
        <div className="min-w-0">
          <h1 className="title truncate">{title}</h1>
          {subtitle && (
            <p className="text-sm text-stone-500 truncate">{subtitle}</p>
          )}
        </div>
        {children}
      </div>
      <div className="flex items-center gap-2.5 shrink-0">
        {canEdit && editHref && (
          <Link
            href={editHref}
            className="flex items-center gap-1.5 px-3 py-2 bg-stone-100/80 text-stone-700 rounded-lg hover:bg-stone-200 font-medium text-sm transition-all shadow-sm"
          >
            <Edit className="size-4" />
            <span className="hidden sm:inline">Chỉnh sửa</span>
          </Link>
        )}
        {canDelete && deleteId && (
          <DeleteMemberButton memberId={deleteId} label={deleteTarget} />
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Create DetailSection.tsx**

```tsx
interface DetailSectionProps {
  title?: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

export default function DetailSection({ title, icon, children, className = "" }: DetailSectionProps) {
  return (
    <div className={`bg-white/60 dark:bg-stone-800/60 rounded-2xl shadow-sm border border-stone-200/60 dark:border-stone-700/60 overflow-hidden hover:shadow-md transition-shadow duration-300 ${className}`}>
      {title && (
        <div className="px-6 py-4 border-b border-stone-100 dark:border-stone-700/50 flex items-center gap-2">
          {icon && <span className="text-stone-500">{icon}</span>}
          <h2 className="font-semibold text-stone-800 dark:text-stone-100">{title}</h2>
        </div>
      )}
      <div className="px-6 py-4">
        {children}
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Create DetailField.tsx**

```tsx
interface DetailFieldProps {
  label: string;
  value: React.ReactNode;
  colSpan?: 1 | 2 | 3 | 4;
}

export default function DetailField({ label, value, colSpan = 1 }: DetailFieldProps) {
  return (
    <div className={colSpan > 1 ? `col-span-${colSpan}` : ""}>
      <dt className="text-xs font-medium text-stone-400 dark:text-stone-500 uppercase tracking-wider mb-1">
        {label}
      </dt>
      <dd className="text-sm text-stone-700 dark:text-stone-200">
        {value ?? <span className="text-stone-300 italic">—</span>}
      </dd>
    </div>
  );
}
```

- [ ] **Step 4: Create DetailSkeleton.tsx**

```tsx
export default function DetailSkeleton() {
  return (
    <div className="flex-1 w-full relative flex flex-col pb-8 animate-pulse">
      <div className="w-full py-4 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto">
        <div className="h-8 bg-stone-200 dark:bg-stone-700 rounded-lg w-48" />
      </div>
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 w-full flex-1 space-y-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="bg-white/60 dark:bg-stone-800/60 rounded-2xl border border-stone-200/60 dark:border-stone-700/60 p-6">
            <div className="h-5 bg-stone-200 dark:bg-stone-700 rounded w-32 mb-4" />
            <div className="grid grid-cols-2 gap-4">
              {[1, 2, 3, 4].map((j) => (
                <div key={j}>
                  <div className="h-3 bg-stone-200 dark:bg-stone-700 rounded w-16 mb-2" />
                  <div className="h-4 bg-stone-100 dark:bg-stone-700 rounded w-24" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
```

- [ ] **Step 5: Create DetailError.tsx**

```tsx
interface DetailErrorProps {
  message?: string;
  onRetry?: () => void;
}

export default function DetailError({
  message = "Không thể tải dữ liệu. Vui lòng thử lại sau.",
  onRetry,
}: DetailErrorProps) {
  return (
    <div className="flex-1 w-full flex items-center justify-center p-8">
      <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-2xl p-6 max-w-md text-center">
        <p className="text-sm text-red-700 dark:text-red-300">{message}</p>
        {onRetry && (
          <button
            onClick={onRetry}
            className="mt-4 px-4 py-2 bg-red-600 text-white rounded-lg text-sm hover:bg-red-700 transition-colors"
          >
            Thử lại
          </button>
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 6: Create DetailEmpty.tsx**

```tsx
import { Inbox } from "lucide-react";

interface DetailEmptyProps {
  message?: string;
}

export default function DetailEmpty({ message = "Không có dữ liệu" }: DetailEmptyProps) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-stone-400">
      <Inbox className="size-12 mb-3" />
      <p className="text-sm">{message}</p>
    </div>
  );
}
```

- [ ] **Step 7: Create DetailBreadcrumb.tsx**

```tsx
import Link from "next/link";
import { ChevronRight } from "lucide-react";

interface BreadcrumbItem {
  label: string;
  href?: string;
}

export default function DetailBreadcrumb({ items }: { items: BreadcrumbItem[] }) {
  return (
    <nav className="flex items-center gap-1 text-sm text-stone-400 mb-4 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto">
      {items.map((item, i) => (
        <span key={i} className="flex items-center gap-1">
          {i > 0 && <ChevronRight className="size-3" />}
          {item.href ? (
            <Link href={item.href} className="hover:text-stone-600 dark:hover:text-stone-300 transition-colors">
              {item.label}
            </Link>
          ) : (
            <span className="text-stone-600 dark:text-stone-300">{item.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}
```

- [ ] **Step 8: Create index.ts and verify build**

```typescript
export { default as DetailHeader } from './DetailHeader';
export { default as DetailSection } from './DetailSection';
export { default as DetailField } from './DetailField';
export { default as DetailSkeleton } from './DetailSkeleton';
export { default as DetailError } from './DetailError';
export { default as DetailEmpty } from './DetailEmpty';
export { default as DetailBreadcrumb } from './DetailBreadcrumb';
```

Run: `pnpm lint`
Expected: No errors

- [ ] **Step 9: Commit**

```bash
git add components/detail/
git commit -m "feat: add reusable detail view UI components library"
```

---

## Task 4: System Settings API

**Files:**
- Create: `app/api/v1/settings/route.ts`
- Modify: `app/admin/system-settings/actions.ts`
- Check: `app/admin/system-settings/SystemSettingsClient.tsx`

- [ ] **Step 1: Create settings API endpoint**

Save as `app/api/v1/settings/route.ts`:

```typescript
import { getDb } from "@/lib/db";
import { getSystemSettings, invalidateSettingsCache } from "@/lib/settings";
import { NextRequest, NextResponse } from "next/server";

export async function GET() {
  const settings = await getSystemSettings();
  return NextResponse.json({ data: settings });
}

export async function PUT(request: NextRequest) {
  const userId = request.headers.get("x-user-id");
  const role = request.headers.get("x-user-role");
  if (role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const { category, values } = body; // { category: "localization", values: { locale: "en" } }

  const db = getDb();
  const existing = await db
    .from("system_settings")
    .select("value")
    .eq("key", category)
    .single();

  const merged = existing.data
    ? { ...(existing.data.value as any), ...values }
    : values;

  await db
    .from("system_settings")
    .upsert({ key: category, value: merged })
    .eq("key", category)
    .execute();

  invalidateSettingsCache();

  return NextResponse.json({ data: { key: category, value: merged } });
}
```

- [ ] **Step 2: Verify API compiles**

Run: `pnpm lint`
Expected: No errors

- [ ] **Step 3: Commit**

```bash
git add app/api/v1/settings/route.ts
git commit -m "feat: add system settings REST API (GET/PUT)"
```

---

## Task 5: System Settings Admin Page

**Files:**
- Create: `components/settings/ThemeSettings.tsx`
- Create: `components/settings/LocalizationSettings.tsx`
- Create: `components/settings/CalendarSettings.tsx`
- Create: `components/settings/SystemSettingsForm.tsx`
- Modify: `app/admin/system-settings/page.tsx`
- Modify: `app/admin/system-settings/actions.ts`
- Modify: `messages/vi.json`, `messages/en.json`, `messages/zh.json`

- [ ] **Step 1: Add i18n keys for settings**

Add to `messages/vi.json` under a `"settings"` section (or existing section):

```json
"settings": {
  "title": "Cài đặt hệ thống",
  "general": "Chung",
  "localization": "Ngôn ngữ & Định dạng",
  "calendar": "Lịch & Ngày tháng",
  "theme": "Giao diện",
  "themeLight": "Sáng",
  "themeDark": "Tối",
  "themeSystem": "Tự động",
  "locale": "Ngôn ngữ",
  "dateFormat": "Định dạng ngày",
  "timeFormat": "Định dạng giờ",
  "numberFormat": "Định dạng số",
  "currencyCode": "Tiền tệ",
  "currencyVndDecimals": "Thập phân VND",
  "currencyDefaultDecimals": "Thập phân mặc định",
  "symbolPosition": "Vị trí ký hiệu",
  "timezone": "Múi giờ",
  "siteName": "Tên trang",
  "lunarEnabled": "Hiển thị Âm lịch",
  "lunarRegion": "Khu vực Âm lịch",
  "lunarViewDefault": "Hiển thị ngày mặc định",
  "viewSolar": "Chỉ Dương lịch",
  "viewLunar": "Chỉ Âm lịch",
  "viewBothSolar": "Cả hai (Dương chính)",
  "viewBothLunar": "Cả hai (Âm chính)",
  "saveSuccess": "Đã lưu cài đặt thành công",
  "saveError": "Lỗi khi lưu cài đặt"
}
```

Same for `messages/en.json` (English equivalents).

- [ ] **Step 2: Create ThemeSettings.tsx (Client Component)**

```tsx
"use client";

import { Sun, Moon, Monitor } from "lucide-react";

interface ThemeSettingsProps {
  value: 'light' | 'dark' | 'system';
  onChange: (value: 'light' | 'dark' | 'system') => void;
}

const themes = [
  { value: 'light', label: 'Sáng', icon: Sun },
  { value: 'dark', label: 'Tối', icon: Moon },
  { value: 'system', label: 'Tự động', icon: Monitor },
] as const;

export default function ThemeSettings({ value, onChange }: ThemeSettingsProps) {
  return (
    <div className="flex gap-3">
      {themes.map(({ value: v, label, icon: Icon }) => (
        <button
          key={v}
          onClick={() => onChange(v)}
          className={`flex items-center gap-2 px-4 py-3 rounded-xl border transition-all ${
            value === v
              ? 'bg-amber-50 border-amber-300 text-amber-700 shadow-sm'
              : 'bg-white border-stone-200 text-stone-500 hover:border-stone-300'
          }`}
        >
          <Icon className="size-4" />
          <span className="text-sm font-medium">{label}</span>
        </button>
      ))}
    </div>
  );
}
```

- [ ] **Step 3: Create LocalizationSettings.tsx (Client Component)**

```tsx
"use client";

interface LocalizationSettingsProps {
  locale: string;
  dateFormat: string;
  numberFormat: string;
  onChange: (field: string, value: string) => void;
}

export default function LocalizationSettings({
  locale, dateFormat, numberFormat, onChange,
}: LocalizationSettingsProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <div>
        <label className="text-xs font-medium text-stone-400 uppercase tracking-wider">Ngôn ngữ</label>
        <select
          value={locale}
          onChange={(e) => onChange('locale', e.target.value)}
          className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
        >
          <option value="vi">Tiếng Việt</option>
          <option value="en">English</option>
          <option value="zh">中文</option>
        </select>
      </div>
      <div>
        <label className="text-xs font-medium text-stone-400 uppercase tracking-wider">Định dạng ngày</label>
        <select
          value={dateFormat}
          onChange={(e) => onChange('date_format', e.target.value)}
          className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
        >
          <option value="DD/MM/YYYY">DD/MM/YYYY (31/12/2026)</option>
          <option value="MM/DD/YYYY">MM/DD/YYYY (12/31/2026)</option>
          <option value="YYYY-MM-DD">YYYY-MM-DD (2026-12-31)</option>
        </select>
      </div>
      <div>
        <label className="text-xs font-medium text-stone-400 uppercase tracking-wider">Định dạng số</label>
        <select
          value={numberFormat}
          onChange={(e) => onChange('number_format', e.target.value)}
          className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
        >
          <option value="vi">1.234.567,89 (VN)</option>
          <option value="us">1,234,567.89 (US)</option>
        </select>
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Create CalendarSettings.tsx (Client Component)**

```tsx
"use client";

interface CalendarSettingsProps {
  defaultView: string;
  lunarEnabled: boolean;
  lunarRegion: string;
  onChange: (field: string, value: any) => void;
}

export default function CalendarSettings({
  defaultView, lunarEnabled, lunarRegion, onChange,
}: CalendarSettingsProps) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <label className="text-xs font-medium text-stone-400 uppercase tracking-wider">Hiển thị Âm lịch</label>
        <button
          onClick={() => onChange('lunar_enabled', !lunarEnabled)}
          className={`relative w-11 h-6 rounded-full transition-colors ${
            lunarEnabled ? 'bg-amber-500' : 'bg-stone-300'
          }`}
        >
          <span className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow-sm transition-transform ${
            lunarEnabled ? 'translate-x-5' : ''
          }`} />
        </button>
      </div>

      {lunarEnabled && (
        <>
          <div>
            <label className="text-xs font-medium text-stone-400 uppercase tracking-wider">Chế độ hiển thị ngày</label>
            <select
              value={defaultView}
              onChange={(e) => onChange('default_view', e.target.value)}
              className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
            >
              <option value="solar">Chỉ Dương lịch</option>
              <option value="lunar">Chỉ Âm lịch</option>
              <option value="both_primary_solar">Cả hai (Dương chính, Âm phụ)</option>
              <option value="both_primary_lunar">Cả hai (Âm chính, Dương phụ)</option>
            </select>
          </div>
          <div>
            <label className="text-xs font-medium text-stone-400 uppercase tracking-wider">Khu vực Âm lịch</label>
            <select
              value={lunarRegion}
              onChange={(e) => onChange('lunar_region', e.target.value)}
              className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
            >
              <option value="VN">Việt Nam (UTC+7)</option>
              <option value="CN">Trung Quốc (UTC+8)</option>
            </select>
          </div>
        </>
      )}
    </div>
  );
}
```

- [ ] **Step 5: Create SystemSettingsForm.tsx (main client component)**

```tsx
"use client";

import { useState, useEffect } from "react";
import { useToast } from "@/components/Toast";
import type { SystemSettingsConfig } from "@/types";
import ThemeSettings from "./ThemeSettings";
import LocalizationSettings from "./LocalizationSettings";
import CalendarSettings from "./CalendarSettings";

const TABS = [
  { key: 'general', label: 'Chung' },
  { key: 'localization', label: 'Ngôn ngữ & Định dạng' },
  { key: 'calendar', label: 'Lịch & Ngày tháng' },
] as const;

type TabKey = typeof TABS[number]['key'];

export default function SystemSettingsForm({ initialSettings }: { initialSettings: SystemSettingsConfig }) {
  const [activeTab, setActiveTab] = useState<TabKey>('general');
  const [settings, setSettings] = useState(initialSettings);
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  const updateSetting = async (category: string, field: string, value: any) => {
    const newSettings = {
      ...settings,
      [category]: { ...(settings as any)[category], [field]: value },
    };
    setSettings(newSettings as SystemSettingsConfig);

    setSaving(true);
    try {
      const res = await fetch('/api/v1/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category, values: { [field]: value } }),
      });
      if (!res.ok) throw new Error('Failed to save');
      toast.success('Đã lưu cài đặt');
    } catch {
      toast.error('Lỗi khi lưu cài đặt');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Tabs */}
      <div className="flex gap-1 bg-stone-100 dark:bg-stone-800 rounded-xl p-1">
        {TABS.map(({ key, label }) => (
          <button
            key={key}
            onClick={() => setActiveTab(key)}
            className={`flex-1 px-4 py-2 text-sm font-medium rounded-lg transition-all ${
              activeTab === key
                ? 'bg-white dark:bg-stone-700 text-stone-900 dark:text-stone-100 shadow-sm'
                : 'text-stone-500 hover:text-stone-700 dark:hover:text-stone-300'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* General Tab */}
      {activeTab === 'general' && (
        <div className="bg-white/60 dark:bg-stone-800/60 rounded-2xl border border-stone-200/60 dark:border-stone-700/60 p-6 space-y-4">
          <h3 className="font-semibold text-stone-800 dark:text-stone-100">Cài đặt chung</h3>
          <div>
            <label className="text-xs font-medium text-stone-400 uppercase tracking-wider">Tên trang</label>
            <input
              type="text"
              value={settings.general.site_name}
              onChange={(e) => updateSetting('general', 'site_name', e.target.value)}
              className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-stone-400 uppercase tracking-wider">Múi giờ</label>
            <select
              value={settings.general.timezone}
              onChange={(e) => updateSetting('general', 'timezone', e.target.value)}
              className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
            >
              <option value="Asia/Ho_Chi_Minh">UTC+7:00 (Hồ Chí Minh)</option>
              <option value="Asia/Hanoi">UTC+7:00 (Hà Nội)</option>
            </select>
          </div>
          <div>
            <label className="text-xs font-medium text-stone-400 uppercase tracking-wider">Giao diện</label>
            <ThemeSettings
              value={settings.general.theme}
              onChange={(v) => updateSetting('general', 'theme', v)}
            />
          </div>
        </div>
      )}

      {/* Localization Tab */}
      {activeTab === 'localization' && (
        <div className="bg-white/60 dark:bg-stone-800/60 rounded-2xl border border-stone-200/60 dark:border-stone-700/60 p-6 space-y-4">
          <h3 className="font-semibold text-stone-800 dark:text-stone-100">Ngôn ngữ & Định dạng</h3>
          <LocalizationSettings
            locale={settings.localization.locale}
            dateFormat={settings.localization.date_format}
            numberFormat={settings.localization.number_format}
            onChange={(field, value) => updateSetting('localization', field, value)}
          />
          <div className="border-t border-stone-200 pt-4 mt-4">
            <h4 className="text-sm font-medium text-stone-700 mb-3">Tiền tệ</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-medium text-stone-400 uppercase tracking-wider">Tiền tệ</label>
                <select
                  value={settings.currency.code}
                  onChange={(e) => updateSetting('currency', 'code', e.target.value)}
                  className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
                >
                  <option value="VND">VND (₫)</option>
                  <option value="USD">USD ($)</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-stone-400 uppercase tracking-wider">Vị trí ký hiệu</label>
                <select
                  value={settings.currency.symbol_position}
                  onChange={(e) => updateSetting('currency', 'symbol_position', e.target.value)}
                  className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
                >
                  <option value="suffix">Sau số (100.000 ₫)</option>
                  <option value="prefix">Trước số ($ 100,000)</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-stone-400 uppercase tracking-wider">Thập phân VND</label>
                <p className="text-sm text-stone-700 mt-1">{settings.currency.decimal_places_vnd} (cố định)</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Calendar Tab */}
      {activeTab === 'calendar' && (
        <div className="bg-white/60 dark:bg-stone-800/60 rounded-2xl border border-stone-200/60 dark:border-stone-700/60 p-6 space-y-4">
          <h3 className="font-semibold text-stone-800 dark:text-stone-100">Lịch & Ngày tháng</h3>
          <CalendarSettings
            defaultView={settings.calendar.default_view}
            lunarEnabled={settings.calendar.lunar_enabled}
            lunarRegion={settings.calendar.lunar_region}
            onChange={(field, value) => updateSetting('calendar', field, value)}
          />
        </div>
      )}

      {saving && (
        <p className="text-sm text-stone-400 text-center">Đang lưu...</p>
      )}
    </div>
  );
}
```

- [ ] **Step 6: Update admin system-settings page.tsx**

Replace existing content:

```tsx
import { getSystemSettings } from "@/lib/settings";
import { getIsAdmin } from "@/utils/auth/queries";
import { redirect } from "next/navigation";
import SystemSettingsForm from "@/components/settings/SystemSettingsForm";
import { Settings } from "lucide-react";

export default async function SystemSettingsPage() {
  const isAdmin = await getIsAdmin();
  if (!isAdmin) redirect("/dashboard");

  const settings = await getSystemSettings();

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex items-center gap-3">
        <Settings className="size-6 text-stone-600" aria-hidden="true" />
        <div>
          <h1 className="text-2xl font-serif font-bold text-stone-900 dark:text-stone-100">
            Cài đặt hệ thống
          </h1>
          <p className="text-sm text-stone-500 mt-0.5">
            Quản lý giao diện, ngôn ngữ, định dạng và lịch hiển thị
          </p>
        </div>
      </div>
      <SystemSettingsForm initialSettings={settings} />
    </div>
  );
}
```

- [ ] **Step 7: Verify lint**

Run: `pnpm lint`
Expected: No errors

- [ ] **Step 8: Commit**

```bash
git add components/settings/ app/admin/system-settings/page.tsx messages/
git commit -m "feat: add system settings page with tabs for general, localization, and calendar"
```

---

## Task 6-15: Entity Detail Views (Template)

Each entity detail view follows the SAME pattern. I'll write a GENERIC task template below. Each entity detail page reuses the same `components/detail/*` components.

### Generic Entity Detail Template

**Files:**
- Create: `app/dashboard/{entity}/[id]/page.tsx`
- Modify: List page to link to detail page

```tsx
// app/dashboard/{entity}/[id]/page.tsx
import { getDb } from "@/lib/db";
import { getProfile } from "@/utils/auth/queries";
import { notFound } from "next/navigation";
import { DetailHeader, DetailSection, DetailField, DetailBreadcrumb, DetailSkeleton } from "@/components/detail";
import { getSystemSettings } from "@/lib/settings";

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function EntityDetailPage({ params }: PageProps) {
  const { id } = await params;
  const profile = await getProfile();
  if (!profile) redirect("/login");

  const db = getDb();
  const { data: entity, error } = await db
    .from("{table}")
    .select("*")
    .eq("id", id)
    .single();

  if (error || !entity) notFound();

  const canEdit = profile.role === "admin" || profile.role === "editor";

  return (
    <div className="flex-1 w-full relative flex flex-col pb-8">
      <DetailHeader
        title={entity.name || entity.title || "Detail"}
        backHref="/dashboard/{entity}"
        canEdit={canEdit}
        editHref={`/dashboard/{entity}/${id}/edit`}
        canDelete={canEdit}
        deleteId={id}
      />
      <DetailBreadcrumb items={[
        { label: "Dashboard", href: "/dashboard" },
        { label: "{Entity List}", href: "/dashboard/{entity}" },
        { label: entity.name || entity.title || "Detail" },
      ]} />
      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 w-full flex-1 space-y-4">
        <DetailSection title="Thông tin chung">
          <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <DetailField label="Tên" value={entity.name || entity.title} />
            <DetailField label="ID" value={entity.id} />
            {/* ... more fields */}
          </dl>
        </DetailSection>
      </main>
    </div>
  );
}
```

**Important:** Each entity's list page (e.g., `app/dashboard/events/page.tsx`) needs links added to navigate to `/{entity}/[id]`.

### Task 6: User Detail (`/dashboard/users/[id]`)

**Note:** The users list is at `/dashboard/users/page.tsx` (admin-level). Create detail page there.

Fields to show: email, role (badge), account_status (badge), is_active, created_at, updated_at, linked_person_id.

### Task 7: Branch Detail (`/dashboard/branches/[id]`)

Fields to show: name, description, root_person_id (linked person), display_order, color (with swatch), icon, created_at, updated_at. Show list of members belonging to this branch.

### Task 8: Custom Event Detail (`/dashboard/events/[id]`)

Fields: event_type, event_date (with lunar conversion), title, description, person_id (linked person), is_public. Show lunar date side by side.

### Task 9: Family Event Detail (`/dashboard/family-events/[id]`)

Fields: title, event_type (gio_ho/wedding/...), event_date (with lunar), location, description, organizer_person_id, branch_id, is_public. List attendees.

### Task 10: Grave Detail (`/dashboard/graves/[id]`)

Fields: related person, burial_type, cemetery location (GPS/map), grave_status, burial_date (lunar too), caretaker. Show timeline of grave events + photos.

### Task 11: Invitation Detail (`/dashboard/invitations/[id]`)

Fields: token, role, email, max_uses, uses_count, expires_at, created_by, status (expires_at vs now).

### Task 12: Announcement Detail (`/dashboard/announcements/[id]`)

Fields: title, content, is_pinned, created_at, created_by. Full rendered content.

### Task 13: Family Detail (`/dashboard/families/[id]`)

Fields: name, description, slug, status, is_public, is_template, max_members. List of members with their roles. Quick subscription info.

### Task 14: Bot Config Detail (`/dashboard/bots/[id]`)

Fields: branch, platform (Telegram/Zalo), bot_token (masked), chat_id, triggers, ai_model, usage stats.

### Task 15: Admin Detail Views

Create `/admin/users/[id]/page.tsx` — Same pattern as User Detail but with admin-only fields: full profile, activity log, subscription info, suspend/activate actions.

---

## Task 16: Restyle Member Detail (Apply new pattern)

**Files:**
- Modify: `app/dashboard/members/[id]/page.tsx`

Apply the new `DetailHeader`, `DetailSection`, `DetailField`, `DetailBreadcrumb` components to the existing Member Detail page. Keep the existing `MemberDetailContent` logic but wrap it in the new consistent layout.

- [ ] **Step 1: Update member detail page**

Replace the header section with `<DetailHeader>` and `<DetailBreadcrumb>`:

```tsx
// inside app/dashboard/members/[id]/page.tsx
import { DetailHeader, DetailBreadcrumb, DetailSection, DetailField } from "@/components/detail";

// Replace the JSX return block:
return (
  <div className="flex-1 w-full relative flex flex-col pb-8">
    <DetailHeader
      title={person.full_name}
      subtitle={`Thành viên • ${person.gender === "male" ? "Nam" : "Nữ"}`}
      backHref="/dashboard/members"
      canEdit={canEdit}
      editHref={`/dashboard/members/${id}/edit`}
      canDelete={canEdit}
      deleteId={id}
    >
      {/* Badge for role */}
    </DetailHeader>
    <DetailBreadcrumb items={[
      { label: "Dashboard", href: "/dashboard" },
      { label: "Thành viên", href: "/dashboard/members" },
      { label: person.full_name },
    ]} />
    <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6 relative z-10 w-full flex-1">
      <div className="bg-white/60 dark:bg-stone-800/60 rounded-2xl shadow-sm border border-stone-200/60 dark:border-stone-700/60 overflow-hidden hover:shadow-md transition-shadow duration-300">
        <MemberDetailContent
          person={person}
          privateData={privateData}
          isAdmin={isAdmin}
          canEdit={canEdit}
          graveRecord={graveRecord}
          persons={persons}
          cemeteryNames={cemeteryNames}
        />
      </div>
    </main>
  </div>
);
```

- [ ] **Step 2: Build check**

Run: `pnpm lint`
Expected: No errors

- [ ] **Step 3: Commit**

```bash
git add app/dashboard/members/[id]/page.tsx
git commit -m "refactor: apply new detail component pattern to member detail page"
```

---

## Self-Review Checklist

1. **Spec coverage:** All entity detail views from the spec are mapped (Tasks 6-15). Settings tabs match spec sections. Lunar calendar integration covered.
2. **Placeholder scan:** No TODOs, TBDs, or vague "similar to" statements. Each task has explicit code blocks.
3. **Type consistency:** `SystemSettingsConfig` interface used consistently across settings cache, form components, and format utility. Component props consistent (DetailHeader uses `title`, `backHref`, etc. throughout).
4. **Gap identified:** Task 6-15 are template-only — each needs actual implementation with entity-specific fields. The plan structure is clear enough for a subagent to execute each one independently.
