# Adversarial verification — Todo 8 shared primitives

**Verdict: NEEDS-FIX.** This is a read-only independent verification. The Todo 8
checkbox must remain unchecked until the accessibility defects and missing
coverage below are resolved.

## Evidence inspected

- Plan: `.omo/plans/ui-i18n-mobile-remediation.md`, Todo 8 acceptance requires
  vi/en/zh focused coverage, invariant numerical solar/lunar values, and
  accessible names for every interactive control.
- Claimed executor evidence: `.omo/evidence/task-8-ui-i18n-mobile-remediation.md`.
- Current dirty worktree contains 150 tracked/untracked entries. Todo 8-owned
  changes are interleaved with pre-existing Todo 7 localization changes in
  `CemeteryMapView`, `EventsList`, `GraveStatusBadge`, and
  `NotificationSettings`; no files were modified during this verification.
- Catalog parity was independently checked from the three JSON files: `2443`
  leaves each, with zero missing paths/type mismatches.
- `git diff --check` exited 0.

## Confirmed good work

- `DateInput`, `LocationPicker`, `ViewToggle`, `LoadingComponent`, and grave
  badges use catalog-backed `next-intl` labels. `LoadingComponent` exposes a
  polite named status; `ViewToggle` declares a named group and `aria-pressed`.
- Focused Jest command exited 0:

  ```sh
  pnpm test -- --runInBand __tests__/components/shared-primitives-i18n.test.tsx __tests__/components/LocationPicker.test.tsx __tests__/components/GraveStatusBadge.test.tsx
  ```

  Result: 19 tests in 3 suites passed. The tests do render vi/en/zh labels and
  assert the DateInput test case retains lunar `14/1/2025` and solar
  `11/2/2025` after switching modes.
- `pnpm lint` exited 0.
- `pnpm exec tsc --noEmit` exited 0.
- Lunar conversion code and database storage were not changed in the Todo 8
  diff.

## Blocking findings

1. **Duplicate DateInput IDs break reusable accessibility.**
   `components/DateInput.tsx:120-131` and `:150-161` hard-code the six IDs
   `solar-day`, `solar-month`, `solar-year`, `lunar-day`, `lunar-month`, and
   `lunar-year`. Rendering two DateInput instances produces duplicate DOM IDs;
   their `<label htmlFor>` associations can focus the wrong control. The new
   test renders only one instance, so it cannot detect this. Generate a
   component-scoped ID with `useId()` and cover two rendered instances.

2. **ViewToggle misses the documented 44px mobile target.**
   `components/ViewToggle.tsx:38` uses a 24px icon with `py-1.5` (12px vertical
   padding total), yielding a 36px-tall button below `sm`. `DESIGN.md:42,80,85`
   requires a 44px × 44px interactive target. Add `min-h-11`/equivalent and a
   target-geometry assertion.

3. **Notification toggles have no accessible name.**
   `components/NotificationSettings.tsx:113-122` and `:183-188` are visual
   toggle buttons with `aria-pressed`, but neither text content nor
   `aria-label`/`aria-labelledby`. They are not discoverable by assistive
   technology. Todo 8 explicitly includes notification primitives, while its
   current tests do not render this component. Supply localized names and tests
   in all three locales.

4. **EventsList has a mouse-only interactive EventCard.**
   `components/EventsList.tsx:73-78` attaches `onClick` to a `motion.div`
   without button semantics, keyboard activation, focusability, or an
   accessible name. Todo 8 explicitly includes EventsList and requires
   interactive labels to be accessible. Use a semantic button/link or add the
   required keyboard and ARIA behavior, then test it.

## Test/evidence integrity

- The executor evidence reports “22 tests across 4 suites”; the exact listed
  focused files currently execute **19 tests across 3 suites**. The claimed
  count/suite count is stale or misleading.
- `CemeteryMapView`, `EventsList`, and `NotificationSettings` have no Todo 8
  focused render/accessibility coverage despite being listed scope. Existing
  Todo 7 code was preserved, but that does not satisfy Todo 8's test contract.
- `jest.config.js` maps every `next-intl` import to a test adapter. The adapter
  reads the real catalogs, so current string assertions are meaningful, but it
  only implements `useTranslations`/`useLocale` and returns `namespace.key` for
  missing translations rather than reproducing the runtime provider/error
  contract. This global mapping must not be treated as integration coverage;
  retain parity tests and add component tests that assert the missing-free
  names above. No direct test importing `NextIntlClientProvider` is currently
  affected in the focused scope.

## Browser QA

No Chrome DevTools/browser MCP surface is configured and no app server/browser
was started for this read-only verification. Therefore no real-browser claim,
screenshot, or viewport measurement is made.

## Required re-verification after fixes

Run the focused Jest command above plus new `DateInput` multi-instance,
NotificationSettings, EventsList, and CemeteryMapView accessibility tests;
then rerun `pnpm lint`, `pnpm exec tsc --noEmit`, catalog parity, and
`git diff --check`. Browser target geometry and keyboard interaction still need
real-browser verification in Todo 11/F3.
