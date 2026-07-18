# Todo 6 residual dashboard i18n fixes

## Scope

- Replaced six Vietnamese-only examples in `AdvancedSearch` with `dashboardWorkflow.search` keys.
- Added a translated accessible label to the Advanced Search close control.
- Replaced Facebook and TikTok placeholders in `MemberForm` with translated keys.
- Replaced displayed locale labels in `LocalizationSettings`; the submitted values remain `vi`, `en`, and `zh`.
- Added the corresponding search, social-placeholder, and locale-label keys to all three message catalogs.

## Behavior preserved

- Search query parameter names, filter values, and result navigation are unchanged.
- `LocalizationSettings` continues submitting the existing persisted locale identifiers.
- No API call, mutation, routing, or form field name changed.

## Verification

```text
RED: pnpm exec jest __tests__/i18n/dashboard-workflow-messages.test.ts --runInBand
FAIL — detected Vietnamese `Vd: 1950` in AdvancedSearch.

GREEN: pnpm exec jest __tests__/i18n/dashboard-workflow-messages.test.ts --runInBand
PASS 1 suite, 5 tests

pnpm lint
exit 0

pnpm exec tsc --noEmit
exit 0

dashboardWorkflow parity check
vi/en/zh: OK

git diff --check -- selected Todo 6 files
exit 0
```

## Manual QA limitation

Browser loopback access remains blocked in this environment (`net::ERR_ACCESS_DENIED` in prior attempts). The completed automated test, source-level locale parity check, and type/lint checks verify this localized control slice; authenticated visual QA remains for the final dashboard QA gate.
