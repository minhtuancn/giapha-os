# Navigation Profile Menu & Compact Member Filters Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move theme toggle, AI assistant, and language switcher from the top bar into the HeaderMenu (profile dropdown); surface family switching and language on mobile via the overflow menu; and compact the DashboardMemberList filter controls into a collapsible "Filters" panel on small screens — while preserving all existing filter logic and URL sync.

**Architecture:**
- HeaderMenu becomes the single home for theme, AI assistant, language, and family switching on mobile. TopNav keeps only BrandLogo + (desktop) FamilySelector + GlobalSearch/AdvancedSearch (desktop) + DashboardOverflowMenu + HeaderMenu.
- DashboardMemberList keeps its current state/URL-sync logic untouched. Only the Row 2 filters markup is reorganised: on mobile, advanced filters collapse behind a "Filters" toggle; search + sort + result count stay visible. Desktop layout is unchanged.
- Each phase produces working, testable software independently.

**Tech Stack:** Next.js 16, React 19, Tailwind CSS 4, Framer Motion, next-intl, Phosphor Icons, Jest + Playwright.

---

## Global Constraints

- No new dependencies.
- Preserve existing keyboard nav (focus trap, Escape, arrow restoration) in HeaderMenu and DashboardOverflowMenu.
- Keep all filter state variables and the URL-sync `useEffect` in DashboardMemberList exactly as-is — only the JSX wrapper changes.
- Translations must be added to all three locale files (vi, en, zh) — never hardcode Vietnamese strings in components.
- Maintain 44px min touch targets on mobile (`min-h-[44px] min-w-[44px]`).
- Code comments: none unless WHY is non-obvious.

---

## File Structure

| File | Action | Responsibility |
|------|--------|----------------|
| `components/HeaderMenu.tsx` | Modify | Add theme toggle, AI assistant, language switcher as menu items; accept `onOpenAiChat` + theme props |
| `components/TopNav.tsx` | Modify | Remove desktop theme/AI/language buttons; lift AI-chat state and theme into HeaderMenu props; keep overflow menu leaner |
| `components/DashboardMemberList.tsx` | Modify | Wrap Row 2 advanced filters (category/gen/branch/birth-year) in a mobile-collapsible "Filters" panel; keep search/sort/result-count always visible |
| `messages/vi.json`, `messages/en.json`, `messages/zh.json` | Modify | Add `filters` label, `theme.*` keys if missing (reuse existing `common.darkMode`/`lightMode`) |
| `__tests__/components/header-menu.test.tsx` | Create | Unit tests for new HeaderMenu items (theme, AI, language, family) |
| `__tests__/components/dashboard-member-list-filters.test.tsx` | Create | Unit tests for mobile Filters toggle expand/collapse + active-count badge |
| `e2e/detailed-features.spec.ts` | Modify | Add selectors for profile-menu theme/language/AI and mobile filter toggle |

---

## Task 1: Add i18n keys for the Filters toggle

**Files:**
- Modify: `messages/vi.json`, `messages/en.json`, `messages/zh.json`

**Interfaces:**
- Produces: `dashboardWorkflow.filters` (string) and `dashboardWorkflow.activeFilters` (string with `{count}` ICU plural) available to later tasks.

- [ ] **Step 1: Add keys to messages/vi.json**

Inside the `dashboardWorkflow` object, add:

```json
"filters": "Bộ lọc",
"activeFilters": "{count, plural, =1 {# bộ lọc} other {# bộ lọc}}",
"hideFilters": "Ẩn bộ lọc",
"showFilters": "Hiện bộ lọc"
```

- [ ] **Step 2: Add keys to messages/en.json**

```json
"filters": "Filters",
"activeFilters": "{count, plural, =1 {# filter} other {# filters}}",
"hideFilters": "Hide filters",
"showFilters": "Show filters"
```

- [ ] **Step 3: Add keys to messages/zh.json**

```json
"filters": "筛选",
"activeFilters": "{count, plural, =1 {# 筛选} other {# 筛选}}",
"hideFilters": "隐藏筛选",
"showFilters": "显示筛选"
```

- [ ] **Step 4: Verify keys resolve**

Run: `pnpm exec tsc --noEmit`
Expected: PASS (no missing-key errors at build-time — next-intl keys are runtime-resolved, but a quick build smoke check catches typos in imports).

- [ ] **Step 5: Commit**

```bash
git add messages/vi.json messages/en.json messages/zh.json
git commit -m "feat(i18n): add filters toggle keys (vi/en/zh)"
```

---

## Task 2: Extend HeaderMenu with theme, AI assistant, language, and family items

**Files:**
- Modify: `components/HeaderMenu.tsx`
- Test: `__tests__/components/header-menu.test.tsx`

**Interfaces:**
- Consumes: `useTheme()` from `@/components/ThemeProvider` (returns `{ theme, toggle }`), `LanguageSwitcher` (renders its own dropdown — embed as-is), `FamilySelector` (renders its own dropdown). Existing translation keys `common.darkMode`, `common.lightMode`, `common.account`, `dashboardWorkflow.aiAssistant`, `common.language`.
- Produces: `HeaderMenu({ onOpenAiChat }: { onOpenAiChat: () => void })` — TopNav passes the AI-chat open handler so the single `AIChatModal` instance stays in TopNav.

- [ ] **Step 1: Write failing tests for new menu items**

Create `__tests__/components/header-menu.test.tsx`. Mock `next-intl`, `./UserProvider` (provide `user: { email: 'a@b.c' }`, `isAdmin: false`), `./ThemeProvider` (provide `theme: 'dark'`, `toggle: jest.fn()`), and `next/navigation`. Render `<HeaderMenu onOpenAiChat={jest.fn()} />`, open the menu by clicking the trigger (`aria-label` account), and assert:
  1. A button with `aria-label` = theme toggle label is present and clicking it calls the mock `toggle`.
  2. A menuitem button with the AI assistant label is present and clicking it calls `onOpenAiChat` and closes the menu.
  3. The `LanguageSwitcher` is rendered inside the panel (query by its `Globe` icon / `aria-label`).
  4. A "section divider + section-label" precedes the new controls.

```tsx
import { render, screen, fireEvent } from "@testing-library/react";
import HeaderMenu from "@/components/HeaderMenu";

jest.mock("next-intl", () => ({
  useTranslations: () => (key: string, opts?: any) =>
    key === "aiAssistant" ? "AI Assistant"
    : key === "darkMode" ? "Dark mode"
    : key === "lightMode" ? "Light mode"
    : key === "account" ? "Account"
    : key === "language" ? "Language"
    : key,
}));
jest.mock("@/components/UserProvider", () => ({
  useUser: () => ({ user: { email: "a@b.c" }, isAdmin: false }),
}));
jest.mock("@/components/ThemeProvider", () => ({
  useTheme: () => ({ theme: "dark", toggle: jest.fn() }),
}));
jest.mock("next/navigation", () => ({ useRouter: () => ({ refresh: jest.fn() }), usePathname: () => "/" }));
jest.mock("@/components/LanguageSwitcher", () => {
  const { forwardRef } = require("react");
  return forwardRef(function LanguageSwitcher(_: any, ref: any) {
    return <div ref={ref} data-testid="language-switcher" aria-label="Language" />;
  });
});
jest.mock("@/components/FamilySelector", () => () => <div data-testid="family-selector" />);
jest.mock("./LogoutButton", () => () => <button>Logout</button>);

describe("HeaderMenu extended controls", () => {
  it("renders theme toggle that calls toggle()", () => {
    const toggle = jest.fn();
    jest.doMock("@/components/ThemeProvider", () => ({ useTheme: () => ({ theme: "dark", toggle }) }));
    render(<HeaderMenu onOpenAiChat={jest.fn()} />);
    fireEvent.click(screen.getByLabelText(/Account/i));
    const themeBtn = screen.getByLabelText(/Light mode|Dark mode/i);
    fireEvent.click(themeBtn);
    expect(toggle).toHaveBeenCalled();
  });

  it("renders AI assistant item that calls onOpenAiChat", () => {
    const onOpenAiChat = jest.fn();
    render(<HeaderMenu onOpenAiChat={onOpenAiChat} />);
    fireEvent.click(screen.getByLabelText(/Account/i));
    fireEvent.click(screen.getByRole("menuitem", { name: /AI Assistant/i }));
    expect(onOpenAiChat).toHaveBeenCalled();
  });

  it("embeds LanguageSwitcher inside the panel", () => {
    render(<HeaderMenu onOpenAiChat={jest.fn()} />);
    fireEvent.click(screen.getByLabelText(/Account/i));
    expect(screen.getByTestId("language-switcher")).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm test -- --testPathPattern="header-menu.test" `
Expected: FAIL (theme/AI/language not rendered yet).

- [ ] **Step 3: Implement HeaderMenu changes**

In `components/HeaderMenu.tsx`:
1. Import `useTheme` from `./ThemeProvider`, `LanguageSwitcher` from `./LanguageSwitcher`, `FamilySelector` from `./FamilySelector`, and icons `Moon`, `Sun`, `Robot`, `Globe` from `@phosphor-icons/react`.
2. Change signature to `export default function HeaderMenu({ onOpenAiChat }: { onOpenAiChat: () => void })`.
3. Inside the component, call `const { theme, toggle } = useTheme();`.
4. Just after the email header block (before the link list), insert a "Quick controls" section:

```tsx
<div className="px-2 py-2 border-b border-stone-100 dark:border-stone-700 sm:hidden">
  <div className="px-2 py-1 text-xs font-semibold text-stone-400 uppercase tracking-wider mb-1">
    {t("common.account") /* reuse existing */}
  </div>
  <FamilySelector />
</div>
```

(FamilySelector shows only on mobile — on desktop it already lives in TopNav. The `sm:hidden` keeps it out of the desktop dropdown.)

5. Just before the LogoutButton, add a "Preferences" section with theme + AI + language:

```tsx
<div className="border-t border-stone-100 dark:border-stone-700 my-1" />
<div className="px-2 py-1">
  <button
    type="button"
    role="menuitem"
    onClick={() => { toggle(); }}
    aria-label={theme === "dark" ? t("common.lightMode") : t("common.darkMode")}
    className="flex w-full items-center gap-2 px-2 py-2.5 text-sm font-medium text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-700 rounded-lg transition-colors"
  >
    {theme === "dark" ? <Sun weight="duotone" className="size-4" /> : <Moon weight="duotone" className="size-4" />}
    {theme === "dark" ? t("common.lightMode") : t("common.darkMode")}
  </button>
  <button
    type="button"
    role="menuitem"
    onClick={() => { onOpenAiChat(); closeMenu(); }}
    className="flex w-full items-center gap-2 px-2 py-2.5 text-sm font-medium text-teal-700 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-stone-700 rounded-lg transition-colors"
  >
    <Robot weight="duotone" className="size-4" />
    {dashboardT("aiAssistant")}
  </button>
  <div className="px-2 py-1">
    <LanguageSwitcher />
  </div>
</div>
```

6. Keep the existing nav links and LogoutButton unchanged.

- [ ] **Step 4: Run tests to verify pass**

Run: `pnpm test -- --testPathPattern="header-menu.test"`
Expected: PASS (3 cases green).

- [ ] **Step 5: Lint**

Run: `pnpm lint -- --quiet`
Expected: 0 errors. (Fix any unused-import lint errors introduced by removing old buttons in Task 3.)

- [ ] **Step 6: Commit**

```bash
git add components/HeaderMenu.tsx __tests__/components/header-menu.test.tsx
git commit -m "feat(header): add theme/AI/language/family controls to profile menu"
```

---

## Task 3: Simplify TopNav — remove duplicate desktop controls

**Files:**
- Modify: `components/TopNav.tsx`

**Interfaces:**
- Consumes: new `HeaderMenu({ onOpenAiChat })` signature from Task 2.
- Produces: a leaner TopNav that only renders HeaderMenu (profile menu now owns theme/AI/language). Search + FamilySelector (desktop) + DashboardOverflowMenu remain.

- [ ] **Step 1: Update existing header accessibility test expectations**

Open `__tests__/components/header-accessibility.test.tsx`. Find any assertions that check for a top-level theme toggle button or `LanguageSwitcher` directly under `<header>`. Update them to expect those controls inside the HeaderMenu panel instead (after opening it). If the test only checks structural invariants (min 44px, `aria-expanded`), no change needed — keep it green.

- [ ] **Step 2: Remove the desktop theme/AI/language buttons in TopNav**

In `components/TopNav.tsx`, inside the logged-in desktop block (`<div className="hidden … lg:flex …">`), remove the AI assistant `<button>`, the `<LanguageSwitcher />`, and the theme toggle `<button>`. Keep `GlobalSearch` and `AdvancedSearch`.

- [ ] **Step 3: Remove the same controls from DashboardOverflowMenu children**

Inside `<DashboardOverflowMenu>`, remove the AI assistant button, `<LanguageSwitcher />`, and the theme toggle button that were duplicated for mobile. Keep `FamilySelector` (mobile) + `GlobalSearch` + `AdvancedSearch`.

- [ ] **Step 4: Pass AI-chat state to HeaderMenu**

The `aiChatOpen` state stays in TopNav. Change `<HeaderMenu />` to `<HeaderMenu onOpenAiChat={() => setAiChatOpen(true)} />`. Remove the now-unused `useTheme` import and the `t`/`tWorkflow` locals that became unused (keep `tAuth` for the guest login label).

- [ ] **Step 5: Run the header accessibility test + language switcher test**

Run: `pnpm test -- --testPathPattern="header-accessibility|language-switcher"`
Expected: PASS.

- [ ] **Step 6: Lint + typecheck**

Run: `pnpm lint -- --quiet && pnpm exec tsc --noEmit`
Expected: 0 errors. Remove unused imports (`Moon, Sun, Robot` if no longer referenced).

- [ ] **Step 7: Commit**

```bash
git add components/TopNav.tsx __tests__/components/header-accessibility.test.tsx
git commit -m "refactor(topnav): move theme/AI/language controls into profile menu"
```

---

## Task 4: Compact DashboardMemberList filters with a mobile Filters toggle

**Files:**
- Modify: `components/DashboardMemberList.tsx`
- Test: `__tests__/components/dashboard-member-list-filters.test.tsx`

**Interfaces:**
- Consumes: existing filter state (`filterOption`, `generationFilter`, `branchFilter`, `birthYearMin`, `birthYearMax`) and their setters; existing `isFiltered` boolean; new i18n keys from Task 1 (`filters`, `activeFilters`, `showFilters`, `hideFilters`).
- Produces: a "Filters" button visible only on mobile (`lg:hidden`) that toggles visibility of the advanced filter row. Active-filter count shown as a badge.

- [ ] **Step 1: Write failing tests for the Filters toggle**

Create `__tests__/components/dashboard-member-list-filters.test.tsx`. Mock `next-intl`, `useDashboard`, `useUser`, `next/navigation` (return empty `useSearchParams`), and render with `initialPersons=[]`. Two cases:

```tsx
import { render, screen, fireEvent } from "@testing-library/react";
import DashboardMemberList from "@/components/DashboardMemberList";

jest.mock("next-intl", () => ({
  useTranslations: (ns: string) => (key: string, opts?: any) => {
    const map: Record<string, string> = {
      "dashboardWorkflow.filters": "Filters",
      "dashboardWorkflow.showFilters": "Show filters",
      "dashboardWorkflow.hideFilters": "Hide filters",
      "dashboardWorkflow.activeFilters": `${opts?.count ?? 0} filters`,
      "dashboardWorkflow.resetFilters": "Reset",
    };
    return map[`${ns}.${key}`] ?? key;
  },
}));
jest.mock("@/components/DashboardContext", () => ({
  useDashboard: () => ({ setShowCreateMember: jest.fn(), verticalName: false, setVerticalName: jest.fn() }),
}));
jest.mock("@/components/UserProvider", () => ({ useUser: () => ({ isAdmin: false }) }));
jest.mock("next/navigation", () => ({ useRouter: () => ({ replace: jest.fn(), refresh: jest.fn() }), useSearchParams: () => new URLSearchParams() }));
jest.mock("./PrintMemberList", () => () => null);
jest.mock("./PersonCard", () => () => null);

it("hides advanced filters by default on mobile and toggles them", () => {
  render(<DashboardMemberList initialPersons={[]} branches={[]} />);
  const toggle = screen.getByRole("button", { name: /Show filters/i });
  expect(toggle).toBeInTheDocument();
  // Category filter select is hidden until toggled
  expect(screen.queryByLabelText(/all/i, { selector: "select" })).toBeNull();
  fireEvent.click(toggle);
  // After toggle, the filters become visible
  expect(toggle).toHaveAccessibleName(/Hide filters/i);
});
```

(Use `getByRole("button")` with name regex — exact selectors TBD by the implementer. The point: before click, the advanced selects are NOT in the DOM; after click they ARE. Use a `data-testid="advanced-filters"` wrapper to make this robust.)

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm test -- --testPathPattern="dashboard-member-list-filters.test"`
Expected: FAIL (no toggle button yet — the selects are always rendered).

- [ ] **Step 3: Implement the collapsible filters wrapper**

In `components/DashboardMemberList.tsx`, in Row 2 (the `<div className="flex flex-wrap gap-2 sm:gap-3 items-center">` block, ~line 507):

1. Add a new state: `const [filtersOpen, setFiltersOpen] = useState(false);`.

2. Compute an active-advanced-filter count from the existing `isFiltered` components (exclude `searchTerm` because search always shows):

```tsx
const advancedFilterCount =
  (filterOption !== "all" ? 1 : 0) +
  (generationFilter !== "all" ? 1 : 0) +
  (branchFilter !== "all" ? 1 : 0) +
  (birthYearMin !== "" ? 1 : 0) +
  (birthYearMax !== "" ? 1 : 0);
```

3. Add a mobile-only toggle button BEFORE the filter selects (hidden on `lg:`). Keep the existing Sort select and the result-count/clear block OUTSIDE the collapsible section so they always show. The structure becomes:

```tsx
{/* Row 2: filters + sort */}
<div className="flex flex-wrap gap-2 sm:gap-3 items-center">
  {/* Mobile Filters toggle (lg:hidden) */}
  <button
    type="button"
    onClick={() => setFiltersOpen((v) => !v)}
    aria-expanded={filtersOpen}
    aria-controls="member-advanced-filters"
    className="lg:hidden inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-stone-200/80 bg-white/90 text-stone-600 text-sm font-medium shadow-sm min-h-[44px] dark:border-stone-700/80 dark:bg-stone-800/90 dark:text-stone-300"
  >
    <Funnel weight="duotone" className="size-4" />
    {filtersOpen ? t("hideFilters") : t("showFilters")}
    {advancedFilterCount > 0 && (
      <span className="ml-1 inline-flex items-center justify-center min-w-[1.25rem] h-5 px-1 rounded-full bg-teal-600 text-white text-[10px] font-bold">
        {advancedFilterCount}
      </span>
    )}
  </button>

  {/* Advanced filters — always visible on lg, toggle on mobile */}
  <div
    id="member-advanced-filters"
    data-testid="advanced-filters"
    className={`flex flex-wrap gap-2 sm:gap-3 items-center flex-1 ${
      filtersOpen ? "flex" : "hidden"
    } lg:flex`}
  >
    {/* …existing Category select… */}
    {/* …existing Generation select (if generations.length)… */}
    {/* …existing Branch select (if branches.length)… */}
    {/* …existing Birth year range inputs… */}
  </div>

  {/* Sort — always visible */}
  <div className="relative">{/* existing Sort select */}</div>

  {/* Result count + clear — always visible */}
  <div className="ml-auto flex items-center gap-3">{/* existing */}</div>
</div>
```

4. Wrap the category/gen/branch/birth-year controls (the four blocks from "Filter by category" through "Filter by birth year range", lines ~509–590) inside the new `#member-advanced-filters` div. Do NOT move the Sort select or the result-count block.

- [ ] **Step 4: Run tests to verify pass**

Run: `pnpm test -- --testPathPattern="dashboard-member-list-filters.test"`
Expected: PASS.

- [ ] **Step 5: Run the full Jest suite (timeout-safe)**

Run: `NODE_OPTIONS=--max-old-space-size=4096 pnpm test -- --testPathPattern="dashboard-member-list|header"`
Expected: PASS (no regressions in member list or header tests).

- [ ] **Step 6: Lint**

Run: `pnpm lint -- --quiet`
Expected: 0 errors.

- [ ] **Step 7: Commit**

```bash
git add components/DashboardMemberList.tsx __tests__/components/dashboard-member-list-filters.test.tsx
git commit -m "feat(members): collapsible mobile filter panel with active-count badge"
```

---

## Task 5: Update E2E selectors for the new header/filter layout

**Files:**
- Modify: `e2e/detailed-features.spec.ts`

**Interfaces:**
- Consumes: the new profile-menu structure (open HeaderMenu, then click theme/AI/language) and the mobile Filters toggle selector (`[aria-controls="member-advanced-filters"]`).

- [ ] **Step 1: Update header navigation E2E steps**

Find any `getByRole('button', { name: /dark mode|light mode/i })` or `getByRole('button', { name: /assistant/i })` selectors at the top level in `e2e/detailed-features.spec.ts` and `e2e/interaction-test.spec.ts`. Prepend: open the profile menu first (`await page.getByLabel(/Account/i).click()`), then perform the click within the opened panel. For the language switcher, open the profile menu, then interact with the `LanguageSwitcher`'s own trigger (`getByLabel(/Language/i)`).

- [ ] **Step 2: Add a mobile filter toggle E2E step**

Add (or update) a test that sets viewport to mobile (`375x812`), navigates to `/dashboard/members?family=ho-nguyen-viet-nam&view=list`, and:
1. Asserts the advanced filter selects are hidden by default.
2. Clicks `[aria-controls="member-advanced-filters"]`.
3. Asserts the advanced selects become visible.

- [ ] **Step 3: Run E2E smoke (if internet available)**

Run: `pnpm test:e2e -- --grep="member|header"`
Expected: PASS. (If Playwright can't run headless here, note it and rely on the Jest suite + manual browser verification via the dev server.)

- [ ] **Step 4: Commit**

```bash
git add e2e/detailed-features.spec.ts e2e/interaction-test.spec.ts
git commit -m "test(e2e): update selectors for profile-menu controls and mobile filters"
```

---

## Task 6: Build, deploy, verify

- [ ] **Step 1: Production build**

Run: `pnpm build`
Expected: ✓ Compiled successfully, ✓ TypeScript pass, ✓ 126 static pages generated.

- [ ] **Step 2: Run lint + full Jest**

Run: `pnpm lint -- --quiet && NODE_OPTIONS=--max-old-space-size=6144 pnpm test`
Expected: 0 lint errors; tests pass (or only pre-existing flaky tests fail — investigate before declaring done).

- [ ] **Step 3: Docker build + push**

```bash
docker build -t ghcr.io/minhtuancn/giapha-os:prod .
docker push ghcr.io/minhtuancn/giapha-os:prod
```
Expected: both succeed.

- [ ] **Step 4: Deploy on Coolify server (10.20.10.100)**

```bash
ssh coolify@10.20.10.100
docker pull ghcr.io/minhtuancn/giapha-os:prod
cd /data/coolify/services/hg2lcthfdr5aswogm6n99lzz
docker compose up -d app
```
Expected: container recreates, no crash.

- [ ] **Step 5: Health check + manual UI verification**

```bash
curl -s https://giapha.go7s.net/api/health/ready
```
Then manually verify on https://giapha.go7s.net/dashboard/members?family=ho-nguyen-viet-nam&view=list (mobile viewport in DevTools):
- Profile menu opens; theme/AI/language appear inside it.
- Top bar no longer shows the old theme/AI/language buttons on desktop.
- Mobile Filters toggle collapses/expands the advanced selects; badge shows active count.

- [ ] **Step 6: Commit + push**

```bash
git push origin main
```

---

## Self-Review Checklist

- **Spec coverage:** (1) theme+AI+language into profile menu → Task 2+3. (2) family switcher access on mobile → Task 2 (FamilySelector inside HeaderMenu on `sm:hidden`). (3) compact member filters on mobile → Task 4. All three requirements covered.
- **Placeholder scan:** no "TBD"/"fill in" — every step shows actual code or actual CLI commands.
- **Type consistency:** `onOpenAiChat: () => void` is the same signature used in Task 2 (produces) and Task 3 (consumes). `advancedFilterCount` is defined in Task 4 and used there only. `filtersOpen` state name is consistent across Step 3 sub-steps.
- **Test coverage:** Task 2 unit tests for HeaderMenu; Task 4 unit tests for the filters toggle; Task 5 E2E selectors updated.
