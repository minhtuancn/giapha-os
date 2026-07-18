# Todo 4 evidence: responsive and accessible headers

## Scope delivered

- Added `DashboardOverflowMenu` for compact dashboard widths. It keeps BrandLogo and HeaderMenu visible while placing global search, advanced search, AI, language, and theme controls in that order behind one trigger below `sm`; the same actions remain directly available from `sm` upward.
- Added 44px targets, `min-w-0`, keyboard focus trap, Escape/outside-click dismissal, focus return, and ARIA expanded/controls relationships to the dashboard overflow, account menu, public mobile nav, and language selector.
- Added `LanguageSwitcher` neutral Globe icon and native language labels; no locale flag or Mahjong emoji remains.
- Added LanguageSwitcher to the public desktop nav and mobile nav.

## RED → GREEN proof

Before implementation:

```text
FAIL header-accessibility.test.tsx
Expected aria-expanded="true"; received null
Expected dashboard-header-overflow trigger; received none
```

After implementation:

```text
pnpm test -- --runInBand __tests__/components/header-accessibility.test.tsx __tests__/components/BrandLogo.test.tsx
PASS 2 suites, 7 tests

pnpm exec tsc --noEmit
exit 0

pnpm lint
exit 0
```

## Adversarial checks covered

- Locale selector opens with `aria-expanded`/`aria-controls`, exposes radio menu items, and Escape returns focus to its trigger.
- Compact dashboard has one overflow trigger; all five controls are in the overflow and direct controls are restored at `sm` and above.
- Focus traps cycle within open dashboard/account/public menus; Escape and outside click restore focus to their trigger.
- Header control and selector targets declare `min-h-[44px]` and `min-w-[44px]`; logo/header flex containers use `min-w-0` to avoid wordmark-induced horizontal overflow.

## Manual browser QA

No task server was started. Earlier task-local Chromium checks against loopback were blocked by the environment with `net::ERR_ACCESS_DENIED`; per orchestration instruction this task did not retry the same policy-blocked browser path. Therefore 320/375/768/1280px visual rendering in both themes still needs the final browser QA wave on a permitted runner. No port remains open from this task.
