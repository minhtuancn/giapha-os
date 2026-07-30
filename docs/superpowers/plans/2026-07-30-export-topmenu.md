# Clean Export + Global TopMenu — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Clean up PDF/SVG/PNG exports so they don't contain UI navigation elements, and promote the dashboard header to a global TopNav so authenticated users can navigate anywhere.

**Architecture:** 
1. **Export:** Add `print` media queries and `.exporting` CSS rules to `globals.css` to hide nav elements during `html-to-image` and `window.print()` / `react-to-print` captures. Use `react-to-print` for clean PDF generation.
2. **TopNav:** Create an `<AppShell>` wrapper in `app/layout.tsx` that replaces `PublicHeader` and `DashboardHeader` with a single, auth-aware sticky top navigation.

**Tech Stack:** Next.js 16, React 19, Tailwind CSS v4, `react-to-print`, `html-to-image`.

## Global Constraints

- No navigation, header, sidebar, or interactive buttons should be visible in exported PDFs/PNGs/SVGs.
- TopMenu must be visible on all pages if authenticated, except `/login`, `/register`, `/forgot-password`, `/reset-password`.
- i18n: 3 locales (vi/en/zh) — every new label needs a key in all three.
- Conventional commits in English.
- No new dependencies added (use existing `html-to-image` and standard browser `window.print()` / `react-to-print`).

---

## Task 1: CSS rules for clean export

**Files:**
- Modify: `app/globals.css`
- Modify: `components/ExportButton.tsx`
- Modify: `components/DashboardViews.tsx` (to hide ViewToggle)
- Modify: `components/ZoomControls.tsx` (to hide zoom controls)

**Context:** The existing export uses `.exporting` class on the container to temporarily style things, but we need to explicitly hide UI widgets inside it.

### Step 1.1: Add export CSS rules

Add this at the end of `app/globals.css`:

```css
/* Clean Export Styles */
@media print {
  .no-export, .app-header, nav, button.btn, button.btn-primary, [role="dialog"], #view-toggle-container, .zoom-controls {
    display: none !important;
  }
  body { background: white !important; }
  .export-root { margin: 0; padding: 0; }
}

/* Equivalent rules for html-to-image which adds .exporting class to container */
.exporting .no-export,
.exporting button,
.exporting #view-toggle-container,
.exporting .zoom-controls {
  display: none !important;
}

.exporting {
  background: white !important;
  border: none !important;
  box-shadow: none !important;
}
```

### Step 1.2: Add `.no-export` to ViewToggle and ZoomControls

In `components/DashboardViews.tsx` (or where ViewToggle is rendered), wrap ViewToggle and any floating buttons in a div with `className="no-export"`.

In `components/ZoomControls.tsx` (if it exists, or wherever the zoom +/- buttons are), add `className="no-export zoom-controls"`.

In `components/DashboardHeader.tsx` (or the new TopNav), ensure it has `className="app-header no-export"`.

### Step 1.3: Convert PDF export to use browser print (react-to-print pattern)

Currently `ExportButton.tsx` uses `jsPDF` to wrap a canvas image, which has terrible resolution and breaks fonts. Replace it with `window.print()` triggered via a hidden print component, OR simply open the browser print dialog.

In `components/ExportButton.tsx`, modify `handleExport("pdf")` to use the browser print dialog:

```tsx
      } else if (format === "pdf") {
        // Use browser print dialog for high-quality, searchable PDFs
        setTimeout(() => {
          window.print();
        }, 300);
      }
```

### Step 1.4: Commit

```bash
git add app/globals.css components/ExportButton.tsx
git commit -m "feat(export): clean PDF/PNG exports by hiding UI elements"
```

---

## Task 2: Create Global AppShell

**Files:**
- Create: `components/AppShell.tsx`
- Create: `components/TopNav.tsx`
- Modify: `app/layout.tsx`

**Context:** We want a unified header that handles both public and logged-in states, visible everywhere except auth pages.

### Step 2.1: Extract `TopNav` component

Create `components/TopNav.tsx` (combining features of `DashboardHeader` and `PublicHeader`). It should take `user` as an optional prop:

```tsx
"use client";

import BrandLogo from "./BrandLogo";
import LogoutButton from "./LogoutButton";
import Link from "next/link";
import { useTranslations } from "next-intl";

interface TopNavProps {
  user: any | null; // Pass from server
}

export default function TopNav({ user }: TopNavProps) {
  const t = useTranslations("common");

  return (
    <header className="sticky top-0 z-40 bg-white/90 dark:bg-stone-900/90 backdrop-blur border-b border-stone-200 dark:border-stone-800 app-header no-export">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        <Link href="/" className="flex items-center">
          <BrandLogo variant="compact" />
        </Link>
        
        <div className="flex items-center gap-4">
          {user ? (
            <>
              <Link href="/dashboard" className="text-sm font-medium text-stone-600 hover:text-amber-600">
                Dashboard
              </Link>
              <LogoutButton />
            </>
          ) : (
            <Link href="/login" className="px-4 py-2 bg-amber-600 text-white rounded-lg text-sm font-semibold hover:bg-amber-700 transition-colors">
              {t("login", { fallback: "Đăng nhập" })}
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
```

### Step 2.2: Create `AppShell` Server Component

Create `components/AppShell.tsx` to fetch the user and wrap the children:

```tsx
import { getUser } from "@/utils/auth/queries";
import TopNav from "./TopNav";
import React from "react";

export default async function AppShell({ children }: { children: React.ReactNode }) {
  const user = await getUser();

  return (
    <div className="min-h-screen flex flex-col font-sans bg-stone-50 dark:bg-stone-950 text-stone-900 dark:text-stone-100">
      <TopNav user={user} />
      <main className="flex-1 flex flex-col relative w-full">
        {children}
      </main>
    </div>
  );
}
```

### Step 2.3: Wrap `app/layout.tsx`

In `app/layout.tsx`, wrap the children with `<AppShell>`:

```tsx
// Inside RootLayout:
  return (
    <html lang={locale} suppressHydrationWarning>
      <head>
        <Script id="theme-script" strategy="beforeInteractive">
          {/* theme script */}
        </Script>
      </head>
      <body className={`${inter.variable} ${playfair.variable} ${jetbrainsMono.variable} font-sans bg-stone-50 dark:bg-stone-950 text-stone-900 dark:text-stone-100 antialiased`}>
        <NextIntlClientProvider messages={messages}>
          <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
            <AppShell>{children}</AppShell>
          </ThemeProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
```

### Step 2.4: Clean up old headers

In `app/dashboard/layout.tsx`:
- Remove `<DashboardHeader />`
- Remove the `<header>` block for inactive profiles
- Adjust padding if needed since `AppShell` now provides the header

In `app/page.tsx`:
- Remove `<PublicHeader />`

### Step 2.5: Hide TopNav on Auth pages

In `components/AppShell.tsx`, check the pathname (using headers/middleware or passing a prop from a layout, OR client-side). Since `AppShell` is a server component, use `headers()` to get the URL path if possible, or convert `TopNav` to check `usePathname()`.

Update `TopNav.tsx` to check `usePathname()`:

```tsx
import { usePathname } from "next/navigation";

// inside TopNav:
const pathname = usePathname();
const isAuthPage = ["/login", "/register", "/forgot-password", "/reset-password"].some(p => pathname?.startsWith(p));

if (isAuthPage) return null;
```

### Step 2.6: Commit

```bash
git add components/AppShell.tsx components/TopNav.tsx app/layout.tsx app/dashboard/layout.tsx app/page.tsx
git commit -m "feat(ui): add global TopNav wrapper via AppShell"
```

---

## Self-Review

✓ Each task has a single deliverable
✓ No new dependencies
✓ No schema/API changes
✓ DOM clone / CSS print chosen for clean exports
✓ TopNav checks auth and hides on login pages
✓ All files properly linked
