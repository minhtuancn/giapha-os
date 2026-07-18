# Adversarial re-verification — Todo 8 shared primitives

**Verdict: PASS (Todo 8 acceptance criteria).** This is an independent,
read-only review of the updated worktree, except for creating this evidence
record. The four blockers recorded in the earlier verifier report are fixed
and covered by focused automated tests. Todo 8 can be marked complete; this
does not replace the broader browser QA required by Todo 11/F3.

## Scope and criteria checked

Todo 8 requires localized vi/en/zh shared controls, invariant solar/lunar
numeric values, and accessible names for interactive controls, without
altering lunar calculation or date storage. I reviewed the plan, prior
`verify-task-8` report, executor evidence, current sources, current tests,
and the current dirty diff. No application source was edited during this
verification.

## Former blockers — independent evidence

1. **Reusable DateInput IDs — resolved.** `components/DateInput.tsx:54-60`
   creates a `useId()` prefix and derives every solar/lunar input ID from it.
   `shared-primitives-i18n.test.tsx` renders two independent inputs, asserts
   all spinbutton IDs are unique, and proves two labels associate with the two
   Day fields.
2. **ViewToggle 44px target — resolved.** Every control in
   `components/ViewToggle.tsx:47` carries `min-h-11 min-w-11` (44px); the
   focused component test asserts those classes for every view button.
3. **Notification switch names — resolved.**
   `components/NotificationSettings.tsx` gives the email and Qingming toggle
   buttons localized `aria-label` values plus `aria-pressed`. Its three-locale
   test finds both buttons by their localized accessible names and verifies
   pressed-state interaction.
4. **EventCard keyboard/semantics — resolved.**
   `components/EventsList.tsx:79-88` provides `role="button"`, `tabIndex={0}`,
   a localized event action name, and activation on both Enter and Space.
   The three-locale test locates the EventCard by that name and verifies Enter
   opens its member target.

## Coverage and localization evidence

- `shared-primitives-i18n.test.tsx`: DateInput, ViewToggle, LoadingComponent,
  all three locales, conversion-value invariance, multi-instance IDs, and
  touch-target classes.
- `LocationPicker.test.tsx`: localized accessible province control in vi/en/zh.
- `GraveStatusBadge.test.tsx`: localized status labels in vi/en/zh.
- `NotificationSettings.test.tsx`: localized named switches in vi/en/zh.
- `EventsList.test.tsx`: localized named keyboard EventCard in vi/en/zh.
- `CemeteryMapView.test.tsx`: localized map popup fallback/status in vi/en/zh.

Fresh focused run:

```sh
pnpm test -- --runInBand \
  __tests__/components/shared-primitives-i18n.test.tsx \
  __tests__/components/LocationPicker.test.tsx \
  __tests__/components/GraveStatusBadge.test.tsx \
  __tests__/components/NotificationSettings.test.tsx \
  __tests__/components/EventsList.test.tsx \
  __tests__/components/CemeteryMapView.test.tsx
```

Result: **6/6 suites and 33/33 tests passed**.

Fresh static verification also passed:

```sh
pnpm lint
pnpm exec tsc --noEmit
node <catalog-parity-check>
git diff --check
```

The parity check found **2,446 leaves in each** vi/en/zh catalog with no
missing paths, extra paths, or leaf type mismatches. `git diff --check`
reported no whitespace errors. The current code uses `next-intl` in all Todo 8
components reviewed; no change to `utils/lunar` or date-storage contracts
appears in the relevant diff.

## Boundaries and residual verification

- The focused Jest adapter reads the real catalogs but is still a test adapter;
  its passing result is component-level evidence, not a replacement for a
  runtime provider integration test.
- No real browser/DevTools surface was available or started in this
  verification. Therefore no viewport geometry, physical computed-size, or
  browser keyboard claim is made here. Those checks remain explicitly owned by
  Todo 11 and final gate F3.
- This verifier did not alter the shared dirty worktree apart from this
  evidence file.
