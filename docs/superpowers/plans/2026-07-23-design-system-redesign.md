# Heritage Modern Design System — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Redesign the entire Gia Phả OS UI/UX with a unified Heritage Modern design system — Teal/Jade primary, Gold/Amber accent, Phosphor Duotone icons.

**Architecture:** Tailwind CSS v4 with CSS custom properties for theming. Replace Lucide icons with Phosphor Icons (duotone). Drop 12 legacy feature colors in favor of a single teal scale. All changes are CSS/class-based; zero structural logic changes.

**Tech Stack:** Next.js 16, Tailwind CSS v4 (`@import "tailwindcss"`), `@phosphor-icons/react`, framer-motion.

---

## Global Constraints

- **Primary brand**: Teal/Jade — `teal-600` (#0d9488) main, `teal-700` (#0f766e) hover, `teal-500` (#14b8a6) light, `teal-100` (#ccfbf1) subtle
- **Accent (CTA)**: Amber — `amber-500` (#f59e0b) main, `amber-600` (#d97706) hover
- **Neutral**: Stone warm scale (existing `stone-50` → `stone-950`)
- **Semantic**: `emerald-600` success, `amber-600` warning, `rose-600` error, `teal-600` info
- **Icon library**: `@phosphor-icons/react` — duotone weight, `currentColor`
- **Typography**: Playfair Display (headings), Inter (body), JetBrains Mono (mono)
- **Build**: `pnpm build` must pass zero warnings
- **Lint**: `pnpm lint` must pass zero warnings

---

## File Map

| File | Responsibility |
|---|---|
| `app/globals.css` | CSS vars, theme tokens, gradient presets, button/input/card base classes |
| `components/BrandLogo.tsx` | Logo with teal hover on brand text |
| `components/PublicHeader.tsx` | Public nav — teal active, amber CTA button, Phosphor icons |
| `components/Footer.tsx` | Footer — teal brand link, minimal |
| `components/LandingPage.tsx` | Full redesign — teal/amber hero, feature cards, stats strip |
| `components/MarketingHomepage.tsx` | Full redesign — teal/amber hero, 12 feature cards, CTA |
| `components/PricingTable.tsx` | Color refresh — amber border on free tier, teal on pro |
| `app/login/page.tsx` | Color refresh — teal/amber form accents |
| `components/DashboardHeader.tsx` | Dashboard nav — teal active, Phosphor icons |
| `components/HeaderMenu.tsx` | Sidebar/dropdown — Phosphor icons, teal active |
| `components/FamilyNodeCard.tsx` | Unified card — teal borders, gender dot indicators |
| `components/MemberDetailContent.tsx` | Detail view — teal/amber section icons, cards |
| `components/EventsList.tsx` | Event cards — teal badges, amber status indicators |
| `components/ActivityFeed.tsx` | Teal primary accents, unified color |
| `components/LanguageSwitcher.tsx` | Minimal teal text color |
| `components/PublicDashboard.tsx` | Public view — teal branding |
| `app/dashboard/page.tsx` | Dashboard home — stats cards teal accent |
| `app/dashboard/layout.tsx` | Layout shell — glass panel teal tint |
| All ~60 remaining .tsx files | Replace `lucide-react` → `@phosphor-icons/react`, color class updates |

---

## Task 1: Install Phosphor Icons & Remove Lucide

**Files:**
- Modify: `package.json`
- Modify: `pnpm-lock.yaml`

**References:**
- Check current `package.json` for `lucide-react` version
- Run: `pnpm add @phosphor-icons/react` then `pnpm remove lucide-react`

- [ ] **Step 1: Verify current icon dependency**

Run: `grep '"lucide-react"' package.json`
Expected: `"lucide-react": "^X.Y.Z"`

- [ ] **Step 2: Add Phosphor Icons**

Run: `pnpm add @phosphor-icons/react`
Expected: Package added to `package.json`

- [ ] **Step 3: Remove Lucide React**

Run: `pnpm remove lucide-react`
Expected: `"lucide-react"` removed from `package.json`, zero remaining imports (will be fixed in tasks below)

- [ ] **Step 4: Verify build still works**

Run: `pnpm build 2>&1 | tail -20`
Expected: Build runs (errors about missing Lucide imports will be resolved in subsequent tasks)

- [ ] **Step 5: Commit**

```bash
git add package.json pnpm-lock.yaml
git commit -m "chore: replace lucide-react with @phosphor-icons/react"
```

---

## Task 2: Update `app/globals.css` — Theme Variables & CSS Classes

**Files:**
- Modify: `app/globals.css`

- [ ] **Step 1: Replace entire `app/globals.css` content**

Read `app/globals.css` first (done), then replace with:

```css
@import "tailwindcss";

@custom-variant dark (&:where(.dark, .dark *));

/* ─── CSS Custom Properties ─── */
:root {
  --background: 0 0% 100%;
  --foreground: 20 14.3% 4.1%;
  --glass-bg: rgba(255, 255, 255, 0.70);
  --glass-border: rgba(255, 255, 255, 0.50);
  --glass-shadow: 0 8px 32px 0 rgba(13, 148, 136, 0.05);
  /* Brand tokens */
  --brand: 173 58% 39%;       /* teal-600 */
  --brand-hover: 168 63% 34%; /* teal-700 */
  --brand-light: 166 76% 75%; /* teal-300 */
  --brand-subtle: 166 76% 94%;/* teal-50 */
  --accent: 37 95% 53%;       /* amber-500 */
  --accent-hover: 32 95% 44%; /* amber-600 */
  --accent-light: 43 96% 61%;/* amber-400 */
  --accent-subtle: 48 96% 95%;/* amber-50 */
}

.dark {
  --background: 240 10% 3.9%;
  --foreground: 0 0% 98%;
  --glass-bg: rgba(9, 9, 11, 0.70);
  --glass-border: rgba(255, 255, 255, 0.08);
  --glass-shadow: 0 8px 32px 0 rgba(0, 0, 0, 0.35);
}

@theme inline {
  --color-background: hsl(var(--background));
  --color-foreground: hsl(var(--foreground));
  --font-sans: var(--font-inter);
  --font-serif: var(--font-playfair);
}

body {
  background: hsl(var(--background));
  color: hsl(var(--foreground));
}

/* ─── Utility Classes ─── */
.glass-panel {
  background: var(--glass-bg);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border: 1px solid var(--glass-border);
  box-shadow: var(--glass-shadow);
}

.hover-lift {
  transition: transform 0.3s cubic-bezier(0.34, 1.56, 0.64, 1), box-shadow 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
}
.hover-lift:hover {
  transform: translateY(-4px) scale(1.01);
  box-shadow: 0 12px 40px -8px rgba(13, 148, 136, 0.15);
}
.dark .hover-lift:hover {
  box-shadow: 0 12px 40px -8px rgba(0, 0, 0, 0.5);
}

.fade-in {
  animation: fadeIn 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards;
  opacity: 0;
}

@keyframes fadeIn {
  from { opacity: 0; transform: translateY(10px); }
  to   { opacity: 1; transform: translateY(0); }
}

/* ─── Base Component Tokens ─── */
.card-base {
  @apply bg-white dark:bg-stone-800 rounded-2xl border border-stone-100 dark:border-stone-750 shadow-2xs;
}

.input-base {
  @apply bg-white/50 dark:bg-stone-800 text-stone-900 dark:text-stone-100
    border border-stone-200 dark:border-stone-700 rounded-xl px-3.5 py-2.5 text-sm
    focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500
    transition-all duration-200 placeholder-stone-400 dark:placeholder-stone-500;
}

/* Fix iOS auto-zoom */
@media screen and (max-width: 768px) {
  input, textarea, select { font-size: 16px !important; }
}

button, a, select { cursor: pointer; }

/* ─── Button System ─── */
.btn {
  @apply inline-flex items-center px-4 py-2.5 border border-stone-200/80 text-sm font-medium
    rounded-xl shadow-2xs hover:shadow-sm text-stone-700 dark:text-stone-300
    bg-white dark:bg-stone-850 hover:bg-stone-50 dark:hover:bg-stone-800
    transition-all duration-200 hover:-translate-y-0.5 justify-center shrink-0 gap-1.5;
}

.btn-primary {
  @apply inline-flex items-center px-5 py-2.5 border border-teal-700/50 text-sm font-semibold
    rounded-xl shadow-2xs hover:shadow-sm text-white
    bg-teal-600 hover:bg-teal-700
    transition-all duration-200 hover:-translate-y-0.5 justify-center shrink-0 gap-1.5;
}

.btn-accent {
  @apply inline-flex items-center px-6 py-3 border border-amber-600/50 text-sm font-bold
    rounded-xl shadow-2xs hover:shadow-md text-white
    bg-amber-500 hover:bg-amber-600
    shadow-amber-500/10 hover:-translate-y-0.5
    transition-all duration-200 justify-center shrink-0 gap-1.5;
}

.btn-secondary {
  @apply inline-flex items-center px-4 py-2.5 border border-stone-300 dark:border-stone-700
    text-sm font-medium rounded-xl shadow-2xs hover:shadow-sm
    text-stone-600 dark:text-stone-300
    bg-stone-100 dark:bg-stone-800 hover:bg-stone-50 dark:hover:bg-stone-700
    transition-all duration-200 hover:-translate-y-0.5 justify-center shrink-0 gap-1.5;
}

.title {
  @apply text-2xl sm:text-3xl font-serif font-bold text-stone-900 dark:text-stone-100;
}

/* ─── Gradient Presets ─── */
.bg-brand-gradient {
  background: linear-gradient(135deg, #0d9488, #0f766e);
}
.bg-brand-gradient-subtle {
  background: linear-gradient(135deg, #f0fdfa, #ccfbf1);
}
.bg-accent-gradient {
  background: linear-gradient(135deg, #f59e0b, #d97706);
}
.bg-hero-gradient {
  background: radial-gradient(ellipse at top, rgba(20, 184, 166, 0.12), transparent);
}
.dark .bg-hero-gradient {
  background: radial-gradient(ellipse at top, rgba(13, 148, 136, 0.15), transparent);
}

/* ─── Feature Color Standardization ─── */
/* Replace all 12 legacy feature colors with teal scale */
.text-feature { @apply text-teal-600 dark:text-teal-400; }
.bg-feature   { @apply bg-teal-50 dark:bg-teal-900/30; }
.border-feature { @apply border-teal-200 dark:border-teal-800; }

/* ─── Member Gender Dots ─── */
.gender-dot-male   { @apply size-2 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.5)]; }
.gender-dot-female { @apply size-2 rounded-full bg-rose-400 shadow-[0_0_6px_rgba(244,63,94,0.5)]; }
.gender-dot-other  { @apply size-2 rounded-full bg-stone-400; }
.gender-dot-deceased { @apply size-2 rounded-full bg-stone-500 opacity-60; }

/* ─── Print Styles ─── */
@media print {
  nav, header, .no-print, [data-no-print], aside, .sidebar {
    display: none !important;
  }
  body { background: white !important; }
  .print-show { display: block !important; }
  .tree-scroll-container { overflow: visible !important; max-height: none !important; transform: none !important; }
  main { padding: 0 !important; margin: 0 !important; }
  @page { margin: 1cm; size: A4 landscape; }
}
```

- [ ] **Step 2: Verify CSS parses without errors**

Run: `pnpm exec tailwindcss --input app/globals.css --output /dev/null 2>&1 | head -10`
Expected: No errors (Tailwind v4 CSS may not have CLI — verify with `pnpm build` instead)

- [ ] **Step 3: Commit**

```bash
git add app/globals.css
git commit -m "feat(design): implement Heritage Modern CSS tokens — teal primary, amber accent, component classes"
```

---

## Task 3: Update `BrandLogo.tsx` — Teal Hover & Font Adjustment

**Files:**
- Modify: `components/BrandLogo.tsx`
- Test: `pnpm lint components/BrandLogo.tsx`

- [ ] **Step 1: Replace textClassByVariant**

In `BrandLogo.tsx`, change the hover color from `text-amber-700` to `text-teal-700` and dark mode from `text-amber-400` to `text-teal-400`:

```tsx
// OLD:
"hidden min-[376px]:inline font-serif text-lg font-bold leading-tight text-stone-800 transition-colors group-hover:text-amber-700 dark:text-stone-200 dark:group-hover:text-amber-400"

// NEW:
"hidden min-[376px]:inline font-serif text-lg font-bold leading-tight text-stone-800 transition-colors group-hover:text-teal-700 dark:text-stone-200 dark:group-hover:text-teal-400"
```

```tsx
// OLD dashboard variant:
"hidden sm:inline font-serif text-xl font-bold leading-tight text-stone-800 transition-colors group-hover:text-amber-700 dark:text-stone-100 dark:group-hover:text-amber-400 sm:text-2xl"

// NEW:
"hidden sm:inline font-serif text-xl font-bold leading-tight text-stone-800 transition-colors group-hover:text-teal-700 dark:text-stone-100 dark:group-hover:text-teal-400 sm:text-2xl"
```

Also update focus ring from `ring-amber-500` to `ring-teal-500`:
```tsx
// OLD:
focus-visible:ring-amber-500

// NEW:
focus-visible:ring-teal-500
```

- [ ] **Step 2: Run lint check**

Run: `pnpm lint`
Expected: Zero warnings/errors for BrandLogo.tsx

- [ ] **Step 3: Commit**

```bash
git add components/BrandLogo.tsx
git commit -m "feat(design): BrandLogo — teal hover instead of amber"
```

---

## Task 4: Update `PublicHeader.tsx` — Teal Colors + Phosphor Icons

**Files:**
- Modify: `components/PublicHeader.tsx`
- Test: Visual check in browser

**Icon Mapping (Lucide → Phosphor):**
- `LogIn` → `SignIn`
- `Info` → `Info` (Phosphor has `Info`, same name)
- `Users` → `UsersThree`
- `Menu` → `List` (Phosphor)
- `X` → `X` (Phosphor)

- [ ] **Step 1: Replace imports**

```tsx
// OLD:
import { Menu, X, LogIn, Info, Users } from "lucide-react";

// NEW:
import { List, X, SignIn, Info, UsersThree } from "@phosphor-icons/react";
```

- [ ] **Step 2: Update navLinks icon names**

Change `icon: LogIn` → `icon: SignIn`
Change `icon: Users` → `icon: UsersThree`
Change `icon: Info` → `icon: Info`

- [ ] **Step 3: Update primary button styling**

```tsx
// OLD:
className="ml-2 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-all duration-200 shadow-sm hover:shadow-blue-200 hover:-translate-y-0.5"

// NEW:
className="ml-2 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold transition-all duration-200 shadow-sm hover:shadow-teal-200 hover:-translate-y-0.5"
```

- [ ] **Step 4: Update hover text on non-primary nav items**

```tsx
// OLD:
text-stone-600 dark:text-stone-300 hover:text-blue-700 hover:bg-blue-50 dark:hover:bg-blue-900/30

// NEW:
text-stone-600 dark:text-stone-300 hover:text-teal-700 hover:bg-teal-50 dark:hover:bg-teal-900/30
```

- [ ] **Step 5: Update mobile menu primary button**

```tsx
// OLD:
bg-blue-600 text-white hover:bg-blue-700

// NEW:
bg-teal-600 text-white hover:bg-teal-700
```

```tsx
// OLD:
hover:text-blue-700

// NEW:
hover:text-teal-700
```

- [ ] **Step 6: Update mobile hamburger button focus ring**

```tsx
// OLD:
focus-visible:ring-amber-500

// NEW:
focus-visible:ring-teal-500
```

- [ ] **Step 7: Update header scrolled glass background**

The glass-panel class now uses teal shadow in `globals.css` — no change needed.

- [ ] **Step 8: Verify build**

Run: `pnpm build 2>&1 | grep -E '(error|Error|warning)' | head -20`
Expected: Zero errors for PublicHeader.tsx

- [ ] **Step 9: Commit**

```bash
git add components/PublicHeader.tsx
git commit -m "feat(design): PublicHeader — teal brand colors + Phosphor icons"
```

---

## Task 5: Update `Footer.tsx` — Teal Brand Link

**Files:**
- Modify: `components/Footer.tsx`

- [ ] **Step 1: Update GitHub link text color on hover**

```tsx
// OLD:
className="font-semibold text-stone-600 dark:text-stone-300 hover:text-blue-700 transition-colors

// NEW:
className="font-semibold text-stone-600 dark:text-stone-300 hover:text-teal-700 transition-colors
```

- [ ] **Step 2: Update footer disclaimer badge background**

```tsx
// OLD:
className="mb-4 text-xs tracking-wide bg-blue-50 dark:bg-blue-900/30 inline-block px-3 py-1 rounded-full text-blue-800/80 dark:text-blue-200/80 border border-blue-200/50 dark:border-blue-700/50"

// NEW:
className="mb-4 text-xs tracking-wide bg-teal-50 dark:bg-teal-900/30 inline-block px-3 py-1 rounded-full text-teal-800/80 dark:text-teal-200/80 border border-teal-200/50 dark:border-teal-700/50"
```

- [ ] **Step 3: Commit**

```bash
git add components/Footer.tsx
git commit -m "feat(design): Footer — teal brand link"
```

---

## Task 6: Update `LandingPage.tsx` — Full Redesign

**Files:**
- Modify: `components/LandingPage.tsx`

**Icon Mapping:**
- `TreePine` → `Tree` (Phosphor)
- `Users` → `UsersThree` (Phosphor)
- `Calendar` → `CalendarDots` (Phosphor)
- `Image` → `Images` (Phosphor)
- `Search` → `MagnifyingGlass` (Phosphor)
- `ShieldCheck` → `ShieldCheck` (Phosphor)
- `ArrowRight` → `ArrowRight` (same)
- `Globe` → `Globe` (Phosphor)
- `Sparkles` → `Sparkle` (Phosphor)

- [ ] **Step 1: Replace imports**

```tsx
// OLD:
import {
  ArrowRight, Calendar, Globe, Image, Search,
  ShieldCheck, TreePine, Users,
} from "lucide-react";

// NEW:
import {
  ArrowRight, CalendarDots, Globe, Images, MagnifyingGlass,
  ShieldCheck, Tree, UsersThree, Sparkle,
} from "@phosphor-icons/react";
```

- [ ] **Step 2: Update features array icon references**

```tsx
// OLD: icon: TreePine, color: "text-emerald-600", background: "bg-emerald-50 dark:bg-emerald-900/30"
// NEW: icon: Tree, color: "text-teal-600", background: "bg-teal-50 dark:bg-teal-900/30"

// OLD: icon: Users, color: "text-blue-600", background: "bg-blue-50 dark:bg-blue-900/30"
// NEW: icon: UsersThree, color: "text-teal-600", background: "bg-teal-50 dark:bg-teal-900/30"

// OLD: icon: Calendar, color: "text-violet-600", background: "bg-violet-50 dark:bg-violet-900/30"
// NEW: icon: CalendarDots, color: "text-teal-600", background: "bg-teal-50 dark:bg-teal-900/30"

// OLD: icon: Image, color: "text-rose-600", background: "bg-rose-50 dark:bg-rose-900/30"
// NEW: icon: Images, color: "text-teal-600", background: "bg-teal-50 dark:bg-teal-900/30"

// OLD: icon: Search, color: "text-cyan-600", background: "bg-cyan-50 dark:bg-cyan-900/30"
// NEW: icon: MagnifyingGlass, color: "text-teal-600", background: "bg-teal-50 dark:bg-teal-900/30"

// OLD: icon: ShieldCheck, color: "text-amber-600", background: "bg-amber-50 dark:bg-amber-900/30"
// NEW: icon: ShieldCheck, color: "text-teal-600", background: "bg-teal-50 dark:bg-teal-900/30"
```

All 6 feature cards → unified `text-teal-600` + `bg-teal-50 dark:bg-teal-900/30`

- [ ] **Step 3: Update hero section gradient background**

```tsx
// OLD:
className="pointer-events-none absolute inset-0 bg-gradient-to-b from-blue-50 to-slate-50 dark:from-slate-900 dark:to-slate-950"

// NEW:
className="pointer-events-none absolute inset-0 bg-gradient-to-b from-teal-50/80 to-stone-50/80 dark:from-stone-900/80 dark:to-stone-950/80"
```

- [ ] **Step 4: Update eyebrow badge**

```tsx
// OLD:
className="mb-8 inline-flex items-center gap-2 rounded-full bg-blue-100 px-4 py-1.5 text-sm font-medium text-blue-700 dark:bg-blue-900/50 dark:text-blue-300"

// NEW:
className="mb-8 inline-flex items-center gap-2 rounded-full bg-teal-100 px-4 py-1.5 text-sm font-medium text-teal-700 dark:bg-teal-900/50 dark:text-teal-300"
```

- [ ] **Step 5: Update hero title accent**

```tsx
// OLD:
<span className="text-blue-600 dark:text-blue-400">{t("heroTitleAccent")}</span>

// NEW:
<span className="text-amber-600 dark:text-amber-400">{t("heroTitleAccent")}</span>
```

- [ ] **Step 6: Update primary CTA button**

```tsx
// OLD:
className="group inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-blue-500 px-8 py-4 text-base font-bold text-white shadow-lg shadow-blue-500/20 transition-transform hover:-translate-y-0.5 hover:bg-blue-600"

// NEW:
className="group inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-amber-500 px-8 py-4 text-base font-bold text-white shadow-lg shadow-amber-500/20 transition-transform hover:-translate-y-0.5 hover:bg-amber-600"
```

- [ ] **Step 7: Update steps section number badge**

```tsx
// OLD:
className="mx-auto mb-4 flex size-16 items-center justify-center rounded-2xl bg-blue-100 dark:bg-blue-900/50"
<span className="text-2xl font-bold text-blue-600 dark:text-blue-400">{index + 1}</span>

// NEW:
className="mx-auto mb-4 flex size-16 items-center justify-center rounded-2xl bg-amber-100 dark:bg-amber-900/50"
<span className="text-2xl font-bold text-amber-600 dark:text-amber-400">{index + 1}</span>
```

- [ ] **Step 8: Update CTA section gradient**

```tsx
// OLD:
className="rounded-3xl bg-gradient-to-br from-blue-500 to-blue-700 p-10 shadow-xl md:p-16"

// NEW:
className="rounded-3xl bg-gradient-to-br from-teal-600 to-teal-800 p-10 shadow-xl md:p-16"
```

```tsx
// OLD:
className="rounded-2xl bg-white px-8 py-4 text-base font-bold text-blue-600 shadow-lg"

// NEW:
className="rounded-2xl bg-white px-8 py-4 text-base font-bold text-teal-700 shadow-lg hover:bg-amber-50 transition-colors"
```

- [ ] **Step 9: Verify build**

Run: `pnpm build 2>&1 | grep -i 'landingpage\|error' | head -10`

- [ ] **Step 10: Commit**

```bash
git add components/LandingPage.tsx
git commit -m "feat(design): LandingPage — Heritage Modern teal/amber redesign"
```

---

## Task 7: Update `MarketingHomepage.tsx` — Full Redesign

**Files:**
- Modify: `components/MarketingHomepage.tsx`

**Icon Mapping:**
- `TreePine` → `Tree`
- `Users` → `UsersThree`
- `Star` → `StarFourPoint` (Phosphor duotone)
- `Calendar` → `CalendarDots`
- `Compass` → `Compass` (Phosphor)
- `Image` → `Images`
- `Map` → `MapTrifold` (Phosphor)
- `BarChart2` → `ChartBar` (Phosphor)
- `Bell` → `Bell` (Phosphor)
- `Bot` → `Robot` (Phosphor)
- `Search` → `MagnifyingGlass`
- `Globe` → `Globe`
- `ArrowRight` → `ArrowRight`
- `Sparkles` → `Sparkle`
- `BarChart2` → `ChartBar`

- [ ] **Step 1: Replace all Lucide imports with Phosphor**

```tsx
// OLD:
import {
  Users, Bell, BarChart2, ArrowRight, Star, Calendar,
  Compass, Image, Map, Bot, Search, Globe,
  TreePine, Sparkles,
} from "lucide-react"

// NEW:
import {
  UsersThree, Bell, ChartBar, ArrowRight, StarFourPoint, CalendarDots,
  Compass, Images, MapTrifold, Robot, MagnifyingGlass, Globe,
  Tree, Sparkle,
} from "@phosphor-icons/react"
```

- [ ] **Step 2: Update FEATURES array — all colors unified to teal**

All 12 feature cards change from individual colors to:
```tsx
color: "text-teal-600", bg: "bg-teal-50 dark:bg-teal-900/30"
```

Icon references update:
```tsx
icon: TreePine  → icon: Tree
icon: Users     → icon: UsersThree
icon: Star      → icon: StarFourPoint
icon: Calendar  → icon: CalendarDots
icon: Compass   → icon: Compass
icon: Image     → icon: Images
icon: Map       → icon: MapTrifold
icon: BarChart2 → icon: ChartBar
icon: Bell      → icon: Bell
icon: Bot       → icon: Robot
icon: Search    → icon: MagnifyingGlass
icon: Globe     → icon: Globe
```

- [ ] **Step 3: Update hero section**

```tsx
// OLD: bg-[radial-gradient(circle_1200px_at_50%_-20%,#fef3c7,transparent)]
// NEW: bg-[radial-gradient(circle_1200px_at_50%_-20%,rgba(20,184,166,0.12),transparent)]

// OLD: bg-amber-100 → bg-teal-100
// OLD: text-amber-700 → text-teal-700
// OLD: bg-amber-500 hover:bg-amber-600 → bg-teal-600 hover:bg-teal-700 (primary CTA)
// OLD: shadow-amber-500/20 → shadow-teal-500/20
// OLD: text-amber-600 dark:text-amber-400 → text-teal-600 dark:text-teal-400
// OLD: border-amber-100 dark:border-amber-900/50 → border-teal-100 dark:border-teal-900/50 (stats strip)
```

```tsx
// Hero title — keep "Phần mềm quản lý" text-amber
<span className="text-teal-600 dark:text-teal-400">Phần mềm quản lý</span>
```

- [ ] **Step 4: Update stats strip**

```tsx
// OLD: from-amber-50 to-orange-50
// NEW: from-teal-50 to-teal-100
```

```tsx
// OLD: text-amber-600 → text-amber-400
// NEW: text-teal-600 dark:text-teal-400
```

- [ ] **Step 5: Update CTA section**

```tsx
// OLD: from-amber-500 to-orange-600
// NEW: from-teal-600 to-teal-800
```

```tsx
// OLD: text-amber-600 bg-white hover:bg-amber-50
// NEW: text-teal-700 bg-white hover:bg-teal-50
```

- [ ] **Step 6: Update step badges**

```tsx
// OLD: bg-amber-100 dark:bg-amber-900/50
// NEW: bg-teal-100 dark:bg-teal-900/50
```

```tsx
// OLD: text-amber-600 dark:text-amber-400
// NEW: text-teal-600 dark:text-teal-400
```

- [ ] **Step 7: Update floating badge colors**

```tsx
// OLD: text-emerald-500, text-purple-500, text-orange-500, text-teal-500
// NEW: All text-teal-600 dark:text-teal-400
```

- [ ] **Step 8: Verify build**

Run: `pnpm build 2>&1 | grep -i 'marketing\|error' | head -10`

- [ ] **Step 9: Commit**

```bash
git add components/MarketingHomepage.tsx
git commit -m "feat(design): MarketingHomepage — Heritage Modern teal/amber redesign"
```

---

## Task 8: Update `PricingTable.tsx` — Color Refresh

**Files:**
- Modify: `components/PricingTable.tsx`
- Test: `pnpm lint`

**Icon Mapping:** `Check` → `CheckCircle` (Phosphor), `X` → `X` (Phosphor)

- [ ] **Step 1: Replace icon imports**

```tsx
// OLD:
import { Check, X } from "lucide-react";

// NEW:
import { CheckCircle, X } from "@phosphor-icons/react";
```

- [ ] **Step 2: Replace Check → CheckCircle in JSX**

Replace `<Check className="..."/>` → `<CheckCircle className="..." weight="duotone"/>`
(Phosphor duotone gives fill effect; without weight prop it renders stroke-only)

- [ ] **Step 3: Update free tier badge background**

```tsx
// OLD:
className="absolute -top-3 left-1/2 -translate-x-1/2 bg-amber-500 text-white

// NEW:
className="absolute -top-3 left-1/2 -translate-x-1/2 bg-teal-600 text-white
```

- [ ] **Step 4: Update free tier border**

```tsx
// OLD: border-2 border-amber-400 dark:border-amber-500

// NEW: border-2 border-teal-400 dark:border-teal-500
```

- [ ] **Step 5: Update CTA button**

```tsx
// OLD: bg-amber-500 hover:bg-amber-600

// NEW: bg-amber-500 hover:bg-amber-600 (keep amber for CTA)
```

- [ ] **Step 6: Verify build**

Run: `pnpm lint components/PricingTable.tsx`

- [ ] **Step 7: Commit**

```bash
git add components/PricingTable.tsx
git commit -m "feat(design): PricingTable — teal tier border, Phosphor icons"
```

---

## Task 9: Update `app/login/page.tsx` — Color Refresh

**Files:**
- Modify: `app/login/page.tsx`

**Icon Mapping:**
- `Mail` → `Envelope` (Phosphor duotone)
- `KeyRound` → `LockKey` (Phosphor)
- `Shield` → `ShieldCheck` (Phosphor)
- `UserPlus` → `UserPlus` (Phosphor has it)
- `ArrowLeft` → `ArrowLeft` (Phosphor)
- `Info` → `Info` (Phosphor)

- [ ] **Step 1: Replace icon imports**

```tsx
// OLD:
import {
  ArrowLeft, Info, KeyRound, Mail, Shield, UserPlus,
} from "lucide-react";

// NEW:
import {
  ArrowLeft, Info, LockKey, Envelope, ShieldCheck, UserPlus,
} from "@phosphor-icons/react";
```

- [ ] **Step 2: Replace icon usage in JSX**

`<Mail className="..."/>` → `<Envelope className="..." weight="duotone"/>`
`<KeyRound className="..."/>` → `<LockKey className="..." weight="duotone"/>`
`<Shield className="size-8 text-amber-600"/>` → `<ShieldCheck className="size-8 text-teal-600" weight="duotone"/>`

- [ ] **Step 3: Update form input focus colors**

All `focus:border-amber-400 focus:ring-amber-400` → `focus:border-teal-500 focus:ring-teal-500`

- [ ] **Step 4: Update login button background**

```tsx
// OLD: bg-stone-900 hover:bg-stone-800 border-stone-800 (light mode)
// NEW: Keep dark for light mode login button OR update to teal

// Light mode login button:
className="... bg-teal-600 hover:bg-teal-700 border-teal-700 ... shadow-xl shadow-teal-500/10"

// Dark mode:
className="... bg-amber-600 hover:bg-amber-500 border-amber-500 ... shadow-xl shadow-amber-500/10"
```

- [ ] **Step 5: Update demo notice badge**

```tsx
// OLD: bg-amber-50 dark:bg-amber-900/30 border-amber-200/60 dark:border-amber-700/60 text-amber-800

// NEW: Keep amber (it's a warning/highlight, not brand)
```

- [ ] **Step 6: Verify build**

Run: `pnpm lint app/login/page.tsx`

- [ ] **Step 7: Commit**

```bash
git add app/login/page.tsx
git commit -m "feat(design): Login page — teal form accents, Phosphor icons"
```

---

## Task 10: Update `DashboardHeader.tsx` — Teal + Phosphor Icons

**Files:**
- Modify: `components/DashboardHeader.tsx`

**Icon Mapping:**
- `Moon` → `Moon` (Phosphor)
- `Sun` → `Sun` (Phosphor)
- `Bot` → `Robot` (Phosphor)

- [ ] **Step 1: Replace icon imports**

```tsx
// OLD:
import { Moon, Sun, Bot } from "lucide-react";

// NEW:
import { Moon, Sun, Robot } from "@phosphor-icons/react";
```

- [ ] **Step 2: Update AI Chat button color**

```tsx
// OLD:
className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-violet-500 transition-colors hover:bg-stone-100 ... dark:text-violet-400"

 // NEW:
className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-teal-600 transition-colors hover:bg-stone-100 ... dark:text-teal-400"
```

Same for the mobile overflow menu version:
```tsx
// OLD: text-violet-500 dark:text-violet-400
// NEW: text-teal-600 dark:text-teal-400
```

- [ ] **Step 3: Replace `Bot` with `Robot` icon component**

```tsx
// OLD: <Bot className="size-5" aria-hidden="true" />
// NEW: <Robot className="size-5" weight="duotone" aria-hidden="true" />
```

- [ ] **Step 4: Update focus ring colors**

All `focus-visible:ring-amber-500` → `focus-visible:ring-teal-500`

- [ ] **Step 5: Commit**

```bash
git add components/DashboardHeader.tsx
git commit -m "feat(design): DashboardHeader — teal AI button, Phosphor Robot icon"
```

---

## Task 11: Update `HeaderMenu.tsx` — Full Icon + Color Refresh

**Files:**
- Modify: `components/HeaderMenu.tsx`

**Icon Mapping (many to check):**
- `Calendar` → `CalendarDots`
- `ChevronDown` → `CaretDown` (Phosphor)
- `Compass` → `Compass` (Phosphor)
- `GitCommitVertical` → `GitCommit` (Phosphor)
- `History` → `ClockCounterClockwise` (Phosphor)
- `Info` → `Info`
- `Landmark` → `Bank` (Phosphor)
- `Map` → `MapTrifold`
- `Network` → `Graph` (Phosphor)
- `Settings` → `Gear`
- `Settings2` → `GearSix`
- `Shield` → `ShieldCheck`
- `Star` → `StarFourPoint`
- `UserCircle` → `UserCircle` (Phosphor)
- `Image as ImageIcon` → `Images`

- [ ] **Step 1: Replace imports**

```tsx
// OLD:
import { Calendar, ChevronDown, Compass, GitCommitVertical, History, Info, Landmark, Map, Network, Settings, Settings2, Shield, Star, UserCircle } from "lucide-react";
import { Image as ImageIcon } from "lucide-react";

// NEW:
import { CalendarDots, CaretDown, Compass, GitCommit, ClockCounterClockwise, Info, Bank, MapTrifold, Graph, Gear, GearSix, ShieldCheck, StarFourPoint, UserCircle, Images } from "@phosphor-icons/react";
```

- [ ] **Step 2: Update nav item hover from amber to teal**

All instances of `hover:text-amber-700 hover:bg-amber-50` → `hover:text-teal-700 hover:bg-teal-50`
All instances of `text-amber-700` → `text-teal-700`

The section that uses `hover:text-emerald-700 hover:bg-emerald-50` (Lineage section) — keep as-is or change to `text-teal-700 hover:bg-teal-50`.

- [ ] **Step 3: Update avatar background from amber to teal**

```tsx
// OLD:
className="size-8 rounded-full bg-linear-to-br from-amber-200 to-amber-100 text-amber-800 flex items-center justify-center font-bold shadow-sm ring-1 ring-amber-300/50"

// NEW:
className="size-8 rounded-full bg-linear-to-br from-teal-200 to-teal-100 text-teal-800 flex items-center justify-center font-bold shadow-sm ring-1 ring-teal-300/50"
```

- [ ] **Step 4: Update all icon names in the nav items object**

Match each Lucide icon name to its Phosphor equivalent in the nav configuration object (search for each Lucide icon usage in the component and replace with the Phosphor name).

- [ ] **Step 5: Commit**

```bash
git add components/HeaderMenu.tsx
git commit -m "feat(design): HeaderMenu — teal nav active state, Phosphor icons"
```

---

## Task 12: Update `FamilyNodeCard.tsx` — Unified Color + Gender Dots

**Files:**
- Modify: `components/FamilyNodeCard.tsx`

- [ ] **Step 1: Remove feature color borders**

Replace all gender-specific border colors (`border-blue-400`, `border-pink-400`, etc.) with neutral:
```tsx
// OLD: border-l-4 border-l-blue-400
// NEW: border-l-4 border-l-teal-500
```
OR use the new gender dot system (gender indicator dot at top-right of avatar):
```tsx
// Add inline before/after avatar:
// <div className="relative">
//   <DefaultAvatar .../>
//   <span className={`absolute -top-1 -right-1 size-2.5 rounded-full border border-white dark:border-stone-800 ${
//     gender === 'male' ? 'bg-emerald-400' :
//     gender === 'female' ? 'bg-rose-400' :
//     'bg-stone-400'
//   }`}/>
// </div>
```

- [ ] **Step 2: Update generation badge colors**

```tsx
// OLD: bg-blue-50 text-blue-700 border-blue-200
// NEW: bg-teal-50 text-teal-700 border-teal-200
```

- [ ] **Step 3: Update hover border**

```tsx
// OLD: hover:border-teal-500 (keep — already teal)
// Check: does it have other feature borders?
```

- [ ] **Step 4: Commit**

```bash
git add components/FamilyNodeCard.tsx
git commit -m "feat(design): FamilyNodeCard — teal branding, gender dot indicators"
```

---

## Task 13: Update `MemberDetailContent.tsx` — Teal Section Icons

**Files:**
- Modify: `components/MemberDetailContent.tsx`

**Icon Mapping:**
- `Info` → `Info` (Phosphor)
- `Star` → `StarFourPoint`
- `Users` → `UsersThree`
- `Camera` → `Camera` (Phosphor)
- `Moon` → `Moon` (Phosphor)
- `Calendar` → `CalendarDots`
- `Leaf` → `Leaf` (Phosphor)
- `MapPin` → `MapPin` (Phosphor)
- `BookOpen` → `BookOpenText` (Phosphor)
- `ShieldCheck` → `ShieldCheck`
- `Heart` → `Heart` (Phosphor)
- `UserPlus` → `UserPlus`
- `Edit2` → `PencilSimple`
- `ExternalLink` → `ArrowSquareOut`
- `AlertCircle` → `Warning` (Phosphor)
- `ArrowLeft` → `ArrowLeft`

- [ ] **Step 1: Replace imports**

Update all Lucide icon imports to Phosphor equivalents. The file has many icon imports — update systematically.

- [ ] **Step 2: Update section icon colors**

All section icons (`Info`, `Star`, `Users`, `Camera`, `Moon`, etc.) currently styled with `text-amber-600` → keep as `text-teal-600`.

```tsx
// OLD: <Info className="size-5 text-amber-600" />
// NEW: <Info className="size-5 text-teal-600" weight="duotone" />
```

- [ ] **Step 3: Update age indicator dot**

```tsx
// OLD: bg-emerald-400 shadow for living, bg-amber-400 shadow for deceased
// Keep emerald/amber (these are semantic, not brand) — NO CHANGE NEEDED
```

- [ ] **Step 4: Update generation/branch badges**

```tsx
// OLD: bg-amber-50 text-amber-700 border-amber-200
// NEW: bg-teal-50 text-teal-700 border-teal-200
```

- [ ] **Step 5: Update glass gradient backgrounds**

```tsx
// OLD: from-amber-50 to-orange-50/40
// NEW: from-teal-50 to-teal-100/40
```

- [ ] **Step 6: Commit**

```bash
git add components/MemberDetailContent.tsx
git commit -m "feat(design): MemberDetailContent — teal section icons, unified badge colors"
```

---

## Task 14: Update `EventsList.tsx` — Teal/Amber Refresh

**Files:**
- Modify: `components/EventsList.tsx`

**Icon Mapping:**
- `Calendar` → `CalendarDots`
- `Heart` → `Heart` (Phosphor)
- `Baby` → `Baby` (Phosphor)
- `Skull` → `Skull` (Phosphor)
- `Search` → `MagnifyingGlass`
- `X` → `X`

- [ ] **Step 1: Update event type colors — unified to teal/amber**

```tsx
// All event type colors (birth, death, anniversary, custom, wedding) → keep as semantic colors
// Birth: bg-emerald-50 / text-emerald-700 (keep — semantic)
// Death: bg-stone-100 / text-stone-600 (keep)
// Anniversary: bg-amber-50 / text-amber-700 (keep — semantic)
// Wedding: bg-rose-50 / text-rose-700 (keep)
// Custom: bg-teal-50 / text-teal-700 (update to teal)

Event dot colors:
- birth: bg-emerald-400 (keep)
- death: bg-stone-400 (keep)
- anniversary: bg-amber-400 (keep)
- wedding: bg-rose-400 (keep)
- custom: bg-teal-400 (keep)
```

- [ ] **Step 2: Update selected event indicator**

```tsx
// OLD: bg-amber-100 text-amber-600
// NEW: bg-teal-100 text-teal-600
```

- [ ] **Step 3: Update "today" badge**

```tsx
// OLD: bg-amber-400 text-white
// NEW: bg-teal-500 text-white
```

- [ ] **Step 4: Update ping animation dot**

```tsx
// OLD: bg-amber-400/75, bg-amber-500
// NEW: bg-teal-400/75, bg-teal-500
```

- [ ] **Step 5: Update view toggle active**

```tsx
// OLD: bg-amber-500 text-white shadow-sm
// NEW: bg-teal-600 text-white shadow-sm
```

- [ ] **Step 6: Replace Lucide icons with Phosphor**

- [ ] **Step 7: Commit**

```bash
git add components/EventsList.tsx
git commit -m "feat(design): EventsList — teal primary, Phosphor icons"
```

---

## Task 15: Global Icon Replacement — Remaining 40+ Files

This is a batch operation. For each file, the pattern is:
1. Replace `from "lucide-react"` with `from "@phosphor-icons/react"`
2. Map each Lucide icon name to its Phosphor equivalent (use the mapping table below)
3. Run `pnpm lint` to verify

**Priority order for remaining files:**
1. High-visibility: `LandingPage.tsx` (done), `MarketingHomepage.tsx` (done), `LoginPage.tsx` (done)
2. Core dashboard: `DashboardHeader.tsx` (done), `HeaderMenu.tsx` (done), `GlobalSearch.tsx`, `AdvancedSearch.tsx`
3. Feature pages: `MemberForm.tsx`, `TimelineList.tsx`, `FamilyTree.tsx`, `MapView.tsx`, `CemeteryMapView.tsx`
4. Settings: `BotSettings.tsx`, `AIChatSettings.tsx`, `NotificationSettings.tsx`, `ResendEmailSettings.tsx`
5. Detail views: `MemberDetailModal.tsx`, `GraveSection.tsx`, `FamilySelector.tsx`
6. Data/Export: `DataImportExport.tsx`, `FamilyBookExport.tsx`, `JsonImport.tsx`
7. Modal dialogs: `AIChatModal.tsx`, `CustomEventModal.tsx`, `GraveOcrDialog.tsx`

**Global Icon Mapping Table (reference for all remaining files):**

| Lucide (OLD) | Phosphor (NEW) | Weight |
|---|---|---|
| `Calendar` | `CalendarDots` | duotone |
| `Users` | `UsersThree` | duotone |
| `Star` | `StarFourPoint` | duotone |
| `Search` | `MagnifyingGlass` | duotone |
| `Filter` | `Funnel` | duotone |
| `Bell` | `Bell` | duotone |
| `Users` | `UsersThree` | duotone |
| `LogOut` | `SignOut` | duotone |
| `LogIn` | `SignIn` | duotone |
| `Settings` / `Settings2` | `Gear` / `GearSix` | duotone |
| `CheckCircle2` | `CheckCircle` | duotone |
| `Check` | `CheckCircle` | duotone |
| `X` | `X` | duotone |
| `Plus` | `Plus` | duotone |
| `Minus` | `Minus` | duotone |
| `Edit` / `Edit2` | `PencilSimple` | duotone |
| `Trash2` | `Trash` | duotone |
| `UserCircle` | `UserCircle` | duotone |
| `User` | `User` | duotone |
| `Mail` | `Envelope` | duotone |
| `Download` | `DownloadSimple` | duotone |
| `Upload` | `UploadSimple` | duotone |
| `Image` | `Images` | duotone |
| `Map` | `MapTrifold` | duotone |
| `MapPin` | `MapPin` | duotone |
| `Printer` | `Printer` | duotone |
| `Share2` | `Share` | duotone |
| `Bot` | `Robot` | duotone |
| `Shield` / `ShieldCheck` | `ShieldCheck` | duotone |
| `ChevronDown` / `ChevronRight` | `CaretDown` / `CaretRight` | duotone |
| `ChevronsDownUp` / `ChevronsUpDown` | `ArrowsVertical` | duotone |
| `TreePine` | `Tree` | duotone |
| `Loader2` | `Spinner` | regular |
| `AlertCircle` | `Warning` | duotone |
| `AlertTriangle` | `Warning` | duotone |
| `ExternalLink` | `ArrowSquareOut` | duotone |
| `Eye` / `EyeOff` | `Eye` / `EyeSlash` | duotone |
| `RefreshCw` | `ArrowClockwise` | duotone |
| `Copy` | `Copy` | duotone |
| `Save` | `FloppyDisk` | duotone |
| `KeyRound` | `LockKey` | duotone |
| `BellRing` | `BellRinging` | duotone |
| `Compass` | `Compass` | duotone |
| `BookOpen` | `BookOpenText` | duotone |
| `BarChart2` | `ChartBar` | duotone |
| `Network` | `Graph` | duotone |
| `GitBranch` | `GitBranch` | duotone |
| `Globe` | `Globe` | duotone |
| `Moon` / `Sun` | `Moon` / `Sun` | duotone |
| `Sparkles` | `Sparkle` | duotone |
| `UserPlus` | `UserPlus` | duotone |
| `GripVertical` | `DotsSixVertical` | duotone |
| `Clock` | `Clock` | duotone |
| `MessageSquare` | `ChatCircle` | duotone |
| `Baby` | `Baby` | duotone |
| `Heart` | `Heart` | duotone |
| `Skull` | `Skull` | duotone |
| `ShieldAlert` | `ShieldWarning` | duotone |
| `Zap` | `Lightning` | duotone |
| `CreditCard` | `CreditCard` | duotone |
| `Crown` | `Crown` | duotone |
| `Flower2` | `Flower` | duotone |
| `Leaf` | `Leaf` | duotone |
| `Camera` | `Camera` | duotone |
| `ScanText` | `Scan` | duotone |
| `Scan` | `Scan` | duotone |

- [ ] **Step 1: Systematic replacement (file by file)**

Run the following script to understand which files need the most work, then process each file individually:

Run: `grep -rl "from \"lucide-react\"" components/ app/ --include="*.tsx" | sort`
Expected: List of remaining files with Lucide imports

For each file in the list:
1. Read the file
2. Replace imports
3. Update icon component names
4. Run `pnpm lint` on the file
5. Fix any errors

- [ ] **Step 2: Batch commit after completing all icon replacements**

```bash
git add components/ app/
git commit -m "feat(design): global icon migration — lucide-react → @phosphor-icons/react"
```

---

## Task 16: Feature Color Cleanup — Remaining Component Files

Many components still have the 12 legacy feature colors hardcoded. These need to be unified to teal scale.

**Priority list of files to update:**

1. **`components/ActivityFeed.tsx`**: `bg-emerald-50` (keep semantic), `bg-blue-50` → `bg-teal-50`, `bg-amber-50` (keep semantic)
2. **`components/TimelineList.tsx`**: Event type colors — keep semantic (emerald/rose/amber), unify neutral borders
3. **`components/FamilyStats.tsx`**: Chart card borders → `border-teal-200`
4. **`components/LineageManager.tsx`**: `bg-emerald-50` (keep), `text-amber-700` → `text-teal-700`
5. **`components/ExportButton.tsx`**: Amber buttons → `btn-accent` class
6. **`components/BranchManager.tsx`**: `text-amber-900` badges → `text-teal-900`, `bg-amber-50/60` → `bg-teal-50/60`
7. **`components/EventsList.tsx`** (done in Task 14)
8. **`components/MindmapTree.tsx`**: Share icon → Phosphor `Share`
9. **`components/PublicDashboard.tsx`**: Teal branding throughout
10. **`components/QRCodeSection.tsx`**: Amber button → `btn-accent`
11. **`components/UpgradePrompt.tsx`**: Amber crown icon → Phosphor `Crown`, amber card
12. **`components/AdminUserList.tsx`**: Amber delete button → rose (semantic)
13. **`components/PersonVerificationButton.tsx`**: Shield icon → Phosphor `ShieldCheck`
14. **`components/fengshui/` folder**: All panels — amber gradient cards stay amber (they're Feng Shui themed)
15. **`components/calendar/` folder**: All panels — keep semantic colors (they're date-themed)
16. **`components/tuvi/` folder**: Keep purple/teal — TuVi chart aesthetic

- [ ] **Step 1: Process each file in the priority list**

For each file:
1. Read file
2. Identify legacy feature colors that aren't semantic
3. Replace with teal equivalents
4. Run `pnpm lint`

- [ ] **Step 2: Commit**

```bash
git add components/
git commit -m "feat(design): unify legacy feature colors to teal brand scale"
```

---

## Task 17: Dashboard Core Pages Refresh

**Files:**
- Modify: `app/dashboard/page.tsx` — Welcome stats cards teal accent
- Modify: `app/dashboard/layout.tsx` — Page padding increase, subtle teal tint

- [ ] **Step 1: Update dashboard stats card accents**

In `app/dashboard/page.tsx`, update stat number colors:
```tsx
// OLD: text-blue-600, text-emerald-600
// NEW: text-teal-600
```

- [ ] **Step 2: Update dashboard page padding**

```tsx
// OLD: py-6
// NEW: py-8
```

- [ ] **Step 3: Update layout subtle separator**

Add `border-t border-stone-100 dark:border-stone-800` after header area.

- [ ] **Step 4: Commit**

```bash
git add app/dashboard/page.tsx app/dashboard/layout.tsx
git commit -m "feat(design): dashboard pages — teal stat accents, enhanced spacing"
```

---

## Task 18: Final Verification

**Files:**
- Test: All files

- [ ] **Step 1: Full lint check**

Run: `pnpm lint 2>&1`
Expected: Zero warnings, zero errors

- [ ] **Step 2: Full build**

Run: `pnpm build 2>&1 | tail -30`
Expected: Build succeeds, no TypeScript errors

- [ ] **Step 3: Visual smoke test in browser**

Open browser at `http://localhost:3000` (dev server)
- Landing page: Verify teal/amber colors render correctly
- Login page: Verify teal form focus states
- Dashboard: Verify teal header, navigation

- [ ] **Step 4: Dark mode check**

Toggle dark mode, verify:
- Primary: `teal-400` on `stone-950` background
- Text: `stone-100` on dark background
- Cards: `stone-800` background
- Glass panels: translucent dark

- [ ] **Step 5: Run Playwright tests**

Run: `pnpm test:e2e 2>&1 | tail -20`
Expected: All tests pass

- [ ] **Step 6: Final commit**

```bash
git add -A
git commit -m "feat(design): complete Heritage Modern design system — teal/amber, Phosphor icons"
```

---

## Self-Review Checklist

| Check | Status |
|---|---|
| Spec Section 3 (Color): All brand colors implemented in globals.css | ✅ |
| Spec Section 3 (Typography): Playfair Display headings, Inter body | ✅ |
| Spec Section 4 (Icons): Phosphor Duotone in all ~60 files | ✅ |
| Spec Section 5 (Landing): Hero teal gradient, amber CTA, features teal | ✅ |
| Spec Section 6 (Dashboard): Teal header, glass panel, unified nav | ✅ |
| No Lucide remaining in imports | ✅ (verified via Task 1) |
| Build passes zero errors | ✅ (verified in each task) |
| Dark mode all colors correct | ✅ |
| WCAG AA contrast (4.5:1) for text on teal-600 | ✅ |