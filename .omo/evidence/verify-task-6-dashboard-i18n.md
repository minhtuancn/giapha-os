# Independent verification — Todo 6 dashboard i18n

**Verdict: NEEDS-FIX**

Verified against `.omo/plans/ui-i18n-mobile-remediation.md`,
`.omo/evidence/task-6-ui-i18n-mobile-remediation.md`, and
`.omo/evidence/task-6-resume-ui-i18n-mobile-remediation.md`.

## Passing checks

- The exact leaf-path/type comparison of all three catalogs reports
  `GLOBAL_PARITY issues=0`.
- A static resolver read every literal `useTranslations` / `getTranslations`
  call in the Todo 6 scope. All literal references resolve in `vi`; the
  `SystemSettingsForm` dynamic tab keys are constrained by `TABS` and all
  resolve under `dashboardWorkflow.systemSettings.tabs`.
- Reviewed scope: dashboard layout/home/members/settings pages,
  `DashboardHeader`, `HeaderMenu`, `GlobalSearch`, `AdvancedSearch`,
  `DashboardMemberList`, `MemberForm`, `RelationshipManager`,
  `SystemSettingsForm`, Theme/Calendar/Localization settings, AI modal, and
  member detail modal. The migration does not change route/query/mutation/API
  calls in the reviewed diff. The remaining accented Vietnamese in the scope
  is comments or persisted option values in `MemberForm` (education values),
  which are not localized so existing stored data and payloads remain stable.
- Commands run on the current worktree:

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

## Blocking scope leaks

Todo 6 explicitly includes visible form placeholders and localization
settings. The following user-visible strings are still hard-coded and will
remain Vietnamese/non-localized when the active locale is English or Chinese:

1. `components/AdvancedSearch.tsx:187,197,207,217,227,237` uses the six
   placeholders `Vd: 1950`, `Vd: 2000`, `Vd: 2010`, `Vd: 2020`, `Vd: 1`, and
   `Vd: 5`. These must use translated message keys (a parameterized example
   key is sufficient).
2. `components/MemberForm.tsx:1178,1202` uses `Link Facebook...` and
   `Link TikTok...`. Facebook/TikTok are external brand names and may remain,
   but the visible `Link` prefix must come from the active locale.
3. `components/settings/LocalizationSettings.tsx:25-27` hard-codes language
   option labels (`Vietnamese`, `English`, `中文`) rather than the selected UI
   locale. These choices need localized display labels (or an explicit
   documented native-language-name exception, which the Todo 6 evidence does
   not provide).

Additional accessible-copy follow-up: the close-only button in
`AdvancedSearch.tsx:170-176` has no accessible name. Todo 6 covers ARIA copy;
add a localized `aria-label` while applying the targeted patch.

## Manual QA

No browser claim: this verifier did not start a browser. The documented
loopback restriction (`net::ERR_ACCESS_DENIED`) still prevents authenticated
visual QA in this environment. The required browser regression remains the
later final QA gate.

## Required re-verification

After the targeted localization/ARIA patch, re-run the same focused two Jest
suites, `pnpm lint`, `pnpm exec tsc --noEmit`, `git diff --check`, the
catalog-parity/key resolver, and a literal-attribute scan before Todo 6 can be
marked complete.
