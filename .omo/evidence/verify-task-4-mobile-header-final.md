# Todo 4 final independent verification

## Verdict: CONFIRMED (source/test/type gate; browser capture unavailable)

Verified the current worktree independently after the 640px correction. The
direct dashboard-action group in `components/DashboardHeader.tsx:27-49` is
`hidden ... lg:flex`; it contains search, advanced search, AI, language, and
theme controls. `components/DashboardOverflowMenu.tsx:77` is `lg:hidden`.
There is no `sm:flex` direct-action breakpoint in `DashboardHeader.tsx`.

## Responsive structural invariants

| Viewport | Structural result |
| --- | --- |
| 320px | Dashboard wordmark remains hidden (`BrandLogo` dashboard text is `sm:inline`); logo, overflow trigger, and account menu retain 44px minimum targets. Direct action group is hidden. |
| 375px | Same compact dashboard composition; public wordmark remains hidden until `min-[376px]`, avoiding a boundary-width collision. |
| 640px | The direct group is still hidden because its first visibility breakpoint is `lg` (1024px). The overflow trigger remains visible, so the former `sm` collision is removed. |
| 768px | The dashboard wordmark may appear, while action controls stay in overflow until `lg`; this preserves available header width. |
| >=1024px | Direct action group becomes visible and the overflow trigger is hidden, restoring desktop access. |

`HeaderMenu` remains intentionally direct at every breakpoint and has a 44px
minimum target; it is the documented compact-width account control, not part of
the migrated direct action group.

## Accessibility and language checks

- `DashboardOverflowMenu` still exposes `aria-expanded` and `aria-controls`,
  handles Escape and outside pointer dismissal with focus return, moves initial
  focus into its dialog, and traps Tab/Shift+Tab (`components/DashboardOverflowMenu.tsx:20-103`).
- `LanguageSwitcher` preserves Escape/outside dismissal and focus return,
  exposes the locale popup with `role="menu"` and radio items, and uses the
  neutral Lucide `Globe` plus native language labels. The removed locale flags,
  including `🀄`, are absent from its source.
- The targeted test verifies locale ARIA/Escape focus return and the new `lg`
  header contract. It does not render a dashboard session, so it is supporting
  rather than viewport-layout proof.

## Validation run

```text
pnpm exec jest __tests__/components/header-accessibility.test.tsx --runInBand
PASS: 1 suite, 2 tests

pnpm lint
PASS: exit 0

pnpm exec tsc --noEmit
PASS: exit 0

git diff --check
PASS: no whitespace errors
```

## Manual browser QA limitation

No browser-success claim is made in this verification. The available Chrome
runner rejects loopback navigation with `net::ERR_ACCESS_DENIED`, so fresh
screenshots and computed `scrollWidth` checks at 320/375/640/768px could not be
captured. The final browser gate must still exercise those widths in a permitted
browser session.
