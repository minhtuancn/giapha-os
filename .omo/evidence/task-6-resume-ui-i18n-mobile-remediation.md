# Todo 6 resume — dashboard i18n

## Scope completed

- Localized `MemberForm` validation, labels, placeholders, option labels, actions and accessible avatar text. Persisted education values remain unchanged so existing stored data and API payloads are preserved.
- Localized `RelationshipManager` errors, confirmation, relationship groups, add flows, option labels, actions and accessible delete text.
- Localized active copy in the dashboard launchpad through server-side `getTranslations`, without changing queries, redirects or feature routes.
- Completed the dashboard member/settings route keys that were referenced but absent from `dashboardWorkflow`.
- Corrected `HeaderMenu` to use the root translator for existing `common`/`nav` keys and `dashboardWorkflow` for header-menu keys; this fixes the prior missing-key namespace mismatch.
- Kept `SystemSettingsForm` behavior intact; plan tier identifiers remain product identifiers.
- Extended `__tests__/i18n/dashboard-workflow-messages.test.ts` with resumed-scope key and legacy-copy regression coverage.

## Catalog integrity

- `messages/vi.json`, `messages/en.json`, and `messages/zh.json` are valid JSON.
- `dashboardWorkflow` now has 332 leaf keys in each locale.
- Cross-locale comparison reported `missing: 0`, `extra: 0`, and `typeMismatch: 0` for English and Chinese against Vietnamese.

## Verification

```text
pnpm test -- --runInBand __tests__/i18n/dashboard-workflow-messages.test.ts __tests__/i18n/public-messages.test.ts
PASS 2 suites, 7 tests

pnpm lint
exit 0

pnpm exec tsc --noEmit
exit 0

git diff --check
exit 0
```

## Manual QA limitation

No browser or build process was started in this continuation, per orchestration instruction. Earlier browser attempts in this environment were blocked by the loopback policy (`net::ERR_ACCESS_DENIED`); visual/authenticated dashboard QA remains an independent follow-up gate.
