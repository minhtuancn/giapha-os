# Plan: Admin Dashboard Overhaul (Plan A)

**Date:** 2026-03-30
**Branch:** `feature/issue-admin-dashboard`
**Estimate:** ~6–8 hours
**Scope:** Stat cards on `/admin`, new analytics page with Recharts, user/family/bot management pages, AI usage tracking table + migration, reset_history column on subscriptions.

---

## Overview

This plan rewrites the `/admin` landing page with live stat cards and a CSS mini bar chart, adds a full analytics page with four Recharts charts, and creates four new admin sub-sections: Users, Families, Bots, and an enhanced Subscriptions page. It also adds the `ai_usage_events` table and the `reset_history` JSONB column.

**All `app/` files are mirrored identically to `apps/web/app/`.**

---

## Prerequisites

```bash
cd /home/dev/giapha-os
git checkout -b feature/issue-admin-dashboard
pnpm add recharts -w
pnpm add @types/recharts -w -D
```

---

## Task 0 — DB Migration + Prisma Schema + Adapter Mapping

### Files
- `docs/migrations/v2.2.0-ai-usage-events.sql` (new)
- `apps/api/prisma/schema.prisma` (modify — add AiUsageEvent model)
- `lib/db/prisma-adapter.ts` (modify — add mapping)

### Steps

- [ ] **0.1** Create migration SQL

`docs/migrations/v2.2.0-ai-usage-events.sql`:
```sql
-- Migration: v2.2.0-ai-usage-events
-- Created: 2026-03-30
-- Description: Add ai_usage_events table and reset_history column on subscriptions

-- ============================================================
-- 1. New table: ai_usage_events
-- ============================================================
CREATE TABLE IF NOT EXISTS ai_usage_events (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  family_id    UUID        REFERENCES families(id) ON DELETE SET NULL,
  model        TEXT        NOT NULL,
  tokens_used  INT         NOT NULL DEFAULT 0,
  request_type TEXT        NOT NULL CHECK (request_type IN ('chat', 'summary', 'search', 'other')),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ai_usage_events_user_id    ON ai_usage_events (user_id);
CREATE INDEX IF NOT EXISTS idx_ai_usage_events_family_id  ON ai_usage_events (family_id);
CREATE INDEX IF NOT EXISTS idx_ai_usage_events_created_at ON ai_usage_events (created_at);
CREATE INDEX IF NOT EXISTS idx_ai_usage_events_type       ON ai_usage_events (request_type);

-- RLS
ALTER TABLE ai_usage_events ENABLE ROW LEVEL SECURITY;

-- Admins can read all; users can read their own
CREATE POLICY "admin_read_ai_usage_events"
  ON ai_usage_events FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
        AND profiles.role = 'admin'
    )
  );

CREATE POLICY "user_read_own_ai_usage_events"
  ON ai_usage_events FOR SELECT
  USING (user_id = auth.uid());

CREATE POLICY "service_insert_ai_usage_events"
  ON ai_usage_events FOR INSERT
  WITH CHECK (true); -- service role only, enforced at app layer

-- ============================================================
-- 2. Alter subscriptions: add reset_history column
-- ============================================================
ALTER TABLE subscriptions
  ADD COLUMN IF NOT EXISTS reset_history JSONB NOT NULL DEFAULT '[]'::jsonb;

COMMENT ON COLUMN subscriptions.reset_history IS
  'Array of {reset_by: string, reset_at: string, quota_at_reset: number}';

-- ============================================================
-- 3. Update docs/schema.sql reference comment
-- ============================================================
-- (Manual step: add these table/column definitions to docs/schema.sql)
```

- [ ] **0.2** Add `AiUsageEvent` model to `apps/api/prisma/schema.prisma`

Append before the final closing of the file (after `SystemSettings` model):

```prisma
// ============================================================================
// AI Usage Events
// ============================================================================

model AiUsageEvent {
  id           String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  user_id      String   @db.Uuid
  family_id    String?  @db.Uuid
  model        String
  tokens_used  Int      @default(0)
  request_type String
  created_at   DateTime @default(now()) @db.Timestamptz

  @@index([user_id])
  @@index([family_id])
  @@index([created_at])
  @@index([request_type])
  @@map("ai_usage_events")
}
```

- [ ] **0.3** Add mapping to `lib/db/prisma-adapter.ts`

In the `TABLE_TO_MODEL` record, after the `subscriptions` entry add:

```typescript
  ai_usage_events: "aiUsageEvent",
```

- [ ] **0.4** Regenerate Prisma client

```bash
cd /home/dev/giapha-os/apps/api && npx prisma generate
```

- [ ] **0.5** Commit

```bash
git add docs/migrations/v2.2.0-ai-usage-events.sql \
        apps/api/prisma/schema.prisma \
        lib/db/prisma-adapter.ts
git commit -m "feat(db): add ai_usage_events table, reset_history column, Prisma model"
```

---

## Task 1 — Analytics Query Helpers + TDD

### Files
- `lib/analytics/grouping.ts` (new)
- `__tests__/admin/analytics.test.ts` (new)

### Steps

- [ ] **1.1** Write the test file FIRST

`__tests__/admin/analytics.test.ts`:
```typescript
import {
  groupByDay,
  groupByMonth,
  type TimestampRow,
} from "@/lib/analytics/grouping";

const timestamps: TimestampRow[] = [
  { created_at: "2026-03-28T08:00:00Z" },
  { created_at: "2026-03-28T20:00:00Z" },
  { created_at: "2026-03-29T10:00:00Z" },
  { created_at: "2026-03-30T00:00:00Z" },
  { created_at: "2026-03-30T23:59:59Z" },
];

describe("groupByDay", () => {
  it("groups timestamps into day buckets with correct counts", () => {
    const result = groupByDay(timestamps);
    expect(result).toEqual([
      { date: "2026-03-28", count: 2 },
      { date: "2026-03-29", count: 1 },
      { date: "2026-03-30", count: 2 },
    ]);
  });

  it("returns empty array for empty input", () => {
    expect(groupByDay([])).toEqual([]);
  });

  it("sorts chronologically", () => {
    const unsorted: TimestampRow[] = [
      { created_at: "2026-03-30T00:00:00Z" },
      { created_at: "2026-03-28T00:00:00Z" },
    ];
    const result = groupByDay(unsorted);
    expect(result[0].date).toBe("2026-03-28");
    expect(result[1].date).toBe("2026-03-30");
  });

  it("handles single entry", () => {
    const result = groupByDay([{ created_at: "2026-01-15T12:00:00Z" }]);
    expect(result).toEqual([{ date: "2026-01-15", count: 1 }]);
  });
});

describe("groupByMonth", () => {
  it("groups timestamps into month buckets with correct counts", () => {
    const data: TimestampRow[] = [
      { created_at: "2026-01-10T00:00:00Z" },
      { created_at: "2026-01-25T00:00:00Z" },
      { created_at: "2026-02-05T00:00:00Z" },
      { created_at: "2026-03-01T00:00:00Z" },
      { created_at: "2026-03-15T00:00:00Z" },
      { created_at: "2026-03-30T00:00:00Z" },
    ];
    const result = groupByMonth(data);
    expect(result).toEqual([
      { month: "2026-01", count: 2 },
      { month: "2026-02", count: 1 },
      { month: "2026-03", count: 3 },
    ]);
  });

  it("returns empty array for empty input", () => {
    expect(groupByMonth([])).toEqual([]);
  });

  it("sorts chronologically across year boundary", () => {
    const data: TimestampRow[] = [
      { created_at: "2026-03-01T00:00:00Z" },
      { created_at: "2025-12-01T00:00:00Z" },
      { created_at: "2026-01-01T00:00:00Z" },
    ];
    const result = groupByMonth(data);
    expect(result[0].month).toBe("2025-12");
    expect(result[1].month).toBe("2026-01");
    expect(result[2].month).toBe("2026-03");
  });
});
```

- [ ] **1.2** Run tests — expect failure (Red)

```bash
cd /home/dev/giapha-os && pnpm test -- --testPathPattern="__tests__/admin/analytics"
```

- [ ] **1.3** Implement `lib/analytics/grouping.ts`

```typescript
// lib/analytics/grouping.ts

export interface TimestampRow {
  created_at: string;
}

export interface DayBucket {
  date: string;  // "YYYY-MM-DD"
  count: number;
}

export interface MonthBucket {
  month: string; // "YYYY-MM"
  count: number;
}

/**
 * Groups an array of timestamp rows by calendar day (UTC).
 * Returns buckets sorted chronologically.
 */
export function groupByDay(rows: TimestampRow[]): DayBucket[] {
  const map = new Map<string, number>();
  for (const row of rows) {
    const date = row.created_at.slice(0, 10); // "YYYY-MM-DD"
    map.set(date, (map.get(date) ?? 0) + 1);
  }
  return Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, count]) => ({ date, count }));
}

/**
 * Groups an array of timestamp rows by calendar month (UTC).
 * Returns buckets sorted chronologically.
 */
export function groupByMonth(rows: TimestampRow[]): MonthBucket[] {
  const map = new Map<string, number>();
  for (const row of rows) {
    const month = row.created_at.slice(0, 7); // "YYYY-MM"
    map.set(month, (map.get(month) ?? 0) + 1);
  }
  return Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, count]) => ({ month, count }));
}
```

- [ ] **1.4** Run tests — expect pass (Green)

```bash
cd /home/dev/giapha-os && pnpm test -- --testPathPattern="__tests__/admin/analytics"
```

- [ ] **1.5** Commit

```bash
git add lib/analytics/grouping.ts __tests__/admin/analytics.test.ts
git commit -m "test(admin): TDD groupByDay and groupByMonth analytics helpers"
```

---

## Task 2 — Analytics API Route

### Files
- `app/api/admin/analytics/route.ts` (new)
- `apps/web/app/api/admin/analytics/route.ts` (mirror)

### Steps

- [ ] **2.1** Create `app/api/admin/analytics/route.ts`

```typescript
// app/api/admin/analytics/route.ts
import { NextResponse } from "next/server";
import { getIsAdmin } from "@/utils/supabase/queries";
import { getDb } from "@/lib/db";
import { groupByDay, groupByMonth } from "@/lib/analytics/grouping";

export async function GET() {
  const isAdmin = await getIsAdmin();
  if (!isAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const db = getDb();

  // 1. AI requests by day (last 30 days)
  const since30d = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
  const { data: aiRows } = await db
    .from("ai_usage_events")
    .select("created_at")
    .gte("created_at", since30d)
    .execute();

  const aiByDay = groupByDay(aiRows ?? []);

  // 2. User growth by month (last 12 months)
  const since12m = new Date(Date.now() - 365 * 24 * 60 * 60 * 1000).toISOString();
  const { data: userRows } = await db
    .from("profiles")
    .select("created_at")
    .gte("created_at", since12m)
    .execute();

  const usersByMonth = groupByMonth(userRows ?? []);

  // 3. Reminder status breakdown (last 30 days)
  const { data: reminderRows } = await db
    .from("reminder_logs")
    .select("status")
    .gte("created_at", since30d)
    .execute();

  const reminderStatusMap: Record<string, number> = {};
  for (const row of reminderRows ?? []) {
    const s = (row as { status: string }).status;
    reminderStatusMap[s] = (reminderStatusMap[s] ?? 0) + 1;
  }
  const reminderStatus = Object.entries(reminderStatusMap).map(([name, value]) => ({
    name,
    value,
  }));

  // 4. Families created by month (last 12 months)
  const { data: familyRows } = await db
    .from("families")
    .select("created_at")
    .gte("created_at", since12m)
    .execute();

  const familiesByMonth = groupByMonth(familyRows ?? []);

  return NextResponse.json({
    aiByDay,
    usersByMonth,
    reminderStatus,
    familiesByMonth,
  });
}
```

- [ ] **2.2** Mirror to `apps/web/app/api/admin/analytics/route.ts`

Copy identical content to `apps/web/app/api/admin/analytics/route.ts`.

- [ ] **2.3** Commit

```bash
git add app/api/admin/analytics/route.ts apps/web/app/api/admin/analytics/route.ts
git commit -m "feat(admin): add analytics API route with grouping helpers"
```

---

## Task 3 — Analytics Page (Recharts Client Component)

### Files
- `app/admin/analytics/AnalyticsClient.tsx` (new)
- `app/admin/analytics/page.tsx` (new)
- `apps/web/app/admin/analytics/AnalyticsClient.tsx` (mirror)
- `apps/web/app/admin/analytics/page.tsx` (mirror)

### Steps

- [ ] **3.1** Create `app/admin/analytics/AnalyticsClient.tsx`

```tsx
// app/admin/analytics/AnalyticsClient.tsx
"use client";

import {
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";

interface DayBucket   { date: string; count: number }
interface MonthBucket { month: string; count: number }
interface StatusBucket { name: string; value: number }

interface AnalyticsData {
  aiByDay: DayBucket[];
  usersByMonth: MonthBucket[];
  reminderStatus: StatusBucket[];
  familiesByMonth: MonthBucket[];
}

const PIE_COLORS: Record<string, string> = {
  sent:    "#16a34a",
  failed:  "#ef4444",
  pending: "#d97706",
};
const PIE_FALLBACK = "#94a3b8";

export default function AnalyticsClient({ data }: { data: AnalyticsData }) {
  const { aiByDay, usersByMonth, reminderStatus, familiesByMonth } = data;

  return (
    <div className="grid gap-8 md:grid-cols-2">
      {/* 1. AI Requests by Day */}
      <div className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm">
        <h2 className="text-sm font-semibold text-stone-700 mb-4">
          AI Requests — Last 30 Days
        </h2>
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={aiByDay} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" />
            <XAxis
              dataKey="date"
              tick={{ fontSize: 11, fill: "#78716c" }}
              tickFormatter={(v: string) => v.slice(5)} // MM-DD
            />
            <YAxis tick={{ fontSize: 11, fill: "#78716c" }} allowDecimals={false} />
            <Tooltip
              contentStyle={{ fontSize: 12, borderRadius: 8 }}
              labelFormatter={(l: string) => `Date: ${l}`}
            />
            <Bar dataKey="count" fill="#d97706" radius={[3, 3, 0, 0]} name="Requests" />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* 2. User Growth by Month */}
      <div className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm">
        <h2 className="text-sm font-semibold text-stone-700 mb-4">
          New Users — Last 12 Months
        </h2>
        <ResponsiveContainer width="100%" height={220}>
          <LineChart data={usersByMonth} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" />
            <XAxis
              dataKey="month"
              tick={{ fontSize: 11, fill: "#78716c" }}
              tickFormatter={(v: string) => v.slice(2)} // YY-MM
            />
            <YAxis tick={{ fontSize: 11, fill: "#78716c" }} allowDecimals={false} />
            <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
            <Line
              type="monotone"
              dataKey="count"
              stroke="#0284c7"
              strokeWidth={2}
              dot={{ r: 3 }}
              name="New Users"
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* 3. Reminder Status Pie */}
      <div className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm">
        <h2 className="text-sm font-semibold text-stone-700 mb-4">
          Reminder Status — Last 30 Days
        </h2>
        <ResponsiveContainer width="100%" height={220}>
          <PieChart>
            <Pie
              data={reminderStatus}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              outerRadius={80}
              label={({ name, percent }: { name: string; percent: number }) =>
                `${name} ${(percent * 100).toFixed(0)}%`
              }
              labelLine={false}
            >
              {reminderStatus.map((entry) => (
                <Cell
                  key={entry.name}
                  fill={PIE_COLORS[entry.name] ?? PIE_FALLBACK}
                />
              ))}
            </Pie>
            <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
            <Legend
              formatter={(value: string) => (
                <span style={{ fontSize: 12, color: "#57534e" }}>{value}</span>
              )}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>

      {/* 4. Families Created by Month */}
      <div className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm">
        <h2 className="text-sm font-semibold text-stone-700 mb-4">
          Families Created — Last 12 Months
        </h2>
        <ResponsiveContainer width="100%" height={220}>
          <AreaChart data={familiesByMonth} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
            <defs>
              <linearGradient id="familiesGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%"  stopColor="#7c3aed" stopOpacity={0.25} />
                <stop offset="95%" stopColor="#7c3aed" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" />
            <XAxis
              dataKey="month"
              tick={{ fontSize: 11, fill: "#78716c" }}
              tickFormatter={(v: string) => v.slice(2)}
            />
            <YAxis tick={{ fontSize: 11, fill: "#78716c" }} allowDecimals={false} />
            <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
            <Area
              type="monotone"
              dataKey="count"
              stroke="#7c3aed"
              strokeWidth={2}
              fill="url(#familiesGrad)"
              name="Families"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
```

- [ ] **3.2** Create `app/admin/analytics/page.tsx`

```tsx
// app/admin/analytics/page.tsx
import { getIsAdmin } from "@/utils/supabase/queries";
import { redirect } from "next/navigation";
import { BarChart3 } from "lucide-react";
import AnalyticsClient from "./AnalyticsClient";
import { getDb } from "@/lib/db";
import { groupByDay, groupByMonth } from "@/lib/analytics/grouping";

export const dynamic = "force-dynamic";

export default async function AdminAnalyticsPage() {
  const isAdmin = await getIsAdmin();
  if (!isAdmin) redirect("/dashboard");

  const db = getDb();
  const since30d = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
  const since12m = new Date(Date.now() - 365 * 24 * 60 * 60 * 1000).toISOString();

  const [{ data: aiRows }, { data: userRows }, { data: reminderRows }, { data: familyRows }] =
    await Promise.all([
      db.from("ai_usage_events").select("created_at").gte("created_at", since30d).execute(),
      db.from("profiles").select("created_at").gte("created_at", since12m).execute(),
      db.from("reminder_logs").select("status").gte("created_at", since30d).execute(),
      db.from("families").select("created_at").gte("created_at", since12m).execute(),
    ]);

  const aiByDay = groupByDay(aiRows ?? []);
  const usersByMonth = groupByMonth(userRows ?? []);

  const reminderStatusMap: Record<string, number> = {};
  for (const row of reminderRows ?? []) {
    const s = (row as { status: string }).status;
    reminderStatusMap[s] = (reminderStatusMap[s] ?? 0) + 1;
  }
  const reminderStatus = Object.entries(reminderStatusMap).map(([name, value]) => ({
    name,
    value,
  }));

  const familiesByMonth = groupByMonth(familyRows ?? []);

  return (
    <div className="max-w-5xl mx-auto space-y-6 px-4 sm:px-6 py-8">
      <div className="flex items-center gap-3">
        <BarChart3 className="size-6 text-purple-600" />
        <div>
          <h1 className="text-2xl font-serif font-bold text-stone-900">Usage Analytics</h1>
          <p className="text-sm text-stone-500 mt-0.5">
            Phân tích lượt sử dụng AI, bot và các tính năng
          </p>
        </div>
      </div>

      <AnalyticsClient
        data={{ aiByDay, usersByMonth, reminderStatus, familiesByMonth }}
      />
    </div>
  );
}
```

- [ ] **3.3** Mirror both files to `apps/web/app/admin/analytics/`

```bash
mkdir -p /home/dev/giapha-os/apps/web/app/admin/analytics
```

Copy identical content to:
- `apps/web/app/admin/analytics/AnalyticsClient.tsx`
- `apps/web/app/admin/analytics/page.tsx`

- [ ] **3.4** Commit

```bash
git add app/admin/analytics/ apps/web/app/admin/analytics/
git commit -m "feat(admin): analytics page with Recharts bar/line/pie/area charts"
```

---

## Task 4 — Admin Dashboard Stat Cards (Rewrite `/admin/page.tsx`)

### Files
- `app/admin/page.tsx` (rewrite)
- `apps/web/app/admin/page.tsx` (mirror)

### Steps

- [ ] **4.1** Rewrite `app/admin/page.tsx`

```tsx
// app/admin/page.tsx
import { getIsAdmin } from "@/utils/supabase/queries";
import { redirect } from "next/navigation";
import { getDb } from "@/lib/db";
import Link from "next/link";
import {
  Users,
  TreePine,
  Cpu,
  Bell,
  BarChart3,
  Settings,
  CreditCard,
  ChevronRight,
  Bot,
} from "lucide-react";

export const dynamic = "force-dynamic";

function StatCard({
  label,
  value,
  sub,
  delta,
  accent,
  children,
}: {
  label: string;
  value: string | number;
  sub?: string;
  delta?: string;
  accent?: "amber" | "blue" | "red" | "green";
  children?: React.ReactNode;
}) {
  const accentClass = {
    amber: "text-amber-600",
    blue:  "text-blue-600",
    red:   "text-red-600",
    green: "text-green-600",
  }[accent ?? "amber"];

  return (
    <div className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm flex flex-col gap-2">
      <p className="text-xs font-medium text-stone-500 uppercase tracking-wide">{label}</p>
      <p className={`text-3xl font-bold ${accentClass}`}>{value}</p>
      {sub && <p className="text-sm text-stone-500">{sub}</p>}
      {delta && (
        <p className="text-xs text-green-600 font-medium">+{delta} this month</p>
      )}
      {children}
    </div>
  );
}

function MiniBarChart({ bars }: { bars: { date: string; count: number }[] }) {
  const max = Math.max(...bars.map((b) => b.count), 1);
  return (
    <div className="flex items-end gap-1 h-10 mt-1">
      {bars.map((b) => (
        <div key={b.date} className="flex flex-col items-center gap-0.5 flex-1 group relative">
          <div
            className="w-full rounded-sm bg-amber-400 group-hover:bg-amber-500 transition-colors"
            style={{ height: `${Math.round((b.count / max) * 40)}px`, minHeight: 2 }}
          />
          <span className="text-[9px] text-stone-400 hidden group-hover:block absolute -bottom-5 whitespace-nowrap">
            {b.date.slice(5)} ({b.count})
          </span>
        </div>
      ))}
    </div>
  );
}

const NAV_LINKS = [
  { href: "/admin/users",         icon: Users,      label: "Users",         color: "text-indigo-600",  bg: "bg-indigo-50" },
  { href: "/admin/families",      icon: TreePine,   label: "Families",      color: "text-green-600",   bg: "bg-green-50" },
  { href: "/admin/bots",          icon: Bot,        label: "Bots",          color: "text-orange-600",  bg: "bg-orange-50" },
  { href: "/admin/analytics",     icon: BarChart3,  label: "Analytics",     color: "text-purple-600",  bg: "bg-purple-50" },
  { href: "/admin/subscriptions", icon: CreditCard, label: "Subscriptions", color: "text-blue-600",    bg: "bg-blue-50" },
  { href: "/admin/ai-settings",   icon: Cpu,        label: "AI Settings",   color: "text-amber-600",   bg: "bg-amber-50" },
  { href: "/admin/reminder-logs", icon: Bell,       label: "Reminders",     color: "text-rose-600",    bg: "bg-rose-50" },
  { href: "/admin/system-settings", icon: Settings, label: "System",        color: "text-stone-600",   bg: "bg-stone-100" },
];

export default async function AdminDashboardPage() {
  const isAdmin = await getIsAdmin();
  if (!isAdmin) redirect("/dashboard");

  const db = getDb();
  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
  const since30d = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
  const since7d  = new Date(Date.now() -  7 * 24 * 60 * 60 * 1000).toISOString();

  const [
    { data: profiles },
    { data: newProfiles },
    { data: families },
    { data: subscriptions },
    { data: reminders30d },
    { data: reminderFailed7d },
    { data: aiLast7d },
  ] = await Promise.all([
    db.from("profiles").select("id, is_active").execute(),
    db.from("profiles").select("id").gte("created_at", startOfMonth).execute(),
    db.from("families").select("id, status").execute(),
    db.from("subscriptions").select("ai_requests_used, ai_requests_limit").execute(),
    db.from("reminder_logs").select("status").gte("created_at", since30d).execute(),
    db.from("reminder_logs").select("id").eq("status", "failed").gte("created_at", since7d).execute(),
    db.from("ai_usage_events").select("created_at").gte("created_at", since7d).execute(),
  ]);

  // Stat: Users
  const activeUsers = (profiles ?? []).filter((p: { is_active: boolean }) => p.is_active).length;
  const newThisMonth = (newProfiles ?? []).length;

  // Stat: Families
  const activeFamilies = (families ?? []).filter(
    (f: { status: string }) => f.status !== "deleted",
  );

  // Count persons per family (rough total via persons table)
  const { data: personCount } = await db
    .from("persons")
    .select("id")
    .execute();
  const totalPersons = (personCount ?? []).length;

  // Stat: AI Quota — aggregate across all subscriptions
  const totalUsed  = (subscriptions ?? []).reduce(
    (s: number, r: { ai_requests_used: number }) => s + (r.ai_requests_used ?? 0), 0,
  );
  const totalLimit = (subscriptions ?? []).reduce(
    (s: number, r: { ai_requests_limit: number }) => s + (r.ai_requests_limit ?? 0), 0,
  );
  const quotaPct = totalLimit > 0 ? Math.round((totalUsed / totalLimit) * 100) : 0;
  const quotaBarColor =
    quotaPct >= 90 ? "bg-red-500" : quotaPct >= 70 ? "bg-amber-500" : "bg-green-500";

  // Stat: Reminders
  const totalReminders = (reminders30d ?? []).length;
  const sentReminders   = (reminders30d ?? []).filter(
    (r: { status: string }) => r.status === "sent",
  ).length;
  const successRate = totalReminders > 0 ? Math.round((sentReminders / totalReminders) * 100) : 100;
  const failedThisWeek = (reminderFailed7d ?? []).length;

  // Mini bar chart: last 7 days ai_usage_events
  const dayMap = new Map<string, number>();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
    dayMap.set(d.toISOString().slice(0, 10), 0);
  }
  for (const row of aiLast7d ?? []) {
    const key = (row as { created_at: string }).created_at.slice(0, 10);
    if (dayMap.has(key)) dayMap.set(key, (dayMap.get(key) ?? 0) + 1);
  }
  const miniBarData = Array.from(dayMap.entries()).map(([date, count]) => ({ date, count }));

  return (
    <div className="max-w-5xl mx-auto space-y-8 px-4 sm:px-6 py-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-serif font-bold text-stone-900">Super Admin</h1>
        <p className="text-sm text-stone-500 mt-1">Quản lý hệ thống Gia Phả OS</p>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard
          label="Active Users"
          value={activeUsers}
          delta={newThisMonth > 0 ? String(newThisMonth) : undefined}
          accent="blue"
        />

        <StatCard
          label="Families"
          value={activeFamilies.length}
          sub={`${totalPersons.toLocaleString()} persons total`}
          accent="green"
        />

        <StatCard
          label="AI Quota"
          value={`${quotaPct}%`}
          sub={`${totalUsed.toLocaleString()} / ${totalLimit.toLocaleString()} requests`}
          accent={quotaPct >= 90 ? "red" : "amber"}
        >
          <div className="h-2 rounded-full bg-stone-100 overflow-hidden mt-1">
            <div
              className={`h-full rounded-full ${quotaBarColor} transition-all`}
              style={{ width: `${Math.min(quotaPct, 100)}%` }}
            />
          </div>
        </StatCard>

        <StatCard
          label="Reminders (30d)"
          value={`${successRate}%`}
          sub={`${failedThisWeek} failures this week`}
          accent={failedThisWeek > 5 ? "red" : "green"}
        />
      </div>

      {/* AI Usage Mini Bar Chart */}
      <div className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm">
        <p className="text-xs font-semibold text-stone-500 uppercase tracking-wide mb-3">
          AI Requests — Last 7 Days
        </p>
        <MiniBarChart bars={miniBarData} />
      </div>

      {/* Navigation Grid */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {NAV_LINKS.map(({ href, icon: Icon, label, color, bg }) => (
          <Link
            key={href}
            href={href}
            className="flex items-center gap-3 rounded-xl border border-stone-200 bg-white p-4 shadow-sm hover:border-amber-300 hover:shadow-md transition-all group"
          >
            <div className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${bg}`}>
              <Icon className={`size-4 ${color}`} />
            </div>
            <span className="text-sm font-medium text-stone-800 group-hover:text-amber-700 transition-colors flex-1">
              {label}
            </span>
            <ChevronRight className="size-3.5 text-stone-400 group-hover:text-amber-500 shrink-0" />
          </Link>
        ))}
      </div>
    </div>
  );
}
```

- [ ] **4.2** Mirror to `apps/web/app/admin/page.tsx`

Copy identical content to `apps/web/app/admin/page.tsx`.

- [ ] **4.3** Commit

```bash
git add app/admin/page.tsx apps/web/app/admin/page.tsx
git commit -m "feat(admin): rewrite dashboard with stat cards and CSS mini bar chart"
```

---

## Task 5 — User Management Page

### Files
- `app/admin/users/page.tsx` (new)
- `app/admin/users/actions.ts` (new)
- `app/admin/users/CreateUserForm.tsx` (new)
- Mirror all three to `apps/web/app/admin/users/`

### Steps

- [ ] **5.1** Create `app/admin/users/actions.ts`

```typescript
// app/admin/users/actions.ts
"use server";

import { revalidatePath } from "next/cache";
import { getIsAdmin } from "@/utils/supabase/queries";
import { getDb } from "@/lib/db";

async function guardAdmin() {
  const isAdmin = await getIsAdmin();
  if (!isAdmin) throw new Error("Forbidden");
}

export async function approveUser(id: string) {
  await guardAdmin();
  const db = getDb();
  await db
    .from("profiles")
    .update({ account_status: "active", is_active: true })
    .eq("id", id)
    .execute();
  revalidatePath("/admin/users");
}

export async function setUserRole(id: string, role: "admin" | "editor" | "member") {
  await guardAdmin();
  const db = getDb();
  await db
    .from("profiles")
    .update({ role })
    .eq("id", id)
    .execute();
  revalidatePath("/admin/users");
}

export async function blockUser(id: string) {
  await guardAdmin();
  const db = getDb();
  await db
    .from("profiles")
    .update({ is_active: false })
    .eq("id", id)
    .execute();
  revalidatePath("/admin/users");
}

export async function unblockUser(id: string) {
  await guardAdmin();
  const db = getDb();
  await db
    .from("profiles")
    .update({ is_active: true, account_status: "active" })
    .eq("id", id)
    .execute();
  revalidatePath("/admin/users");
}
```

- [ ] **5.2** Create `app/admin/users/CreateUserForm.tsx`

```tsx
// app/admin/users/CreateUserForm.tsx
"use client";

import { useState } from "react";
import { X } from "lucide-react";

interface Props {
  open: boolean;
  onClose: () => void;
}

export default function CreateUserForm({ open, onClose }: Props) {
  const [email, setEmail]       = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole]         = useState<"admin" | "editor" | "member">("member");
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState<string | null>(null);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, full_name: fullName, role }),
      });
      if (!res.ok) {
        const json = await res.json() as { error?: string };
        throw new Error(json.error ?? "Lỗi tạo user");
      }
      onClose();
      window.location.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
      <div className="relative w-full max-w-md rounded-2xl border border-stone-200 bg-white p-6 shadow-xl">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 text-stone-400 hover:text-stone-600"
          aria-label="Close"
        >
          <X className="size-4" />
        </button>

        <h2 className="text-lg font-semibold text-stone-800 mb-5">Tạo tài khoản mới</h2>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-stone-700 mb-1">
              Email <span className="text-red-500">*</span>
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-amber-400 focus:ring-2 focus:ring-amber-100 outline-none"
              placeholder="user@example.com"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-stone-700 mb-1">
              Họ và tên
            </label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-amber-400 focus:ring-2 focus:ring-amber-100 outline-none"
              placeholder="Nguyễn Văn A"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-stone-700 mb-1">Vai trò</label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as "admin" | "editor" | "member")}
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-amber-400 focus:ring-2 focus:ring-amber-100 outline-none bg-white"
            >
              <option value="member">Member</option>
              <option value="editor">Editor</option>
              <option value="admin">Admin</option>
            </select>
          </div>

          {error && (
            <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-lg border border-stone-200 px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 rounded-lg bg-amber-500 px-4 py-2 text-sm font-medium text-white hover:bg-amber-600 disabled:opacity-50"
            >
              {loading ? "Đang tạo..." : "Tạo tài khoản"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
```

- [ ] **5.3** Create `app/admin/users/page.tsx`

```tsx
// app/admin/users/page.tsx
import { getIsAdmin } from "@/utils/supabase/queries";
import { redirect } from "next/navigation";
import { getDb } from "@/lib/db";
import { Users } from "lucide-react";
import UsersTableClient from "./UsersTableClient";

export const dynamic = "force-dynamic";

type FilterTab = "all" | "pending" | "blocked";

interface PageProps {
  searchParams: Promise<{ tab?: string }>;
}

export default async function AdminUsersPage({ searchParams }: PageProps) {
  const isAdmin = await getIsAdmin();
  if (!isAdmin) redirect("/dashboard");

  const params = await searchParams;
  const tab = (params.tab ?? "all") as FilterTab;

  const db = getDb();

  // Fetch profiles
  const { data: profiles } = await db
    .from("profiles")
    .select("id, full_name, role, account_status, is_active, created_at")
    .execute();

  // Fetch auth_users for emails
  const { data: authUsers } = await db
    .from("auth_users")
    .select("id, email, created_at")
    .execute();

  // Merge by id
  const authMap = new Map(
    (authUsers ?? []).map((u: { id: string; email: string; created_at: string }) => [u.id, u]),
  );

  const merged = (profiles ?? []).map(
    (p: {
      id: string;
      full_name: string | null;
      role: string;
      account_status: string;
      is_active: boolean;
      created_at: string;
    }) => ({
      ...p,
      email: authMap.get(p.id)?.email ?? "",
    }),
  );

  // Apply tab filter
  const filtered = merged.filter((u) => {
    if (tab === "pending") return u.account_status === "pending";
    if (tab === "blocked") return !u.is_active;
    return true;
  });

  const counts = {
    all:     merged.length,
    pending: merged.filter((u) => u.account_status === "pending").length,
    blocked: merged.filter((u) => !u.is_active).length,
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6 px-4 sm:px-6 py-8">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Users className="size-6 text-indigo-600" />
          <div>
            <h1 className="text-2xl font-serif font-bold text-stone-900">User Management</h1>
            <p className="text-sm text-stone-500 mt-0.5">Quản lý tài khoản người dùng</p>
          </div>
        </div>
      </div>

      <UsersTableClient users={filtered} tab={tab} counts={counts} />
    </div>
  );
}
```

- [ ] **5.4** Create `app/admin/users/UsersTableClient.tsx`

```tsx
// app/admin/users/UsersTableClient.tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { UserPlus, MoreVertical } from "lucide-react";
import CreateUserForm from "./CreateUserForm";
import { approveUser, setUserRole, blockUser, unblockUser } from "./actions";

interface User {
  id: string;
  full_name: string | null;
  email: string;
  role: string;
  account_status: string;
  is_active: boolean;
  created_at: string;
}

const ROLE_COLORS: Record<string, string> = {
  admin:  "bg-red-100 text-red-700",
  editor: "bg-blue-100 text-blue-700",
  member: "bg-stone-100 text-stone-700",
};

const STATUS_COLORS: Record<string, string> = {
  active:  "bg-green-100 text-green-700",
  pending: "bg-amber-100 text-amber-700",
  blocked: "bg-red-100 text-red-700",
};

type FilterTab = "all" | "pending" | "blocked";

interface Props {
  users: User[];
  tab: FilterTab;
  counts: Record<FilterTab, number>;
}

const TABS: { key: FilterTab; label: string }[] = [
  { key: "all",     label: "All" },
  { key: "pending", label: "Pending" },
  { key: "blocked", label: "Blocked" },
];

export default function UsersTableClient({ users, tab, counts }: Props) {
  const router = useRouter();
  const [createOpen, setCreateOpen] = useState(false);
  const [openMenu, setOpenMenu]     = useState<string | null>(null);
  const [loading, setLoading]       = useState<string | null>(null);

  function switchTab(t: FilterTab) {
    router.push(`/admin/users?tab=${t}`);
  }

  async function runAction(action: () => Promise<void>, userId: string) {
    setLoading(userId);
    try { await action(); } finally { setLoading(null); setOpenMenu(null); }
  }

  return (
    <>
      <CreateUserForm open={createOpen} onClose={() => setCreateOpen(false)} />

      <div className="flex items-center justify-between">
        {/* Tabs */}
        <div className="flex gap-1 rounded-lg border border-stone-200 bg-stone-50 p-1">
          {TABS.map(({ key, label }) => (
            <button
              key={key}
              onClick={() => switchTab(key)}
              className={`rounded-md px-3 py-1.5 text-sm font-medium transition-all ${
                tab === key
                  ? "bg-white shadow-sm text-stone-900"
                  : "text-stone-500 hover:text-stone-800"
              }`}
            >
              {label}
              <span className="ml-1.5 text-xs text-stone-400">({counts[key]})</span>
            </button>
          ))}
        </div>

        <button
          onClick={() => setCreateOpen(true)}
          className="flex items-center gap-2 rounded-lg bg-amber-500 px-3 py-2 text-sm font-medium text-white hover:bg-amber-600 transition-colors"
        >
          <UserPlus className="size-4" />
          Create User
        </button>
      </div>

      {/* Table */}
      <div className="rounded-xl border border-stone-200 bg-white shadow-sm overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-stone-50 border-b border-stone-200">
            <tr>
              <th className="px-4 py-3 text-left font-medium text-stone-600">Name / Email</th>
              <th className="px-4 py-3 text-left font-medium text-stone-600">Role</th>
              <th className="px-4 py-3 text-left font-medium text-stone-600">Status</th>
              <th className="px-4 py-3 text-left font-medium text-stone-600">Joined</th>
              <th className="px-4 py-3 text-right font-medium text-stone-600">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {users.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-stone-400">
                  No users found
                </td>
              </tr>
            )}
            {users.map((u) => {
              const statusLabel = !u.is_active ? "blocked" : u.account_status;
              return (
                <tr key={u.id} className="hover:bg-stone-50 transition-colors">
                  <td className="px-4 py-3">
                    <p className="font-medium text-stone-800">{u.full_name ?? "(no name)"}</p>
                    <p className="text-xs text-stone-500">{u.email}</p>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${ROLE_COLORS[u.role] ?? "bg-stone-100 text-stone-700"}`}>
                      {u.role}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_COLORS[statusLabel] ?? "bg-stone-100 text-stone-700"}`}>
                      {statusLabel}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-stone-500">
                    {new Date(u.created_at).toLocaleDateString("vi-VN")}
                  </td>
                  <td className="px-4 py-3 text-right relative">
                    <button
                      onClick={() => setOpenMenu(openMenu === u.id ? null : u.id)}
                      className="rounded-md p-1.5 hover:bg-stone-100 transition-colors"
                      disabled={loading === u.id}
                    >
                      <MoreVertical className="size-4 text-stone-500" />
                    </button>
                    {openMenu === u.id && (
                      <div className="absolute right-4 top-10 z-10 min-w-[160px] rounded-xl border border-stone-200 bg-white py-1 shadow-lg">
                        {u.account_status === "pending" && (
                          <button
                            onClick={() => runAction(() => approveUser(u.id), u.id)}
                            className="w-full px-4 py-2 text-left text-sm text-green-700 hover:bg-green-50"
                          >
                            Approve
                          </button>
                        )}
                        {(["admin", "editor", "member"] as const).filter((r) => r !== u.role).map((r) => (
                          <button
                            key={r}
                            onClick={() => runAction(() => setUserRole(u.id, r), u.id)}
                            className="w-full px-4 py-2 text-left text-sm text-stone-700 hover:bg-stone-50"
                          >
                            Set role: {r}
                          </button>
                        ))}
                        {u.is_active ? (
                          <button
                            onClick={() => runAction(() => blockUser(u.id), u.id)}
                            className="w-full px-4 py-2 text-left text-sm text-red-600 hover:bg-red-50"
                          >
                            Block
                          </button>
                        ) : (
                          <button
                            onClick={() => runAction(() => unblockUser(u.id), u.id)}
                            className="w-full px-4 py-2 text-left text-sm text-green-700 hover:bg-green-50"
                          >
                            Unblock
                          </button>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
```

- [ ] **5.5** Mirror all four files to `apps/web/app/admin/users/`

```bash
mkdir -p /home/dev/giapha-os/apps/web/app/admin/users
```

Copy identical content to:
- `apps/web/app/admin/users/page.tsx`
- `apps/web/app/admin/users/actions.ts`
- `apps/web/app/admin/users/CreateUserForm.tsx`
- `apps/web/app/admin/users/UsersTableClient.tsx`

- [ ] **5.6** Commit

```bash
git add app/admin/users/ apps/web/app/admin/users/
git commit -m "feat(admin): user management page with approve/block/role actions"
```

---

## Task 6 — Family Management Page

### Files
- `app/admin/families/page.tsx` (new)
- `app/admin/families/actions.ts` (new)
- Mirror both to `apps/web/app/admin/families/`

### Steps

- [ ] **6.1** Create `app/admin/families/actions.ts`

```typescript
// app/admin/families/actions.ts
"use server";

import { revalidatePath } from "next/cache";
import { getIsAdmin } from "@/utils/supabase/queries";
import { getDb } from "@/lib/db";

async function guardAdmin() {
  const isAdmin = await getIsAdmin();
  if (!isAdmin) throw new Error("Forbidden");
}

export async function forceDeleteFamily(id: string) {
  await guardAdmin();
  const db = getDb();
  await db
    .from("families")
    .update({ status: "deleted", deleted_at: new Date().toISOString() })
    .eq("id", id)
    .execute();
  revalidatePath("/admin/families");
}

export async function toggleFamilyTemplate(id: string, isTemplate: boolean) {
  await guardAdmin();
  const db = getDb();
  await db
    .from("families")
    .update({ is_template: isTemplate })
    .eq("id", id)
    .execute();
  revalidatePath("/admin/families");
}

export async function setFamilyStatus(id: string, status: "active" | "suspended") {
  await guardAdmin();
  const db = getDb();
  await db
    .from("families")
    .update({ status })
    .eq("id", id)
    .execute();
  revalidatePath("/admin/families");
}
```

- [ ] **6.2** Create `app/admin/families/page.tsx`

```tsx
// app/admin/families/page.tsx
import { getIsAdmin } from "@/utils/supabase/queries";
import { redirect } from "next/navigation";
import { getDb } from "@/lib/db";
import { TreePine, Trash2 } from "lucide-react";
import { forceDeleteFamily, toggleFamilyTemplate, setFamilyStatus } from "./actions";

export const dynamic = "force-dynamic";

interface PageProps {
  searchParams: Promise<{ status?: string }>;
}

const STATUS_COLORS: Record<string, string> = {
  active:    "bg-green-100 text-green-700",
  suspended: "bg-amber-100 text-amber-700",
  deleted:   "bg-red-100 text-red-700",
};

export default async function AdminFamiliesPage({ searchParams }: PageProps) {
  const isAdmin = await getIsAdmin();
  if (!isAdmin) redirect("/dashboard");

  const params = await searchParams;
  const statusFilter = params.status ?? "active";

  const db = getDb();

  const [{ data: families }, { data: personCounts }] = await Promise.all([
    db.from("families")
      .select("id, name, slug, status, is_template, created_at")
      .eq("status", statusFilter)
      .execute(),
    db.from("persons")
      .select("id, family_id")
      .execute(),
  ]);

  // Count persons per family
  const countMap = new Map<string, number>();
  for (const p of personCounts ?? []) {
    const row = p as { id: string; family_id: string };
    countMap.set(row.family_id, (countMap.get(row.family_id) ?? 0) + 1);
  }

  const rows = (families ?? []).map(
    (f: {
      id: string;
      name: string;
      slug: string;
      status: string;
      is_template: boolean;
      created_at: string;
    }) => ({
      ...f,
      memberCount: countMap.get(f.id) ?? 0,
    }),
  );

  const STATUS_TABS = ["active", "suspended", "deleted"];

  return (
    <div className="max-w-5xl mx-auto space-y-6 px-4 sm:px-6 py-8">
      <div className="flex items-center gap-3">
        <TreePine className="size-6 text-green-600" />
        <div>
          <h1 className="text-2xl font-serif font-bold text-stone-900">Family Management</h1>
          <p className="text-sm text-stone-500 mt-0.5">Quản lý các gia phả trong hệ thống</p>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex gap-1 rounded-lg border border-stone-200 bg-stone-50 p-1 w-fit">
        {STATUS_TABS.map((s) => (
          <a
            key={s}
            href={`/admin/families?status=${s}`}
            className={`rounded-md px-3 py-1.5 text-sm font-medium transition-all capitalize ${
              statusFilter === s
                ? "bg-white shadow-sm text-stone-900"
                : "text-stone-500 hover:text-stone-800"
            }`}
          >
            {s}
          </a>
        ))}
      </div>

      {/* Table */}
      <div className="rounded-xl border border-stone-200 bg-white shadow-sm overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-stone-50 border-b border-stone-200">
            <tr>
              <th className="px-4 py-3 text-left font-medium text-stone-600">Name</th>
              <th className="px-4 py-3 text-left font-medium text-stone-600">Slug</th>
              <th className="px-4 py-3 text-left font-medium text-stone-600">Members</th>
              <th className="px-4 py-3 text-left font-medium text-stone-600">Status</th>
              <th className="px-4 py-3 text-left font-medium text-stone-600">Template</th>
              <th className="px-4 py-3 text-left font-medium text-stone-600">Created</th>
              <th className="px-4 py-3 text-right font-medium text-stone-600">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {rows.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-stone-400">
                  No families found
                </td>
              </tr>
            )}
            {rows.map((f) => (
              <tr key={f.id} className="hover:bg-stone-50 transition-colors">
                <td className="px-4 py-3 font-medium text-stone-800">{f.name}</td>
                <td className="px-4 py-3 text-stone-500 font-mono text-xs">{f.slug}</td>
                <td className="px-4 py-3 text-stone-700">{f.memberCount}</td>
                <td className="px-4 py-3">
                  <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_COLORS[f.status] ?? "bg-stone-100 text-stone-700"}`}>
                    {f.status}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <form action={async () => {
                    "use server";
                    await toggleFamilyTemplate(f.id, !f.is_template);
                  }}>
                    <button
                      type="submit"
                      className={`rounded-full px-2.5 py-0.5 text-xs font-medium transition-colors ${
                        f.is_template
                          ? "bg-purple-100 text-purple-700 hover:bg-purple-200"
                          : "bg-stone-100 text-stone-500 hover:bg-stone-200"
                      }`}
                    >
                      {f.is_template ? "Yes" : "No"}
                    </button>
                  </form>
                </td>
                <td className="px-4 py-3 text-stone-500">
                  {new Date(f.created_at).toLocaleDateString("vi-VN")}
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="flex items-center justify-end gap-2">
                    {f.status === "active" && (
                      <form action={async () => {
                        "use server";
                        await setFamilyStatus(f.id, "suspended");
                      }}>
                        <button
                          type="submit"
                          className="rounded-lg border border-amber-200 px-2.5 py-1 text-xs text-amber-700 hover:bg-amber-50 transition-colors"
                        >
                          Suspend
                        </button>
                      </form>
                    )}
                    {f.status === "suspended" && (
                      <form action={async () => {
                        "use server";
                        await setFamilyStatus(f.id, "active");
                      }}>
                        <button
                          type="submit"
                          className="rounded-lg border border-green-200 px-2.5 py-1 text-xs text-green-700 hover:bg-green-50 transition-colors"
                        >
                          Restore
                        </button>
                      </form>
                    )}
                    {f.status !== "deleted" && (
                      <form action={async () => {
                        "use server";
                        await forceDeleteFamily(f.id);
                      }}>
                        <button
                          type="submit"
                          className="rounded-lg border border-red-200 px-2 py-1 text-xs text-red-600 hover:bg-red-50 transition-colors"
                          title="Force delete (skip grace period)"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </form>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
```

- [ ] **6.3** Mirror both files to `apps/web/app/admin/families/`

```bash
mkdir -p /home/dev/giapha-os/apps/web/app/admin/families
```

Copy identical content to:
- `apps/web/app/admin/families/page.tsx`
- `apps/web/app/admin/families/actions.ts`

- [ ] **6.4** Commit

```bash
git add app/admin/families/ apps/web/app/admin/families/
git commit -m "feat(admin): family management page with status filter, template toggle, force delete"
```

---

## Task 7 — Bot Management Page

### Files
- `app/admin/bots/page.tsx` (new)
- `app/admin/bots/actions.ts` (new)
- Mirror both to `apps/web/app/admin/bots/`

### Steps

- [ ] **7.1** Create `app/admin/bots/actions.ts`

```typescript
// app/admin/bots/actions.ts
"use server";

import { revalidatePath } from "next/cache";
import { getIsAdmin } from "@/utils/supabase/queries";
import { getDb } from "@/lib/db";

async function guardAdmin() {
  const isAdmin = await getIsAdmin();
  if (!isAdmin) throw new Error("Forbidden");
}

export async function retryReminderLog(logId: string) {
  await guardAdmin();
  const db = getDb();
  // Reset status to pending so the cron job picks it up again
  await db
    .from("reminder_logs")
    .update({ status: "pending", error_message: null, retry_count: 0 })
    .eq("id", logId)
    .execute();
  revalidatePath("/admin/bots");
}

export async function toggleBotActive(botId: string, isActive: boolean) {
  await guardAdmin();
  const db = getDb();
  await db
    .from("branch_bots")
    .update({ is_active: isActive })
    .eq("id", botId)
    .execute();
  revalidatePath("/admin/bots");
}
```

- [ ] **7.2** Create `app/admin/bots/page.tsx`

```tsx
// app/admin/bots/page.tsx
import { getIsAdmin } from "@/utils/supabase/queries";
import { redirect } from "next/navigation";
import { getDb } from "@/lib/db";
import { Bot, RefreshCw } from "lucide-react";
import { retryReminderLog, toggleBotActive } from "./actions";

export const dynamic = "force-dynamic";

export default async function AdminBotsPage() {
  const isAdmin = await getIsAdmin();
  if (!isAdmin) redirect("/dashboard");

  const db = getDb();
  const since7d = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

  const [{ data: bots }, { data: failedLogs }] = await Promise.all([
    db.from("branch_bots")
      .select("id, platform, branch_id, is_active, created_at")
      .execute(),
    db.from("reminder_logs")
      .select("id, bot_id, status, error_message, created_at, event_type")
      .eq("status", "failed")
      .gte("created_at", since7d)
      .execute(),
  ]);

  // Count failures per bot
  const failureCount = new Map<string, number>();
  for (const log of failedLogs ?? []) {
    const row = log as { bot_id: string };
    if (row.bot_id) {
      failureCount.set(row.bot_id, (failureCount.get(row.bot_id) ?? 0) + 1);
    }
  }

  return (
    <div className="max-w-5xl mx-auto space-y-8 px-4 sm:px-6 py-8">
      <div className="flex items-center gap-3">
        <Bot className="size-6 text-orange-600" />
        <div>
          <h1 className="text-2xl font-serif font-bold text-stone-900">Bot Management</h1>
          <p className="text-sm text-stone-500 mt-0.5">Quản lý bot và nhắc nhở thất bại</p>
        </div>
      </div>

      {/* Bots List */}
      <div className="space-y-3">
        <h2 className="text-sm font-semibold text-stone-700 uppercase tracking-wide">
          Registered Bots ({(bots ?? []).length})
        </h2>
        <div className="rounded-xl border border-stone-200 bg-white shadow-sm overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-stone-50 border-b border-stone-200">
              <tr>
                <th className="px-4 py-3 text-left font-medium text-stone-600">Platform</th>
                <th className="px-4 py-3 text-left font-medium text-stone-600">Branch</th>
                <th className="px-4 py-3 text-left font-medium text-stone-600">Status</th>
                <th className="px-4 py-3 text-left font-medium text-stone-600">Failures (7d)</th>
                <th className="px-4 py-3 text-left font-medium text-stone-600">Created</th>
                <th className="px-4 py-3 text-right font-medium text-stone-600">Toggle</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {(bots ?? []).length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-stone-400">
                    No bots configured
                  </td>
                </tr>
              )}
              {(bots ?? []).map((b) => {
                const bot = b as {
                  id: string;
                  platform: string;
                  branch_id: string;
                  is_active: boolean;
                  created_at: string;
                };
                const failures = failureCount.get(bot.id) ?? 0;
                return (
                  <tr key={bot.id} className="hover:bg-stone-50 transition-colors">
                    <td className="px-4 py-3 font-medium text-stone-800 capitalize">
                      {bot.platform}
                    </td>
                    <td className="px-4 py-3 text-stone-500 font-mono text-xs">
                      {bot.branch_id.slice(0, 8)}…
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${bot.is_active ? "bg-green-100 text-green-700" : "bg-stone-100 text-stone-500"}`}>
                        {bot.is_active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {failures > 0 ? (
                        <span className="text-red-600 font-semibold">{failures}</span>
                      ) : (
                        <span className="text-stone-400">0</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-stone-500">
                      {new Date(bot.created_at).toLocaleDateString("vi-VN")}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <form action={async () => {
                        "use server";
                        await toggleBotActive(bot.id, !bot.is_active);
                      }}>
                        <button
                          type="submit"
                          className={`rounded-lg px-3 py-1 text-xs font-medium transition-colors ${
                            bot.is_active
                              ? "border border-red-200 text-red-600 hover:bg-red-50"
                              : "border border-green-200 text-green-700 hover:bg-green-50"
                          }`}
                        >
                          {bot.is_active ? "Deactivate" : "Activate"}
                        </button>
                      </form>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Failed Reminders */}
      <div className="space-y-3">
        <h2 className="text-sm font-semibold text-stone-700 uppercase tracking-wide">
          Failed Reminders — Last 7 Days ({(failedLogs ?? []).length})
        </h2>
        <div className="rounded-xl border border-stone-200 bg-white shadow-sm overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-stone-50 border-b border-stone-200">
              <tr>
                <th className="px-4 py-3 text-left font-medium text-stone-600">ID</th>
                <th className="px-4 py-3 text-left font-medium text-stone-600">Event Type</th>
                <th className="px-4 py-3 text-left font-medium text-stone-600">Error</th>
                <th className="px-4 py-3 text-left font-medium text-stone-600">Failed At</th>
                <th className="px-4 py-3 text-right font-medium text-stone-600">Retry</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {(failedLogs ?? []).length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-stone-400">
                    No failures this week
                  </td>
                </tr>
              )}
              {(failedLogs ?? []).map((log) => {
                const l = log as {
                  id: string;
                  event_type: string;
                  error_message: string | null;
                  created_at: string;
                };
                return (
                  <tr key={l.id} className="hover:bg-stone-50 transition-colors">
                    <td className="px-4 py-3 font-mono text-xs text-stone-500">
                      {l.id.slice(0, 8)}…
                    </td>
                    <td className="px-4 py-3 text-stone-700 capitalize">{l.event_type}</td>
                    <td className="px-4 py-3 text-red-600 text-xs max-w-xs truncate">
                      {l.error_message ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-stone-500">
                      {new Date(l.created_at).toLocaleString("vi-VN")}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <form action={async () => {
                        "use server";
                        await retryReminderLog(l.id);
                      }}>
                        <button
                          type="submit"
                          className="flex items-center gap-1.5 ml-auto rounded-lg border border-blue-200 px-2.5 py-1 text-xs text-blue-700 hover:bg-blue-50 transition-colors"
                        >
                          <RefreshCw className="size-3" />
                          Retry
                        </button>
                      </form>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **7.3** Mirror both files to `apps/web/app/admin/bots/`

```bash
mkdir -p /home/dev/giapha-os/apps/web/app/admin/bots
```

Copy identical content to:
- `apps/web/app/admin/bots/page.tsx`
- `apps/web/app/admin/bots/actions.ts`

- [ ] **7.4** Commit

```bash
git add app/admin/bots/ apps/web/app/admin/bots/
git commit -m "feat(admin): bot management page with failure count and retry action"
```

---

## Task 8 — Enhanced Subscriptions Page (reset_history)

### Files
- `app/admin/subscriptions/page.tsx` (modify)
- `apps/web/app/admin/subscriptions/page.tsx` (mirror)

### Steps

- [ ] **8.1** Rewrite `app/admin/subscriptions/page.tsx`

```tsx
// app/admin/subscriptions/page.tsx
import { getIsAdmin } from "@/utils/supabase/queries";
import { CreditCard } from "lucide-react";
import { redirect } from "next/navigation";
import { getDb } from "@/lib/db";
import SubscriptionManager from "@/components/SubscriptionManager";

export const dynamic = "force-dynamic";

interface ResetEntry {
  reset_by: string;
  reset_at: string;
  quota_at_reset: number;
}

interface SubscriptionRow {
  id: string;
  family_id: string | null;
  plan: string;
  ai_requests_used: number;
  ai_requests_limit: number;
  reset_history: ResetEntry[];
}

export default async function AdminSubscriptionsPage() {
  const isAdmin = await getIsAdmin();
  if (!isAdmin) redirect("/dashboard");

  const db = getDb();
  const { data: subscriptions } = await db
    .from("subscriptions")
    .select("id, family_id, plan, ai_requests_used, ai_requests_limit, reset_history")
    .execute();

  // Flatten all reset history entries (with subscription context)
  const allResets: Array<ResetEntry & { subscriptionId: string; plan: string }> = [];
  for (const sub of (subscriptions ?? []) as SubscriptionRow[]) {
    const history = Array.isArray(sub.reset_history) ? sub.reset_history : [];
    for (const entry of history) {
      allResets.push({ ...entry, subscriptionId: sub.id, plan: sub.plan });
    }
  }
  allResets.sort(
    (a, b) => new Date(b.reset_at).getTime() - new Date(a.reset_at).getTime(),
  );

  return (
    <div className="max-w-3xl mx-auto space-y-8 px-4 sm:px-6 py-8">
      <div className="flex items-center gap-3">
        <CreditCard className="size-6 text-blue-600" />
        <div>
          <h1 className="text-2xl font-serif font-bold text-stone-900">Subscription Management</h1>
          <p className="text-sm text-stone-500 mt-0.5">Quản lý gói dịch vụ và quota AI</p>
        </div>
      </div>

      <SubscriptionManager />

      {/* Reset History */}
      <div className="space-y-3">
        <h2 className="text-sm font-semibold text-stone-700 uppercase tracking-wide">
          Quota Reset History
        </h2>
        {allResets.length === 0 ? (
          <p className="text-sm text-stone-400 text-center py-6 border border-dashed border-stone-200 rounded-xl">
            No quota resets recorded yet.
          </p>
        ) : (
          <div className="rounded-xl border border-stone-200 bg-white shadow-sm overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-stone-50 border-b border-stone-200">
                <tr>
                  <th className="px-4 py-3 text-left font-medium text-stone-600">Reset At</th>
                  <th className="px-4 py-3 text-left font-medium text-stone-600">Reset By</th>
                  <th className="px-4 py-3 text-left font-medium text-stone-600">Plan</th>
                  <th className="px-4 py-3 text-right font-medium text-stone-600">
                    Quota At Reset
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {allResets.map((entry, i) => (
                  <tr key={`${entry.subscriptionId}-${i}`} className="hover:bg-stone-50">
                    <td className="px-4 py-3 text-stone-600">
                      {new Date(entry.reset_at).toLocaleString("vi-VN")}
                    </td>
                    <td className="px-4 py-3 text-stone-700 font-mono text-xs">
                      {entry.reset_by}
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-blue-100 text-blue-700 px-2.5 py-0.5 text-xs font-medium">
                        {entry.plan}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right text-stone-700 font-medium">
                      {entry.quota_at_reset.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
```

- [ ] **8.2** Mirror to `apps/web/app/admin/subscriptions/page.tsx`

Copy identical content to `apps/web/app/admin/subscriptions/page.tsx`.

- [ ] **8.3** Commit

```bash
git add app/admin/subscriptions/page.tsx apps/web/app/admin/subscriptions/page.tsx
git commit -m "feat(admin): subscriptions page enhanced with reset_history table"
```

---

## Task 9 — Final Verification

- [ ] **9.1** Run linter (0 warnings allowed)

```bash
cd /home/dev/giapha-os && pnpm lint
```

- [ ] **9.2** Run all tests

```bash
cd /home/dev/giapha-os && pnpm test
```

- [ ] **9.3** Type-check

```bash
cd /home/dev/giapha-os && npx tsc --noEmit
```

- [ ] **9.4** Build check

```bash
cd /home/dev/giapha-os && pnpm build
```

- [ ] **9.5** Apply DB migration to staging

```bash
# Via Supabase CLI or dashboard, run:
# docs/migrations/v2.2.0-ai-usage-events.sql
supabase db push
```

- [ ] **9.6** Update `docs/schema.sql` with new table and column definitions (manual step — add `ai_usage_events` DDL and `reset_history` column comment to the canonical schema file)

- [ ] **9.7** Final commit + PR

```bash
git add docs/schema.sql
git commit -m "docs: update schema.sql with ai_usage_events and reset_history"

git push -u origin feature/issue-admin-dashboard
gh pr create \
  --title "feat(admin): admin dashboard overhaul — stat cards, analytics, user/family/bot management" \
  --body "$(cat <<'EOF'
## Summary

- Rewrites `/admin` landing with live stat cards (users, families, AI quota, reminders) and a CSS mini bar chart for last-7-day AI requests
- Adds `/admin/analytics` with four Recharts charts (bar/line/pie/area)
- Adds `/admin/users` with server-rendered table, filter tabs, role/block actions, CreateUserForm modal
- Adds `/admin/families` with status filter, template toggle, force delete
- Adds `/admin/bots` with failure counts per bot and retry action for failed reminder logs
- Enhances `/admin/subscriptions` with reset_history JSONB table display
- Adds `ai_usage_events` DB table + Prisma model + adapter mapping
- Adds `reset_history JSONB` column to `subscriptions`
- Pure-function analytics helpers (`groupByDay`, `groupByMonth`) with full Jest test coverage
- All `app/` files mirrored identically to `apps/web/app/`

## Test plan

- [ ] `pnpm test -- --testPathPattern="__tests__/admin/analytics"` passes (8 assertions)
- [ ] `pnpm lint` exits 0
- [ ] `npx tsc --noEmit` exits 0
- [ ] `pnpm build` succeeds
- [ ] DB migration applied to staging: `ai_usage_events` table created, `reset_history` column present
- [ ] `/admin` shows stat cards with real data, mini bar chart visible
- [ ] `/admin/analytics` renders all 4 charts without errors
- [ ] `/admin/users` tab switching works, approve/block/role actions update DB
- [ ] `/admin/families` force delete sets status='deleted' immediately
- [ ] `/admin/bots` retry button resets reminder_log status to 'pending'
- [ ] `/admin/subscriptions` shows reset history table (empty state if no resets)

🤖 Generated with [Claude Code](https://claude.com/claude-code)
EOF
)"
```

---

## Mirror Checklist

All files under `app/admin/` must have identical copies under `apps/web/app/admin/`:

| `app/` path | `apps/web/app/` path |
|---|---|
| `admin/page.tsx` | `admin/page.tsx` |
| `admin/analytics/page.tsx` | `admin/analytics/page.tsx` |
| `admin/analytics/AnalyticsClient.tsx` | `admin/analytics/AnalyticsClient.tsx` |
| `admin/users/page.tsx` | `admin/users/page.tsx` |
| `admin/users/actions.ts` | `admin/users/actions.ts` |
| `admin/users/CreateUserForm.tsx` | `admin/users/CreateUserForm.tsx` |
| `admin/users/UsersTableClient.tsx` | `admin/users/UsersTableClient.tsx` |
| `admin/families/page.tsx` | `admin/families/page.tsx` |
| `admin/families/actions.ts` | `admin/families/actions.ts` |
| `admin/bots/page.tsx` | `admin/bots/page.tsx` |
| `admin/bots/actions.ts` | `admin/bots/actions.ts` |
| `admin/subscriptions/page.tsx` | `admin/subscriptions/page.tsx` |
| `api/admin/analytics/route.ts` | `api/admin/analytics/route.ts` |

---

## Key Dependencies

| Package | Command |
|---|---|
| recharts | `pnpm add recharts -w` |
| @types/recharts | `pnpm add @types/recharts -w -D` |

> Note: Recharts ships its own types from v2.10+. If `@types/recharts` is not available on npm, omit it — the package includes built-in TypeScript declarations.

---

## Commit Sequence Summary

1. `feat(db): add ai_usage_events table, reset_history column, Prisma model`
2. `test(admin): TDD groupByDay and groupByMonth analytics helpers`
3. `feat(admin): add analytics API route with grouping helpers`
4. `feat(admin): analytics page with Recharts bar/line/pie/area charts`
5. `feat(admin): rewrite dashboard with stat cards and CSS mini bar chart`
6. `feat(admin): user management page with approve/block/role actions`
7. `feat(admin): family management page with status filter, template toggle, force delete`
8. `feat(admin): bot management page with failure count and retry action`
9. `feat(admin): subscriptions page enhanced with reset_history table`
10. `docs: update schema.sql with ai_usage_events and reset_history`
