# Homepage Redesign - Blue Palette Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Create a new blue-themed LandingPage with a Lunar Calendar badge and Community placeholder, integrated into the homepage.

**Architecture:** Refactor `MarketingHomepage` into `LandingPage`. Replace amber/stone colors with blue/slate. Add server component `LunarCalendarBadge`. Integrate Community section.

**Tech Stack:** Next.js 16, React 19, TypeScript, Tailwind CSS 4, `lunar-javascript` (for badge).

---

## Task 1: Create LunarCalendarBadge

**Files:**
- Create: `components/LunarCalendarBadge.tsx`

- [ ] **Step 1: Write LunarCalendarBadge component**

```tsx
import { getLunarDate, getCanChiDay, getHoangDaoDay } from "@/utils/canChi";

export default async function LunarCalendarBadge() {
  const now = new Date();
  const lunar = getLunarDate(now);
  const dayCanChi = getCanChiDay(now);
  const isHoangDao = getHoangDaoDay(now);

  const formattedDate = now.toLocaleDateString('vi-VN', { 
    weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' 
  });

  return (
    <div className="bg-white border border-slate-200 shadow-sm rounded-xl px-6 py-3 flex items-center justify-center gap-3 text-sm font-medium text-slate-700 mx-auto max-w-2xl">
      <span className="flex items-center gap-1.5"><span className="text-amber-500">☀️</span> {formattedDate}</span>
      <span className="text-slate-300">|</span>
      <span className="flex items-center gap-1.5">
        <span className="text-violet-600">🌙</span> 
        {lunar.day}/{lunar.month}{lunar.isLeap ? ' nhuận' : ''} · Năm {lunar.canChiYear}
      </span>
      <span className="text-slate-300">|</span>
      <span className="flex items-center gap-1.5 text-blue-600">
        <span className="text-xs font-bold bg-blue-100 px-1.5 py-0.5 rounded">🔮</span> 
        Ngày {dayCanChi} {isHoangDao ? '— Hoàng Đạo' : ''}
      </span>
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add components/LunarCalendarBadge.tsx
git commit -m "feat: add LunarCalendarBadge server component"
```

---

## Task 2: Create LandingPage component (Blue Palette)

**Files:**
- Create: `components/LandingPage.tsx`

- [ ] **Step 1: Write LandingPage.tsx with blue palette**

*Note: Use the `MarketingHomepage` content as base, replace `amber` with `blue`, `stone` with `slate`. Add Community placeholder section.*

*(Code omitted for brevity: Full implementation will copy `MarketingHomepage` logic, update Tailwind classes to blue/slate, inject `LunarCalendarBadge` after hero, and add community section placeholder)*

- [ ] **Step 2: Commit**

```bash
git add components/LandingPage.tsx
git commit -m "feat: add blue-themed LandingPage with badge and community placeholder"
```

---

## Task 3: Update app/page.tsx

**Files:**
- Modify: `app/page.tsx`

- [ ] **Step 1: Replace MarketingHomepage import**

```tsx
// app/page.tsx
import LandingPage from "@/components/LandingPage"; // Changed from MarketingHomepage

// ... inside HomePage
<main className="flex-1">
  <LandingPage t={(key) => t(key)} tp={(key) => tp(key)} />
</main>
```

- [ ] **Step 2: Verify build**

Run: `pnpm build`
Expected: PASS

- [ ] **Step 3: Commit**

```bash
git add app/page.tsx
git commit -m "refactor: use blue-themed LandingPage in homepage"
```
