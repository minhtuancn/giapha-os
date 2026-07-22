# Task 4 Report — Fix Bug 3: /f/[slug]/tree route for family tree visualization

**Status:** DONE

## Commits
- `beb3455` feat: add /f/[slug]/tree route for family tree visualization; update dashboard nav

  Files changed (4):
  - `app/f/[slug]/tree/page.tsx` (new) — server component: auth + family lookup + DB fetch of `persons`/`relationships` + default root computation + renders tree
  - `app/f/[slug]/tree/DashboardTreeClient.tsx` (new) — `'use client'` wrapper that reads `?view=`/default and renders `DashboardProvider` + `DashboardViews` with header + back link
  - `app/f/[slug]/dashboard/page.tsx` (modified) — nav item "Cây gia phả" href `/dashboard/lineage` → `/f/${slug}/tree`
  - `components/DashboardContext.tsx` (modified) — added `initialView` prop to `DashboardProvider` so the tree route can default to "mindmap" without relying solely on URL `?view=`

## What was implemented
1. **Route** `app/f/[slug]/tree/page.tsx` (server component):
   - `getUser()`, `getFamilyBySlug(slug)`, `getFamilyMembership(user.id, family.id)` reused from dashboard.
   - Redirects: `/login` if no user; `/families` if family missing or no membership.
   - Fetches `persons` (filter `family_id`, order `birth_year` asc) and `relationships` (filter `family_id`) via `getDb()`.
   - Computes `defaultRootId`: person with no parent (not `person_b` in any `parent_child` relationship), fallback `persons[0]?.id`.
   - Reads `searchParams.view` (defaults to `"mindmap"`), passes `initialView` to the client provider so the tree renders as MindmapTree by default.
   - Renders `<DashboardProvider initialRootId={defaultRootId} initialView={view}>` → `<DashboardViews persons relationships canEdit />` inside a header with a back-link to `/f/${slug}/dashboard` and "Cây gia phả" title.

2. **Nav update** in dashboard page.tsx: "Cây gia phả" now points to `/f/${slug}/tree`.

## Test / Verification Summary
- **Structure script** `/tmp/verify-tree-route.sh`: PASS (`app/f/[slug]/tree/page.tsx` exists, imports `getFamilyBySlug`, fetches `persons`/`relationships`, dashboard nav contains `/tree`).
- **`pnpm lint`**: 0 warnings (max-warnings=0 enforced).
- **`npx tsc --noEmit`**: 0 errors.
- Manual E2E (click through the running app) NOT performed in this environment (no running Docker / browser available here); the logic mirrors the working `/dashboard/members` tree rendering path.

## Concerns / Notes
- The brief's inline snippet rendered `<DashboardProvider initialRootId={defaultRootId}>` and relied on the URL `?view=mindmap` for default view. Since the page is a server component, the `?view=mindmap` cannot be appended server-side; instead I introduced a small `'use client'` wrapper (`DashboardTreeClient`) and an `initialView` prop on `DashboardProvider`. This achieves the same result (MindmapTree is the default for the tree route) and is more robust than depending on a `?view` query param always being present. `DashboardProvider` still honors an explicit `?view=` param if provided in the URL, so behavior is backward compatible with the existing `/dashboard/members` flow.
- `DashboardProvider`'s `initialView` only seeds the initial `view` state; explicit URL `?view=` still wins (handled in the mount effect). The `useDashboard()` no-op fallback also defaults to `"list"`, which is fine for standalone usages.
- Relationship `type` filtering for default root uses `"parent_child"` per the brief's DB column values; note `DashboardViews` additionally matches `"biological_child"`/`"adopted_child"` for its internal root fallback — both layers agree on the `parent_child` set used by this route.
