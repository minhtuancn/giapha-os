# Homepage Redesign & Community Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild the Gia Phả OS landing page with a modern professional blue aesthetic, integrate a dynamic Lunar/Solar calendar widget with Can Chi support, and introduce an opt-in Community section for inter-family connections.

**Architecture:** The landing page is transitioned from `MarketingHomepage` to a new `components/LandingPage.tsx` using Tailwind CSS 4 with a blue color palette. Shared logic for Can Chi lookups is extracted to `utils/canChi.ts`. A centralized `utils/format.ts` provides consistent lunar date rendering. New community features (families, connections) use public profile and connection request entities.

**Tech Stack:** Next.js 16, React 19, Tailwind CSS 4, `lunar-javascript`, PostgreSQL (via Prisma).

---

## File Inventory

### New Files
```
utils/canChi.ts              — Can Chi / lunar term utilities
components/LunarCalendarBadge.tsx — Live calendar widget
components/LandingPage.tsx   — New landing page layout
components/CommunitySection.tsx — Community features
app/community/page.tsx       — Public community hub
app/community/[familyId]/page.tsx — Public family profile
components/ConnectionRequestButton.tsx
```

### Modified Files
```
app/page.tsx                 — Switch to LandingPage
app/layout.tsx               — Update nav links
tailwind.config.js           — Adjust blue/slate color palette
messages/vi.json             — Add community/can-chi keys
docs/migrations/20260604_community_db.sql — Database tables
```

---

## Task 1: Can Chi & Date Foundation

**Files:**
- Create: `utils/canChi.ts`
- Create: `docs/migrations/20260604_community_db.sql`

- [ ] **Step 1: Create utils/canChi.ts**
(Implement as per spec: `HEAVENLY_STEMS`, `EARTHLY_BRANCHES`, `getCanChiYear`, `getCanChiDay`, etc.)

- [ ] **Step 2: Database migration**
Run migration to add `family_connections` and `family_public_profiles`.

- [ ] **Step 3: Commit**

```bash
git add utils/canChi.ts docs/migrations/20260604_community_db.sql
git commit -m "feat: add can-chi utility and community database schema"
```

---

## Task 2: Landing Page Layout (Blue Palette)

**Files:**
- Modify: `tailwind.config.js`
- Create: `components/LandingPage.tsx`
- Create: `components/LunarCalendarBadge.tsx`
- Modify: `app/page.tsx`

- [ ] **Step 1: Configure Tailwind blue palette**
Update theme colors to match `#3b82f6` (primary), `#0f172a` (dark), `#f8fafc` (bg).

- [ ] **Step 2: Create LunarCalendarBadge.tsx**
Use `lunar-javascript` and `utils/canChi.ts` to display solar/lunar dates and tiết khí.

- [ ] **Step 3: Create LandingPage.tsx**
Refactor `MarketingHomepage` to `LandingPage` with new blue color palette, and layout as spec.

- [ ] **Step 4: Update app/page.tsx**
Point to `LandingPage`.

- [ ] **Step 5: Commit**

```bash
git add tailwind.config.js components/LandingPage.tsx components/LunarCalendarBadge.tsx app/page.tsx
git commit -m "feat: redesign landing page with blue theme and lunar calendar badge"
```

---

## Task 3: Community Hub

**Files:**
- Create: `components/CommunitySection.tsx`
- Create: `app/community/page.tsx`
- Create: `app/community/[familyId]/page.tsx`

- [ ] **Step 1: Implement CommunitySection component**
Show stats bar, search, and featured families grid.

- [ ] **Step 2: Implement community pages**
Browse families and view public profiles.

- [ ] **Step 3: Commit**

```bash
git add components/CommunitySection.tsx app/community/
git commit -m "feat: add community hub and family connection features"
```

---

## Task 4: I18n & Final Polish

**Files:**
- Modify: `messages/vi.json`, `messages/en.json`, `messages/zh.json`

- [ ] **Step 1: Add all i18n keys**
Add community, lunar, and UI keys to all three locale files.

- [ ] **Step 2: Final Verification**
Run `pnpm test` and `pnpm lint`.

- [ ] **Step 3: Commit**

```bash
git add messages/
git commit -m "docs: add i18n keys for community and redesign"
```

---

## Self-Review Checklist

- [ ] Can Chi accurate (Bính Ngọ / Ất Tỵ)?
- [ ] Blue palette consistently applied (primary #3b82f6)?
- [ ] Landing page performance (LCP optimized)?
- [ ] Community section opt-in?
- [ ] All i18n keys present in 3 files?

Plan complete and saved to `docs/superpowers/plans/2026-06-04-homepage-redesign.md`. Two execution options:

1. **Subagent-Driven (recommended)** - I dispatch a fresh subagent per task, review between tasks, fast iteration

2. **Inline Execution** - Execute tasks in this session using executing-plans, batch execution with checkpoints

Which approach?