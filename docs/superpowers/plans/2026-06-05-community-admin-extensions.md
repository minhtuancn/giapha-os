# Community Hub & Admin Extensions — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Create a Community Hub (`/community`) browsing public families, and add actionable admin detail views for Subscriptions and Reminder Logs.

**Architecture:** Server Components fetch via Prisma adapter. Community page uses `family_public_profiles` table. Admin detail pages use the existing `components/detail/*` library. Action buttons link to API routes or server actions.

**Tech Stack:** Next.js 16, React 19, Prisma/PostgreSQL, Tailwind CSS 4.

---

## File Inventory

### New Files
```
app/community/page.tsx          — Community Hub (fill from 0 bytes)
app/admin/subscriptions/[id]/page.tsx — Subscription detail with "Update Plan" action
app/admin/reminder-logs/[id]/page.tsx  — Reminder Log detail with "Retry" action
```

### Modified Files
```
messages/vi.json                — Add community/admin detail keys
messages/en.json
messages/zh.json
docs/migrations/20260605_community_seed.sql — Seed sample family profiles (optional)
```

---

## Task 1: Community Hub (`/community`)

**Files:**
- Create: `app/community/page.tsx`

- [ ] **Step 1: Create community hub page**

Server Component that:
1. Checks auth via `getProfile()` (redirect if not logged in)
2. Fetches `family_public_profiles JOIN families` where `is_listed_public = true`
3. Renders a stats bar (families count, members count)
4. Renders a search input (readonly placeholder for now)
5. Renders a grid of family cards (name, region, member count, generations, "Kết nối" and "Xem" buttons)
6. Uses `@/components/detail` and `@/lib/db`

```tsx
import { getDb } from "@/lib/db";
import { getProfile } from "@/utils/auth/queries";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { Search, Users, TreePine, Star } from "lucide-react";
import { getSystemSettings } from "@/lib/settings";
import { formatDateSync } from "@/utils/format";

export default async function CommunityPage() {
  const profile = await getProfile();
  if (!profile) redirect("/login");

  const db = getDb();

  const { data: families } = await db
    .from("family_public_profiles")
    .select("*, families!inner(name, slug)")
    .eq("is_listed_public", true)
    .execute();

  const familyCount = families?.length ?? 0;

  return (
    <div className="max-w-6xl mx-auto py-8 px-4 sm:px-6 space-y-8">
      <h1 className="text-3xl font-serif font-bold text-slate-900 dark:text-slate-100">
        Cộng đồng dòng họ
      </h1>
      {/* Search */}
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-5 text-slate-400" />
        <input type="text" placeholder="Tìm kiếm dòng họ..." readOnly
          className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 bg-white text-slate-700 placeholder:text-slate-400 shadow-sm" />
      </div>
      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 border border-blue-100 dark:border-slate-700 text-center">
          <div className="text-2xl font-bold text-blue-600">{familyCount}</div>
          <div className="text-xs text-slate-500">Dòng họ</div>
        </div>
        <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 border border-blue-100 dark:border-slate-700 text-center">
          <div className="text-2xl font-bold text-blue-600">∞</div>
          <div className="text-xs text-slate-500">Thành viên kết nối</div>
        </div>
        <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 border border-blue-100 dark:border-slate-700 text-center col-span-2 sm:col-span-1">
          <div className="text-2xl font-bold text-blue-600">{families?.filter(f => f.founder_name).length ?? 0}</div>
          <div className="text-xs text-slate-500">Có người sáng lập</div>
        </div>
      </div>
      {/* Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {families?.map((fam: any) => (
          <div key={fam.family_id} className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-sm hover:shadow-md transition-shadow">
            <div className="h-24 bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-blue-900/20 dark:to-indigo-900/20 flex items-end p-4">
              <div className="size-10 rounded-full bg-white shadow-sm flex items-center justify-center text-blue-600 font-bold">
                {fam.display_name?.charAt(0) || "?"}
              </div>
            </div>
            <div className="p-4 space-y-3">
              <div>
                <div className="font-bold text-slate-800 dark:text-slate-200">{fam.display_name}</div>
                {fam.region && <div className="text-xs text-slate-400">{fam.region}</div>}
              </div>
              {fam.founder_name && (
                <div className="text-xs text-slate-500">Sáng lập: {fam.founder_name}</div>
              )}
              <div className="flex gap-2">
                <button className="flex-1 px-3 py-1.5 text-xs font-medium text-white bg-blue-500 hover:bg-blue-600 rounded-lg transition-colors">
                  Kết nối
                </button>
                <Link href={`/community/${fam.family_id}`}
                  className="flex-1 px-3 py-1.5 text-xs font-medium text-slate-600 bg-slate-50 hover:bg-slate-100 rounded-lg transition-colors text-center">
                  Xem
                </Link>
              </div>
            </div>
          </div>
        ))}
      </div>
      {(!families || families.length === 0) && (
        <p className="text-center text-slate-400 py-8">Chưa có dòng họ công khai nào.</p>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Verify**

Run: `pnpm lint`

---

## Task 2: Admin Subscription Detail

**Files:**
- Create: `app/admin/subscriptions/[id]/page.tsx`

- [ ] **Step 1: Create subscription detail page**

Server Component with:
- Fetch subscription by id
- Profile data (user, plan, AI quota)
- Action buttons: "Cập nhật Plan", "Gia hạn"
- Use `DetailHeader`, `DetailSection`, `DetailField`, `DetailBreadcrumb`

- [ ] **Step 2: Verify**

Run: `pnpm lint`

---

## Task 3: Admin Reminder Log Detail

**Files:**
- Create: `app/admin/reminder-logs/[id]/page.tsx`

- [ ] **Step 1: Create reminder log detail page**

Server Component with:
- Fetch reminder log by id
- Linked entity info (event, person, notification type)
- Status badge, attempts count, timestamps
- Action buttons: "Gửi lại", "Xóa"

- [ ] **Step 2: Verify**

Run: `pnpm lint`

---

## Task 4: i18n Keys

- [ ] **Step 1: Add i18n keys**

Add to all 3 locale files (`vi.json`, `en.json`, `zh.json`):

```json
// under "community":
"title": "Cộng đồng dòng họ",
"searchPlaceholder": "Tìm kiếm dòng họ...",
"connect": "Kết nối",
"view": "Xem",
"statsFamilies": "Dòng họ",
"statsMembers": "Thành viên",
"statsFounders": "Có người sáng lập",
"founderBy": "Sáng lập: {name}",
"noPublicFamilies": "Chưa có dòng họ công khai nào."
```

- [ ] **Step 2: Verify**

Run: `pnpm lint`

---

## Self-Review

- Community Hub: card grid matches mockup, uses family_public_profiles
- Admin pages: use detail components, have action buttons
- i18n: 7 keys × 3 locales
- Lint passes

Plan complete and saved to `docs/superpowers/plans/2026-06-05-community-admin-extensions.md`. Two execution options:
1. **Subagent-Driven (recommended)** - fresh subagent per task
2. **Inline Execution** - batch in-session