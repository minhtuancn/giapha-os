# Todo 6 dashboard i18n evidence (partial)

## Completed surface

- Added a structurally identical `dashboardWorkflow` namespace to `messages/vi.json`, `messages/en.json`, and `messages/zh.json` (119 keys per locale).
- Localized visible dashboard shell/member-list/AI/detail-modal/status text in:
  - `components/DashboardHeader.tsx`
  - `components/DashboardMemberList.tsx`
  - `components/AIChatModal.tsx`
  - `components/MemberDetailModal.tsx`
  - `components/settings/ThemeSettings.tsx`
  - `components/settings/CalendarSettings.tsx`
  - `components/settings/LocalizationSettings.tsx`
  - `app/dashboard/layout.tsx`
- Preserved routing, query parameter values, API calls, mutations, roles, and data shapes.

## Automated verification

```text
pnpm test -- --runInBand __tests__/i18n/dashboard-workflow-messages.test.ts __tests__/i18n/public-messages.test.ts
PASS 2 suites, 5 tests

pnpm lint
exit 0

pnpm exec tsc --noEmit
exit 0
```

`__tests__/i18n/dashboard-workflow-messages.test.ts` asserts cross-locale dashboard-workflow key parity and that the completed dashboard shell files use next-intl.

## Manual QA limitation

No browser manual QA was run in this slice. Prior attempts in this environment were blocked by the browser loopback policy (`net::ERR_ACCESS_DENIED`), so no visual or authenticated-dashboard claim is made here.

## Residual work — Todo 6 remains incomplete

- `components/MemberForm.tsx`
- `components/RelationshipManager.tsx`
- `components/settings/SystemSettingsForm.tsx`
- dashboard route copy in `app/dashboard/page.tsx`, `app/dashboard/members/page.tsx`, and `app/dashboard/settings/page.tsx`
- complete localization of the advanced/global-search and header-menu copy should be checked against the final Todo 4 header implementation.

These files still contain user-visible hard-coded Vietnamese strings and need a dedicated continuation before Todo 6 can be independently verified and marked complete.
