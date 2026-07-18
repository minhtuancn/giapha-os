# Independent verification — Todo 5 public i18n

## Verdict: NEEDS-FIX

## Blocking finding

`app/login/page.tsx` creates `t` with `useTranslations("auth")` and renders
`t("about")` for its `/about` link.  `messages/vi.json`, `messages/en.json`,
and `messages/zh.json` have no `auth.about` key (the existing key is
`nav.about`).  `next-intl` therefore cannot resolve that public login-page
label at runtime in any locale.

This escaped the new Jest test because it checks namespace leaf-path parity
and the presence of a `Translations` call, rather than resolving every static
translation reference against its assigned namespace.  The minimal fix is to
use a `nav` translator for that one label, or add `auth.about` to every
catalog, plus a regression assertion that would fail for an unresolved key.

## Checks that passed

- Exact recursive JSON comparison across all catalogs: vi/en/zh have the same
  full key paths **and value types** (zero missing, extra, or type-mismatched
  nodes), not merely the same leaf count.
- Static inspection of the public landing, header, language selector, footer,
  login, join, error/offline/404, and public-share list/tree/kinship shells
  found `next-intl` usage throughout.  The landing no longer contains the
  former unverified `10,000+` metric or named fake-family strings.
- A static resolver checked 155 direct translation references across those 16
  public sources; the only unresolved key was `auth.about` above.
- `pnpm test -- --runInBand __tests__/i18n/public-messages.test.ts`: PASS (1
  suite, 2 tests).
- `pnpm lint`: PASS.
- `pnpm exec tsc --noEmit`: PASS.
- `git diff --check`: PASS.
- Diff review found no Todo-5 changes to token validation, database queries,
  API request contracts, authentication behavior, or locale-cookie protocol.

## Scope-boundary review

`KinshipFinder` still contains Vietnamese terminology but is a shared feature
component; its public page shell is localized.  This is the deliberate
deferred boundary recorded in `task-5-ui-i18n-mobile-remediation.md`, not an
unlocalized public shell or an auth/API regression.  It remains a user-visible
locale-leak risk until the feature-wide localization todo handles that shared
component.

`MarketingHomepage.tsx` also still contains old Vietnamese placeholder
marketing content, but CodeGraph found no caller/import path to it.  It is not
the active landing route (`app/page.tsx` renders `LandingPage`).

## Manual QA limitation

No browser locale/viewport interaction was claimed here.  The parent run has
already recorded Chromium loopback denial (`net::ERR_ACCESS_DENIED`), so this
verification is source/runtime-contract and command based.  A browser-enabled
environment must still exercise locale switching and the public pages after
the blocking key is fixed.
