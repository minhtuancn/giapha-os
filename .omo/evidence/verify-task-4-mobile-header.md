# Independent verification — Task 4 responsive and accessible headers

Verified: 2026-07-18 UTC. This review was read-only for product code and tests.

## Verdict: needs-fix

The header controls have substantially improved ARIA and keyboard behavior, but the
dashboard still violates its 640px (`sm`) no-horizontal-overflow requirement. The
implementation switches *all* direct controls on at `sm`, while two of those
controls also reveal text labels at the same breakpoint; they cannot coexist with
the dashboard wordmark and account menu inside the 592px content area.

## Blocking finding

### `sm` dashboard header can overflow horizontally

At a 640px viewport, `DashboardHeader.tsx:22` uses `sm:px-6`, leaving 592px
inside the header. `DashboardHeader.tsx:27-49` changes the direct-actions group
from hidden to `sm:flex` and keeps these six non-wrapping controls present:

1. `GlobalSearch`, whose `GlobalSearch.tsx:143-145` displays both “Tìm kiếm…”
   and the keyboard hint at `sm`;
2. `AdvancedSearch`, whose `AdvancedSearch.tsx:136` displays “Bộ lọc” at `sm`;
3. AI (44px minimum target);
4. language selector (native locale label plus globe);
5. theme toggle (44px minimum target);
6. account menu (32px avatar, chevron, gap and horizontal padding).

The direct group adds five `sm:gap-2` gaps (`DashboardHeader.tsx:27`), and it
shares the same line with the dashboard BrandLogo whose wordmark becomes visible
at `sm` (`BrandLogo.tsx:18`). Even before assigning the rendered wordmark width,
the six direct controls and their gaps require roughly 518px of intrinsic space;
adding the visible 32px icon, gap, and "Gia Phả OS" wordmark exceeds 592px.
`min-w-0` on wrappers does not make text-bearing buttons wrap or truncate, so it
does not prevent the resulting content overflow.

Fix the breakpoint contract, for example by keeping all direct actions at `sm`
but making search/filter icon-only until `md`, and ensuring the brand label and
locale control have an explicit compact/truncation policy; alternatively move
some direct actions back into overflow below a larger breakpoint if the stated
`sm+` requirement is revised. Add a regression check at 640px that asserts
`document.documentElement.scrollWidth <= window.innerWidth`.

## Checks that passed

| Requirement | Result | Evidence |
| --- | --- | --- |
| <= `sm` composition | Pass by source | `DashboardOverflowMenu.tsx:77` is `sm:hidden`; `DashboardHeader.tsx:27` is hidden below `sm`; DashboardHeader retains BrandLogo, one overflow trigger, and HeaderMenu. Overflow children are ordered global search, advanced search, AI, language, then theme (`DashboardHeader.tsx:50-72`). |
| >=44px controls | Pass by source | BrandLogo, dashboard overflow, account menu, search/filter, language, AI and theme controls declare 44px minimum dimensions. |
| Dashboard overflow ARIA and dismissal | Pass by source | `DashboardOverflowMenu.tsx:20-74` returns focus on Escape/outside click and traps Tab; `:78-99` exposes `aria-expanded`, `aria-controls`, labelled `dialog`, and `aria-modal`. |
| Account menu interaction | Pass by source | `HeaderMenu.tsx:20-72` implements focus-in, Escape/outside dismissal, focus return, and Tab cycle; trigger exposes `aria-expanded`/`aria-controls`. |
| Public mobile header | Pass by source | `PublicHeader.tsx:127-163` has a 44px expanded/controlled trigger, Escape/outside dismissal and Tab cycle; LanguageSwitcher appears in both desktop (`:102-125`) and mobile (`:142-162`) navigation. |
| Locale visual/accessibility naming | Pass by source | `LanguageSwitcher.tsx:9-13, 78-106` uses a Lucide Globe and native labels (Tiếng Việt/English/漢字); no flag or Mahjong emoji was found in the inspected header/locale files. |
| Target suites | Pass | `pnpm exec jest __tests__/components/BrandLogo.test.tsx __tests__/components/header-accessibility.test.tsx --runInBand`: 2 suites, 7 tests passed. |
| Static diagnostics | Pass | `pnpm lint` and `pnpm exec tsc --noEmit` exited 0; `git diff --check` emitted no whitespace errors. |

## Test-gap note

`header-accessibility.test.tsx` confirms source tokens and LanguageSwitcher
Escape behavior, but it does not mount dashboard/account/overflow controls nor
assert a 640px layout width. The static test therefore cannot detect the blocking
`sm` overflow above.

## Manual QA limitation

No real-browser verdict is asserted. The project’s prior task-local Chromium
attempts against loopback were blocked with `net::ERR_ACCESS_DENIED`, and this
review did not retry the same environment policy. A permitted browser runner must
still exercise 320/375/640/768/1280px in light and dark modes after the blocking
layout fix.
