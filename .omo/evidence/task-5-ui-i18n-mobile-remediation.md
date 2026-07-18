# Todo 5 — Public i18n remediation

## Delivered

- Added structurally identical `landing`, `auth`, `join`, `search`, and `public` message coverage to `messages/vi.json`, `messages/en.json`, and `messages/zh.json`.
- Replaced the landing-page `(key: string) => string` prop adapter with typed `next-intl` namespace hooks. `PricingTable` now owns its typed `pricing` namespace too.
- Removed unverified landing metrics, testimonials, and named placeholder families; the landing page now presents neutral, localized product copy.
- Localized the curated public flow: landing, footer, login, invitation join flow, public share list/tree/kinship shells, about, offline, 404, error boundary, and public tree loading state.
- Kept product name, URLs, contact values, API behavior, authentication flow, locale-cookie protocol, and dashboard routing unchanged.
- Added `__tests__/i18n/public-messages.test.ts` for namespace parity and curated public-source regression coverage.

## Verification

```text
pnpm test -- --runInBand __tests__/i18n/public-messages.test.ts
PASS — 1 suite, 2 tests

pnpm lint
PASS — zero warnings

pnpm exec tsc --noEmit
PASS — exit 0

git diff --check
PASS
```

The message-parity check also reported 588 leaf keys for each of `vi`, `en`, and `zh`, with zero missing or extra keys.

## Manual QA limitation

No browser QA was run for this scoped task. The parent run has documented that Chromium loopback access is blocked by the environment (`net::ERR_ACCESS_DENIED`); this requires a browser-enabled environment for viewport and locale-switch interaction confirmation.

## Deliberate scope boundary

`KinshipFinder` still contains Vietnamese-specific terminology and is shared with dashboard kinship. It was intentionally not changed here to avoid altering dashboard behavior; only the public kinship page shell is localized in this todo.
