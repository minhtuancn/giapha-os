# Sub-project B: Clean Export + Global TopMenu

Date: 2026-07-30
Status: Approved

## Goal
1. Exports (PDF/SVG/PNG) include only family-tree content — no nav, header, sidebar
2. TopMenu renders on every authenticated page so users can navigate out of dashboard easily

## B1. Clean Export

### Approach
DOM clone + `@media print, export` stylesheet. Use `react-to-print` for PDF.

### CSS strategy
```css
@media print, .export-mode {
  nav, .app-header, .app-sidebar, [data-export-hide] { display: none !important; }
  .export-only { display: block; }
  .export-root { background: white; padding: 1cm; }
}
```

### Per-format
- **PDF**: `react-to-print` triggers browser print dialog → "Save as PDF". User controls output. Font fidelity limited to browser support.
- **SVG**: tree already clean. Strip `<defs>` blocks not referenced. Strip whitespace.
- **PNG**: render `<FamilyTreeExport>` component in `<div class="export-root">` (offscreen), `html-to-image.toPng()` capture.

### Components
- `components/family-tree/FamilyTreeExport.tsx` (new) — minimal tree with only nodes + edges
- `utils/export/cleanDom.ts` (new) — strip nav, apply export-mode class
- `utils/export/svgClean.ts` (new) — defs optimizer

### Trade-offs
- DOM-clone approach chosen over Puppeteer (avoids +200MB Docker)
- jsPDF text fallback for non-Latin: rely on browser font rendering

## B2. Global TopMenu

### Current state
- `app/dashboard/layout.tsx` has sidebar (internal nav)
- Public pages have own `Header.tsx`
- No global navigation to escape dashboard sub-pages

### Approach
Move auth-aware top menu into root `app/layout.tsx`. Render only when authenticated + not on auth pages.

### Layout
```
[Logo Gia Phả OS] [Search] [Dashboard] [User▾]
```

### Components
- `components/AppShell.tsx` (new) — wraps entire app
- `components/AppShell/TopNav.tsx` (new) — sticky top
- Existing `components/Header.tsx` → reuse as TopNav

### State
- TopNav reads `useAuth()` (existing context)
- If unauthenticated + on public page → render guest TopNav (login button)
- If unauthenticated + on protected page → redirect to login (existing)

### Trade-offs
- Global top menu + sidebar = redundant? No: top = global, sidebar = context. Pattern common in Notion/Linear.
- Mobile: sidebar becomes hamburger drawer in TopNav
- Sticky top: yes — always visible for escape

## Files to Touch

### B1
- components/family-tree/FamilyTreeExport.tsx (new)
- components/family-tree/PersonTree.tsx (update — add export variant)
- app/api/v1/export/*.ts (review)
- utils/export/*.ts (new)
- messages/{vi,en,zh}.json (export labels)

### B2
- components/AppShell.tsx (new)
- components/AppShell/TopNav.tsx (new)
- app/layout.tsx (update — wrap children in AppShell)
- components/Header.tsx (refactor or delete)
- components/dashboard/Sidebar.tsx (keep, drawer on mobile)

## Verification
- PDF export on mobile + desktop: nav hidden
- TopMenu visible on dashboard sub-pages, hidden on /login
- TopNav responsive: collapse to hamburger ≤md
