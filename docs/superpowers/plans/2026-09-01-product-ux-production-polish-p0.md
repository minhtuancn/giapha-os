# Product UX Production Polish P0 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `subagent-driven-development` (recommended) or `executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make dashboard shell one coherent navigation system with a single primary desktop sidebar, compact mobile navigation, and no nested background/footer layers.

**Architecture:** Keep `NAV_SECTIONS` as shared source of truth. Reshape only its groups and bottom navigation destinations; do not remove routes. Keep `TopNav` as utility bar. `AppShellInner` owns global application surfaces, while dashboard layout only owns protected content and footer placement.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript strict, Tailwind CSS 4, next-intl, Phosphor icons, Playwright.

## Global Constraints

- Keep recent mobile navigation, statistics, social/moderation, gallery, personal home and i18n changes.
- No dependency additions.
- All user-facing copy exists in `messages/vi.json`, `messages/en.json`, `messages/zh.json`.
- Preserve role gates and route URLs; no dead navigation.
- Target 44px touch targets, keyboard-accessible drawers/menus, light/dark Stone + Teal Heritage Modern surfaces.
- Do not push or merge.

## File map

- `components/navConfig.ts`: dashboard information architecture and canonical menu ordering.
- `components/BottomNav.tsx`: five core mobile destinations plus drawer trigger.
- `components/AppShellInner.tsx`: shell-owned desktop/mobile content spacing and surface.
- `app/dashboard/layout.tsx`: protected content wrapper without a competing app shell.
- `messages/{vi,en,zh}.json`: `nav.overview` label.
- `__tests__/components/navConfig.test.ts`: nav grouping contract.
- `e2e/viewport-regression.spec.ts`: 360/390/768/1280/1440 no-overflow coverage.

---

### Task 1: Document audit and test canonical navigation shape

**Files:**
- Create: `docs/product-audit-2026-08.md`
- Create: `__tests__/components/navConfig.test.ts`
- Modify: `components/navConfig.ts`

**Interfaces:**
- Consumes: `NAV_SECTIONS: NavSection[]`.
- Produces: route-preserving section ordering consumed by both sidebars.

- [ ] **Step 1: Write failing navigation contract**

```ts
import { NAV_SECTIONS } from "@/components/navConfig";

test("keeps daily navigation before specialist tools", () => {
  expect(NAV_SECTIONS.slice(0, 4).map(({ labelKey }) => labelKey)).toEqual([
    "nav.overview",
    "nav.genealogy",
    "nav.events",
    "nav.graves",
  ]);
});
```

- [ ] **Step 2: Run contract**

Run: `pnpm test -- --runInBand __tests__/components/navConfig.test.ts`
Expected: fail because `nav.overview` is absent.

- [ ] **Step 3: Reorder only `NAV_SECTIONS`**

Keep every current `href`. Put dashboard/feed in Overview; tree/members/lineage/branches/stats/couples/kinship in Genealogy; timeline/events/family-events/calendar/announcements/gallery in Family Life; graves/cemetery-map/map in Memorial; groups/families/invitations in Community; retain specialist routes and permission-gated administration after core groups.

- [ ] **Step 4: Run contract and lint**

Run: `pnpm test -- --runInBand __tests__/components/navConfig.test.ts && pnpm lint`
Expected: pass.

- [ ] **Step 5: Commit**

```bash
git add docs/product-audit-2026-08.md components/navConfig.ts __tests__/components/navConfig.test.ts
git commit -m "docs(audit): map product IA and UX issues"
```

### Task 2: Make mobile bottom nav daily-task oriented

**Files:**
- Modify: `components/BottomNav.tsx`
- Modify: `__tests__/components/BottomNav.test.tsx` if existing, otherwise create it

**Interfaces:**
- Consumes: `openMobileSidebar(): void` and `next-intl` root labels.
- Produces: exactly four links plus menu: dashboard, tree, feed, gallery, drawer.

- [ ] **Step 1: Write failing link contract**

```tsx
expect(screen.getByRole("link", { name: /bảng tin/i })).toHaveAttribute("href", "/dashboard/feed");
expect(screen.getByRole("link", { name: /ảnh/i })).toHaveAttribute("href", "/dashboard/gallery");
```

- [ ] **Step 2: Run targeted test**

Run: `pnpm test -- --runInBand __tests__/components/BottomNav.test.tsx`
Expected: fail while Members and Events links remain.

- [ ] **Step 3: Replace only link set**

Use House, TreeStructure, Newspaper, Images, List. Keep `min-h-[52px]`, accessible labels, active state and drawer event.

- [ ] **Step 4: Run targeted test and lint**

Run: `pnpm test -- --runInBand __tests__/components/BottomNav.test.tsx && pnpm lint`
Expected: pass.

- [ ] **Step 5: Commit**

```bash
git add components/BottomNav.tsx __tests__/components/BottomNav.test.tsx
git commit -m "refactor(nav): simplify application navigation hierarchy"
```

### Task 3: Remove competing dashboard surfaces

**Files:**
- Modify: `components/AppShellInner.tsx`
- Modify: `app/dashboard/layout.tsx`
- Test: `e2e/viewport-regression.spec.ts`

**Interfaces:**
- Consumes: shell topology `Sidebar > Main > TopNav > PageContent`.
- Produces: one shell background and mobile main padding that accounts for bottom nav.

- [ ] **Step 1: Add failing overflow matrix**

```ts
const VIEWPORTS = [
  { width: 360, height: 800 }, { width: 390, height: 844 },
  { width: 768, height: 1024 }, { width: 1280, height: 800 },
  { width: 1440, height: 1000 },
] as const;
```

For authenticated dashboard, assert `scrollWidth - clientWidth === 0` after `networkidle`.

- [ ] **Step 2: Run targeted E2E**

Run: `pnpm test:e2e -- e2e/viewport-regression.spec.ts`
Expected: baseline recorded; investigate failures before change.

- [ ] **Step 3: Apply minimal shell ownership fix**

`AppShellInner` keeps `min-h-screen` and page-content bottom clearance. Remove duplicate `bg-*`, `min-h-screen`, duplicate flex declarations from active `DashboardLayout` wrapper; preserve pending-account screen and footer behavior.

- [ ] **Step 4: Re-run E2E and inspect screenshots/console**

Run: `pnpm test:e2e -- e2e/viewport-regression.spec.ts`
Expected: pass at five target widths, no navigation content covered.

- [ ] **Step 5: Commit**

```bash
git add components/AppShellInner.tsx app/dashboard/layout.tsx e2e/viewport-regression.spec.ts
git commit -m "fix(shell): unify dashboard topbar and background"
```

### Task 4: Verify P0 browser behavior and translate section label

**Files:**
- Modify: `messages/vi.json`
- Modify: `messages/en.json`
- Modify: `messages/zh.json`
- Modify: `e2e/viewport-regression.spec.ts`

**Interfaces:**
- Produces: `nav.overview` present with non-empty values in all locales.

- [ ] **Step 1: Add labels**

Add `nav.overview`: `Tổng quan`, `Overview`, `概览` in alphabetic position under `nav`.

- [ ] **Step 2: Check locale parity**

Run: `node -e 'const fs=require("fs");const a=["vi","en","zh"].map(x=>JSON.parse(fs.readFileSync(`messages/${x}.json`)));const paths=o=>Object.keys(o).flatMap(k=>o[k]&&typeof o[k]==="object"&&!Array.isArray(o[k])?paths(o[k]).map(p=>`${k}.${p}`):[k]);const p=paths(a[0]).sort();if(a.some(x=>JSON.stringify(paths(x).sort())!==JSON.stringify(p)))process.exit(1)'`
Expected: exit 0.

- [ ] **Step 3: Browser audit**

Run application at existing `http://localhost:3000`; inspect `/` and authenticated `/dashboard` at 1440, 1280, 768, 390 and 360px. Test one bottom item, Menu drawer, Escape close, page scroll clearance, and browser console. Capture relevant screenshots in `docs/screenshots/` only if repository conventions permit.

- [ ] **Step 4: Full P0 verification**

Run: `pnpm lint && pnpm test && pnpm build && pnpm test:e2e -- e2e/viewport-regression.spec.ts`
Expected: all pass.

- [ ] **Step 5: Commit**

```bash
git add messages/vi.json messages/en.json messages/zh.json e2e/viewport-regression.spec.ts
git commit -m "fix(responsive): polish core mobile layouts"
```

## Checkpoint

- [ ] Desktop has one primary sidebar.
- [ ] Topbar contains utilities only.
- [ ] Mobile has one bottom-nav pattern and one drawer.
- [ ] Core app no longer stacks competing dashboard surface wrappers.
- [ ] All P0 commands have exact evidence.

## Risks

| Risk | Mitigation |
| --- | --- |
| Existing tests assert old mobile destinations | Update only tests that encode superseded IA, retain every old route in drawer. |
| Layout wrapper removal moves footer | Check content height and mobile bottom clearance in E2E at each target width. |
| Translation sorting policy | Insert `overview` in all three locale files at same nesting level and run parity check. |
| Auth fixture unavailable | Keep public viewport checks independent; record authenticated fixture failure separately. |
