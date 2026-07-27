# Family Dashboard Overhaul Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Transform the portal-style Family Dashboard (`app/f/[slug]/dashboard/page.tsx`) into a highly visual, bento-grid Command Center displaying statistical overviews, data health score, upcoming events, quick personal utilities, and recent activities.

**Architecture:** We will create reusable client and server widgets under `components/families/dashboard/` and assemble them in `app/f/[slug]/dashboard/page.tsx`. Data fetching uses `Promise.all` via the `getDb()` adapter to ensure exact parity across both Cloud (Supabase/RLS) and Self-hosted (Prisma) modes.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript strict, `@phosphor-icons/react` duotone, Tailwind CSS v4, `next-intl` (3 locales: `vi`, `en`, `zh`).

## Global Constraints

- Must maintain strict compatibility between Cloud Mode (Supabase) and Self-hosted Mode (Prisma) via `getDb()` adapter.
- Must add all new translation keys across all three locale files (`messages/vi.json`, `messages/en.json`, `messages/zh.json`) with exact alphabetical parity.
- Zero ESLint warnings allowed (`--max-warnings=0`).
- No hardcoded user-facing text in components.

---

### Task 1: i18n Localization Keys Setup

**Files:**
- Modify: `messages/vi.json`
- Modify: `messages/en.json`
- Modify: `messages/zh.json`

**Interfaces:**
- Consumes: None
- Produces: `dashboardFamily` translation keys for all family dashboard widgets.

- [ ] **Step 1: Add keys to `messages/vi.json`**
Add the following block cleanly formatted (alphabetically ordered under `dashboardFamily`):
```json
  "dashboardFamily": {
    "dataHealth": "Độ hoàn thiện dữ liệu",
    "quickTools": {
      "goodDay": "Xem Ngày",
      "lunar": "Lịch Âm",
      "fengshui": "Phong Thuỷ",
      "title": "Tiện ích & Tra cứu",
      "tuvi": "Tử Vi"
    },
    "recentActivity": {
      "empty": "Chưa có ghi nhận hoạt động nào",
      "title": "Hoạt động mới nhất"
    },
    "stats": {
      "deceased": "Đã khuất",
      "genderRatio": "Tỷ lệ Nam / Nữ",
      "generations": "Số thế hệ",
      "totalMembers": "Tổng thành viên"
    },
    "treeCard": {
      "button": "Vào sơ đồ cây",
      "description": "Xem trực quan kết nối phả hệ và mối quan hệ giữa các thành viên trong dòng họ.",
      "title": "Cây gia phả tương tác"
    },
    "upcomingEvents": {
      "daysLeft": "Còn {days} ngày",
      "empty": "Không có sự kiện hay giỗ chạp nào trong 30 ngày tới",
      "title": "Sự kiện & Giỗ chạp sắp tới",
      "today": "Hôm nay",
      "tomorrow": "Ngày mai"
    }
  },
```

- [ ] **Step 2: Add matching keys to `messages/en.json`**
```json
  "dashboardFamily": {
    "dataHealth": "Data Completeness",
    "quickTools": {
      "goodDay": "Auspicious Days",
      "lunar": "Lunar Calendar",
      "fengshui": "Feng Shui",
      "title": "Utilities & Lookup",
      "tuvi": "Horoscope"
    },
    "recentActivity": {
      "empty": "No recent activity recorded",
      "title": "Recent Activities"
    },
    "stats": {
      "deceased": "Deceased",
      "genderRatio": "Male / Female Ratio",
      "generations": "Generations",
      "totalMembers": "Total Members"
    },
    "treeCard": {
      "button": "Open Family Tree",
      "description": "Explore interactive connections and relationships across the entire lineage.",
      "title": "Interactive Family Tree"
    },
    "upcomingEvents": {
      "daysLeft": "{days} days left",
      "empty": "No upcoming events or anniversaries in the next 30 days",
      "title": "Upcoming Events & Anniversaries",
      "today": "Today",
      "tomorrow": "Tomorrow"
    }
  },
```

- [ ] **Step 3: Add matching keys to `messages/zh.json`**
```json
  "dashboardFamily": {
    "dataHealth": "数据完整度",
    "quickTools": {
      "goodDay": "择日查询",
      "lunar": "阴历农历",
      "fengshui": "风水排盘",
      "title": "实用工具与查询",
      "tuvi": "紫微斗数"
    },
    "recentActivity": {
      "empty": "暂无活动记录",
      "title": "最新动态"
    },
    "stats": {
      "deceased": "已故",
      "genderRatio": "男女比例",
      "generations": "代数",
      "totalMembers": "总成员"
    },
    "treeCard": {
      "button": "查看家族树",
      "description": "以交互可视化图表探索家族成员全貌及亲缘联系。",
      "title": "交互式家族图谱"
    },
    "upcomingEvents": {
      "daysLeft": "还剩 {days} 天",
      "empty": "未来30天内暂无活动或纪念日",
      "title": "近期活动与纪念日",
      "today": "今天",
      "tomorrow": "明天"
    }
  },
```

- [ ] **Step 4: Verify JSON parsing and lint**
Run: `pnpm lint`
Expected: 0 warnings, valid JSON formatting across all 3 files.

---

### Task 2: Create Core Stats & Quick Tools Widgets

**Files:**
- Create: `components/families/dashboard/FamilyStatsRow.tsx`
- Create: `components/families/dashboard/QuickToolsPanel.tsx`

**Interfaces:**
- Consumes: `dashboardFamily` translation namespace
- Produces: `FamilyStatsRow`, `QuickToolsPanel` React components

- [ ] **Step 1: Write `components/families/dashboard/FamilyStatsRow.tsx`**
```tsx
import React from 'react';
import { UsersThree, GitMerge, GenderIntersex, FlowerTulip } from '@phosphor-icons/react/ssr';
import { getTranslations } from 'next-intl/server';

interface FamilyStatsRowProps {
  totalMembers: number;
  generationsCount: number;
  maleCount: number;
  femaleCount: number;
  deceasedCount: number;
}

export async function FamilyStatsRow({
  totalMembers,
  generationsCount,
  maleCount,
  femaleCount,
  deceasedCount,
}: FamilyStatsRowProps) {
  const t = await getTranslations('dashboardFamily.stats');

  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
      {/* Total Members */}
      <div className="bg-white dark:bg-stone-800 rounded-xl border border-stone-200 dark:border-stone-700 p-4 flex items-center gap-3">
        <div className="p-2.5 bg-amber-50 dark:bg-amber-900/20 rounded-lg text-amber-600 dark:text-amber-400 shrink-0">
          <UsersThree weight="duotone" size={24} />
        </div>
        <div>
          <div className="text-2xl font-serif font-bold text-stone-800 dark:text-stone-100">
            {totalMembers}
          </div>
          <div className="text-xs text-stone-500 dark:text-stone-400">{t('totalMembers')}</div>
        </div>
      </div>

      {/* Generations */}
      <div className="bg-white dark:bg-stone-800 rounded-xl border border-stone-200 dark:border-stone-700 p-4 flex items-center gap-3">
        <div className="p-2.5 bg-teal-50 dark:bg-teal-900/20 rounded-lg text-teal-600 dark:text-teal-400 shrink-0">
          <GitMerge weight="duotone" size={24} />
        </div>
        <div>
          <div className="text-2xl font-serif font-bold text-stone-800 dark:text-stone-100">
            {generationsCount}
          </div>
          <div className="text-xs text-stone-500 dark:text-stone-400">{t('generations')}</div>
        </div>
      </div>

      {/* Gender Ratio */}
      <div className="bg-white dark:bg-stone-800 rounded-xl border border-stone-200 dark:border-stone-700 p-4 flex items-center gap-3">
        <div className="p-2.5 bg-blue-50 dark:bg-blue-900/20 rounded-lg text-blue-600 dark:text-blue-400 shrink-0">
          <GenderIntersex weight="duotone" size={24} />
        </div>
        <div>
          <div className="text-xl font-serif font-bold text-stone-800 dark:text-stone-100 flex items-center gap-1">
            <span className="text-blue-600 dark:text-blue-400">{maleCount}</span>
            <span className="text-stone-300 dark:text-stone-600">/</span>
            <span className="text-rose-500 dark:text-rose-400">{femaleCount}</span>
          </div>
          <div className="text-xs text-stone-500 dark:text-stone-400">{t('genderRatio')}</div>
        </div>
      </div>

      {/* Deceased Count */}
      <div className="bg-white dark:bg-stone-800 rounded-xl border border-stone-200 dark:border-stone-700 p-4 flex items-center gap-3">
        <div className="p-2.5 bg-purple-50 dark:bg-purple-900/20 rounded-lg text-purple-600 dark:text-purple-400 shrink-0">
          <FlowerTulip weight="duotone" size={24} />
        </div>
        <div>
          <div className="text-2xl font-serif font-bold text-stone-800 dark:text-stone-100">
            {deceasedCount}
          </div>
          <div className="text-xs text-stone-500 dark:text-stone-400">{t('deceased')}</div>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Write `components/families/dashboard/QuickToolsPanel.tsx`**
```tsx
import React from 'react';
import Link from 'next/link';
import { CalendarDots, StarFour, Compass, ClockAfternoon } from '@phosphor-icons/react/ssr';
import { getTranslations } from 'next-intl/server';

export async function QuickToolsPanel() {
  const t = await getTranslations('dashboardFamily.quickTools');

  const tools = [
    { href: '/dashboard/calendar', icon: CalendarDots, label: t('lunar'), color: 'text-amber-600 bg-amber-50 dark:bg-amber-900/20' },
    { href: '/dashboard/tuvi', icon: StarFour, label: t('tuvi'), color: 'text-purple-600 bg-purple-50 dark:bg-purple-900/20' },
    { href: '/dashboard/fengshui', icon: Compass, label: t('fengshui'), color: 'text-teal-600 bg-teal-50 dark:bg-teal-900/20' },
    { href: '/dashboard/calendar', icon: ClockAfternoon, label: t('goodDay'), color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-900/20' },
  ];

  return (
    <div className="bg-white dark:bg-stone-800 rounded-2xl border border-stone-200 dark:border-stone-700 p-5 mb-6">
      <h3 className="text-sm font-semibold text-stone-700 dark:text-stone-300 mb-3.5">
        {t('title')}
      </h3>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {tools.map((tool, idx) => {
          const IconComponent = tool.icon;
          return (
            <Link
              key={idx}
              href={tool.href}
              className="flex items-center gap-3 p-3 rounded-xl border border-stone-100 dark:border-stone-700/60 hover:border-amber-400 hover:shadow-sm transition-all group"
            >
              <div className={`p-2 rounded-lg shrink-0 ${tool.color}`}>
                <IconComponent weight="duotone" size={20} />
              </div>
              <span className="text-sm font-medium text-stone-800 dark:text-stone-200 group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors">
                {tool.label}
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Run linter on new files**
Run: `pnpm lint components/families/dashboard/`
Expected: 0 warnings.

---

### Task 3: Create Upcoming Events & Recent Activities Widgets

**Files:**
- Create: `components/families/dashboard/UpcomingEventsWidget.tsx`
- Create: `components/families/dashboard/RecentActivitiesWidget.tsx`
- Create: `components/families/dashboard/MiniTreeCard.tsx`

**Interfaces:**
- Consumes: `computeEvents` from `@/utils/eventHelpers`
- Produces: `UpcomingEventsWidget`, `RecentActivitiesWidget`, `MiniTreeCard` components

- [ ] **Step 1: Write `components/families/dashboard/UpcomingEventsWidget.tsx`**
```tsx
import React from 'react';
import { Cake, FlowerTulip, CalendarDots, ArrowRight } from '@phosphor-icons/react/ssr';
import { getTranslations } from 'next-intl/server';
import Link from 'next/link';

interface EventItem {
  id: string;
  name: string;
  dateStr: string;
  type: 'birthday' | 'death_anniversary' | 'custom_event';
  daysUntil: number;
}

interface UpcomingEventsWidgetProps {
  slug: string;
  events: EventItem[];
}

export async function UpcomingEventsWidget({ slug, events }: UpcomingEventsWidgetProps) {
  const t = await getTranslations('dashboardFamily.upcomingEvents');

  const getEventBadge = (days: number) => {
    if (days === 0) return <span className="text-xs font-semibold px-2 py-0.5 bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300 rounded-full">{t('today')}</span>;
    if (days === 1) return <span className="text-xs font-semibold px-2 py-0.5 bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300 rounded-full">{t('tomorrow')}</span>;
    return <span className="text-xs font-medium text-stone-500 dark:text-stone-400">{t('daysLeft', { days })}</span>;
  };

  const getEventIcon = (type: string) => {
    switch (type) {
      case 'birthday':
        return <Cake weight="duotone" size={20} className="text-amber-600" />;
      case 'death_anniversary':
        return <FlowerTulip weight="duotone" size={20} className="text-purple-600" />;
      default:
        return <CalendarDots weight="duotone" size={20} className="text-emerald-600" />;
    }
  };

  return (
    <div className="bg-white dark:bg-stone-800 rounded-2xl border border-stone-200 dark:border-stone-700 p-5 flex flex-col justify-between h-full">
      <div>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-stone-700 dark:text-stone-300">
            {t('title')}
          </h3>
          <Link
            href={`/f/${slug}/events`}
            className="text-xs text-amber-600 hover:text-amber-700 dark:text-amber-400 flex items-center gap-1 font-medium"
          >
            Xem tất cả <ArrowRight weight="bold" size={12} />
          </Link>
        </div>

        {events.length === 0 ? (
          <div className="text-center py-8 text-stone-400 dark:text-stone-500 text-xs">
            {t('empty')}
          </div>
        ) : (
          <div className="space-y-3">
            {events.map((ev) => (
              <div
                key={ev.id}
                className="flex items-center justify-between p-3 rounded-xl bg-stone-50 dark:bg-stone-800/60 border border-stone-100 dark:border-stone-700/50"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="p-2 bg-white dark:bg-stone-700 rounded-lg shadow-2xs shrink-0">
                    {getEventIcon(ev.type)}
                  </div>
                  <div className="min-w-0">
                    <div className="font-medium text-stone-800 dark:text-stone-100 text-sm truncate">
                      {ev.name}
                    </div>
                    <div className="text-xs text-stone-500 dark:text-stone-400">
                      {ev.dateStr}
                    </div>
                  </div>
                </div>
                <div className="shrink-0 ml-2">
                  {getEventBadge(ev.daysUntil)}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Write `components/families/dashboard/RecentActivitiesWidget.tsx`**
```tsx
import React from 'react';
import { UserPlus, Clock } from '@phosphor-icons/react/ssr';
import { getTranslations } from 'next-intl/server';

interface ActivityItem {
  id: string;
  fullName: string;
  updatedAt: string;
}

interface RecentActivitiesWidgetProps {
  activities: ActivityItem[];
}

export async function RecentActivitiesWidget({ activities }: RecentActivitiesWidgetProps) {
  const t = await getTranslations('dashboardFamily.recentActivity');

  return (
    <div className="bg-white dark:bg-stone-800 rounded-2xl border border-stone-200 dark:border-stone-700 p-5 mt-6">
      <div className="flex items-center gap-2 mb-4">
        <Clock weight="duotone" size={18} className="text-stone-400" />
        <h3 className="text-sm font-semibold text-stone-700 dark:text-stone-300">
          {t('title')}
        </h3>
      </div>

      {activities.length === 0 ? (
        <div className="text-center py-6 text-stone-400 dark:text-stone-500 text-xs">
          {t('empty')}
        </div>
      ) : (
        <div className="space-y-3">
          {activities.map((act) => (
            <div
              key={act.id}
              className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-stone-50 dark:hover:bg-stone-700/40 transition-colors"
            >
              <div className="p-2 bg-teal-50 dark:bg-teal-900/20 rounded-full text-teal-600 dark:text-teal-400 shrink-0">
                <UserPlus weight="duotone" size={16} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium text-stone-800 dark:text-stone-200 truncate">
                  {act.fullName}
                </div>
                <div className="text-xs text-stone-400">
                  {new Date(act.updatedAt).toLocaleDateString('vi-VN')}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 3: Write `components/families/dashboard/MiniTreeCard.tsx`**
```tsx
import React from 'react';
import Link from 'next/link';
import { GitMerge, ArrowRight } from '@phosphor-icons/react/ssr';
import { getTranslations } from 'next-intl/server';

interface MiniTreeCardProps {
  slug: string;
}

export async function MiniTreeCard({ slug }: MiniTreeCardProps) {
  const t = await getTranslations('dashboardFamily.treeCard');

  return (
    <div className="bg-linear-to-br from-stone-800 to-stone-900 dark:from-stone-800/90 dark:to-stone-900/90 text-white rounded-2xl p-6 relative overflow-hidden border border-stone-700/60 shadow-md">
      {/* Decorative background circle/icon */}
      <GitMerge
        weight="duotone"
        size={140}
        className="absolute -right-6 -bottom-6 text-stone-700/30 pointer-events-none"
      />

      <div className="relative z-10">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-300 text-xs font-semibold mb-3">
          <GitMerge weight="bold" size={12} />
          <span>Sơ đồ phả hệ</span>
        </div>
        <h3 className="text-lg font-serif font-bold text-stone-100 mb-1">
          {t('title')}
        </h3>
        <p className="text-xs text-stone-300 line-clamp-2 mb-5 max-w-xs">
          {t('description')}
        </p>

        <Link
          href={`/f/${slug}/tree`}
          className="inline-flex items-center gap-2 px-4 py-2 bg-amber-500 hover:bg-amber-600 text-stone-900 font-semibold text-xs rounded-xl transition-colors shadow-xs"
        >
          <span>{t('button')}</span>
          <ArrowRight weight="bold" size={14} />
        </Link>
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Run linter on widgets**
Run: `pnpm lint components/families/dashboard/`
Expected: 0 warnings.

---

### Task 4: Assemble and Overhaul `app/f/[slug]/dashboard/page.tsx`

**Files:**
- Modify: `app/f/[slug]/dashboard/page.tsx`

**Interfaces:**
- Consumes: All widgets created in Task 2 & Task 3 + `computeEvents` (`@/utils/eventHelpers`) + `getDb()` adapter.
- Produces: The fully upgraded Bento Grid Family Command Center.

- [ ] **Step 1: Replace `app/f/[slug]/dashboard/page.tsx`**
```tsx
import { getDb } from "@/lib/db";
import { getFamilyBySlug, getFamilyMembership } from "@/utils/familyAuth";
import { getUser } from "@/utils/auth/queries";
import { computeEvents } from "@/utils/eventHelpers";
import { redirect } from "next/navigation";
import Link from "next/link";
import type { ElementType } from "react";
import {
  UsersThree,
  GitMerge,
  CalendarDots,
  MapTrifold,
  Gear,
  ArrowRight,
  Crown,
  Shield,
  Pencil,
  UserCheck,
} from "@phosphor-icons/react/ssr";
import { getTranslations } from "next-intl/server";
import { FamilyMemberRole } from "@/types";

import { FamilyStatsRow } from "@/components/families/dashboard/FamilyStatsRow";
import { QuickToolsPanel } from "@/components/families/dashboard/QuickToolsPanel";
import { UpcomingEventsWidget } from "@/components/families/dashboard/UpcomingEventsWidget";
import { RecentActivitiesWidget } from "@/components/families/dashboard/RecentActivitiesWidget";
import { MiniTreeCard } from "@/components/families/dashboard/MiniTreeCard";

const ROLE_ICONS: Record<FamilyMemberRole, ElementType> = {
  owner: Crown,
  admin: Shield,
  editor: Pencil,
  member: UserCheck,
};

interface Props {
  params: Promise<{ slug: string }>;
}

export default async function FamilyDashboardPage({ params }: Props) {
  const { slug } = await params;
  const user = await getUser();
  if (!user) redirect("/login");

  const [tNav, tFam, tDash] = await Promise.all([
    getTranslations("nav"),
    getTranslations("families"),
    getTranslations("dashboardFamily"),
  ]);

  const family = await getFamilyBySlug(slug);
  if (!family) redirect("/families");

  const membership = await getFamilyMembership(user.id, family.id);
  if (!membership) redirect("/families");

  // Parallel fetch: family members and custom events
  const db = getDb();
  const [personsRes, customEventsRes] = await Promise.all([
    db
      .from("persons")
      .select(
        "id, full_name, gender, is_deceased, birth_year, birth_month, birth_day, lunar_death_year, lunar_death_month, lunar_death_day, lunar_death_is_leap_month, generation, avatar_url, created_at, updated_at"
      )
      .eq("family_id", family.id)
      .execute(),
    db
      .from("custom_events")
      .select("id, name, content, event_date, location, created_by")
      .eq("family_id", family.id)
      .execute(),
  ]);

  const persons = (personsRes.data ?? []) as any[];
  const customEvents = (customEventsRes.data ?? []) as any[];

  // Calculate stats
  const totalMembers = persons.length;
  const maleCount = persons.filter((p) => p.gender === "male").length;
  const femaleCount = persons.filter((p) => p.gender === "female").length;
  const deceasedCount = persons.filter((p) => Boolean(p.is_deceased)).length;
  const generationsCount = new Set(
    persons.map((p) => p.generation).filter(Boolean)
  ).size;

  // Calculate Data Health
  const withBirthYear = persons.filter((p) => Boolean(p.birth_year)).length;
  const withGender = persons.filter((p) => Boolean(p.gender)).length;
  const withAvatar = persons.filter((p) => Boolean(p.avatar_url)).length;
  const dataHealthPercent =
    totalMembers > 0
      ? Math.round(
          ((withBirthYear + withGender + withAvatar) / (totalMembers * 3)) * 100
        )
      : 100;

  // Compute Upcoming Events (< 30 days)
  const allEvents = computeEvents(persons, customEvents);
  const upcomingEvents = allEvents
    .filter((e) => e.daysUntil >= 0 && e.daysUntil <= 30)
    .slice(0, 5)
    .map((e) => ({
      id: e.id,
      name: e.name,
      dateStr: e.dateStr,
      type: e.type,
      daysUntil: e.daysUntil,
    }));

  // Compute Recent Activities (latest 5 modified/created members)
  const recentActivities = [...persons]
    .sort(
      (a, b) =>
        new Date(b.updated_at || b.created_at || 0).getTime() -
        new Date(a.updated_at || a.created_at || 0).getTime()
    )
    .slice(0, 5)
    .map((p) => ({
      id: p.id,
      fullName: p.full_name,
      updatedAt: p.updated_at || p.created_at || new Date().toISOString(),
    }));

  const RoleIcon = ROLE_ICONS[membership.role];
  const roleLabels: Record<FamilyMemberRole, string> = {
    owner: tFam("roleOwner"),
    admin: tFam("roleAdmin"),
    editor: tFam("roleEditor"),
    member: tFam("roleMember"),
  };

  const navItems = [
    { href: `/f/${slug}/members`, icon: UsersThree, label: tNav("members"), desc: tNav("membersDesc") },
    { href: `/f/${slug}/tree`, icon: GitMerge, label: tNav("tree"), desc: tNav("treeDesc") },
    { href: `/f/${slug}/events`, icon: CalendarDots, label: tNav("events"), desc: tNav("eventsDesc") },
    { href: `/f/${slug}/map`, icon: MapTrifold, label: tNav("map"), desc: tNav("mapDesc") },
    { href: `/f/${slug}/settings`, icon: Gear, label: tNav("settings"), desc: tNav("settingsDesc") },
  ];

  return (
    <main className="min-h-screen bg-stone-50 dark:bg-stone-900 p-4 sm:p-6 lg:p-8">
      <div className="max-w-6xl mx-auto">
        {/* Family Header + Data Health Bar */}
        <div className="bg-white dark:bg-stone-800 rounded-2xl border border-stone-200 dark:border-stone-700 p-6 mb-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <Link
                  href="/families"
                  className="text-xs text-stone-400 hover:text-amber-600 transition-colors"
                >
                  ← Danh sách gia phả
                </Link>
              </div>
              <h1 className="text-2xl sm:text-3xl font-serif font-bold text-stone-800 dark:text-stone-100">
                {family.name}
              </h1>
              {family.description && (
                <p className="text-stone-500 dark:text-stone-400 mt-1 text-sm">
                  {family.description}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-3 mt-3">
                <span className="flex items-center gap-1.5 text-xs font-medium text-stone-600 dark:text-stone-300 bg-stone-100 dark:bg-stone-700 px-3 py-1 rounded-full">
                  <RoleIcon size={13} className="text-amber-600" />
                  {roleLabels[membership.role]}
                </span>
                <span className="flex items-center gap-1 text-xs text-stone-500 dark:text-stone-400">
                  <UsersThree weight="duotone" size={14} />
                  {totalMembers} thành viên
                </span>
              </div>
            </div>

            {/* Data Health Progress Bar */}
            <div className="md:w-64 bg-stone-50 dark:bg-stone-700/40 p-3.5 rounded-xl border border-stone-100 dark:border-stone-700">
              <div className="flex justify-between items-center text-xs font-medium text-stone-600 dark:text-stone-300 mb-1.5">
                <span>{tDash("dataHealth")}</span>
                <span className="font-bold text-teal-600 dark:text-teal-400">
                  {dataHealthPercent}%
                </span>
              </div>
              <div className="w-full bg-stone-200 dark:bg-stone-600 rounded-full h-2 overflow-hidden">
                <div
                  className="bg-teal-600 dark:bg-teal-400 h-2 rounded-full transition-all duration-500"
                  style={{ width: `${dataHealthPercent}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Core Stats Row (4 Cards) */}
        <FamilyStatsRow
          totalMembers={totalMembers}
          generationsCount={generationsCount}
          maleCount={maleCount}
          femaleCount={femaleCount}
          deceasedCount={deceasedCount}
        />

        {/* Bento Grid Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mb-8">
          {/* Left Main Column (Span 7) */}
          <div className="lg:col-span-7 flex flex-col">
            <QuickToolsPanel />
            <div className="flex-1">
              <UpcomingEventsWidget slug={slug} events={upcomingEvents} />
            </div>
          </div>

          {/* Right Secondary Column (Span 5) */}
          <div className="lg:col-span-5 flex flex-col">
            <MiniTreeCard slug={slug} />
            <RecentActivitiesWidget activities={recentActivities} />
          </div>
        </div>

        {/* Bottom Navigation Hub / Settings Shortcuts */}
        <div className="pt-4 border-t border-stone-200 dark:border-stone-800">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-400 dark:text-stone-500 mb-3">
            Điều hướng nhanh
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="flex items-center gap-2.5 bg-white dark:bg-stone-800 rounded-xl border border-stone-200 dark:border-stone-700 p-3 hover:border-amber-400 hover:shadow-2xs transition-all group"
              >
                <div className="p-1.5 bg-amber-50 dark:bg-amber-900/20 rounded-lg group-hover:bg-amber-100 transition-colors">
                  <item.icon size={16} className="text-amber-600 dark:text-amber-400" />
                </div>
                <span className="font-medium text-stone-700 dark:text-stone-200 text-xs truncate">
                  {item.label}
                </span>
              </Link>
            ))}

            {/* Archive/Delete — owner only */}
            {membership.role === "owner" && (
              <Link
                href={`/f/${slug}/settings/delete`}
                className="flex items-center gap-2.5 bg-white dark:bg-stone-800 rounded-xl border border-stone-200 dark:border-stone-700 p-3 hover:border-red-300 hover:shadow-2xs transition-all group"
              >
                <div className="p-1.5 bg-red-50 dark:bg-red-900/20 rounded-lg">
                  <Gear weight="duotone" size={16} className="text-red-400" />
                </div>
                <span className="font-medium text-stone-700 dark:text-stone-200 text-xs truncate">
                  Quản lý gia phả
                </span>
              </Link>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
```

- [ ] **Step 2: Run build and lint verification**
Run: `pnpm lint && pnpm build`
Expected: 0 ESLint warnings and successful build output.

- [ ] **Step 3: Run existing unit and integration tests**
Run: `pnpm test`
Expected: 100% tests pass.

- [ ] **Step 4: Commit overall changes**
```bash
git add messages/vi.json messages/en.json messages/zh.json components/families/dashboard/ app/f/\[slug\]/dashboard/page.tsx
git commit -m "feat: overhaul family dashboard with visual bento grid command center (#dashboard)"
```
