# Todo 8 — Shared primitive localization and accessibility

## Scope implemented

- Localized `DateInput`, including calendar-mode controls, numeric-field labels, read-only conversion values, leap-month label, and GanZhi prefix; lunar conversion and `DateValue` storage flow are unchanged. Per-instance IDs from `useId` keep label associations unique when multiple inputs render.
- Localized `ViewToggle` and added explicit group/button accessible names, `aria-pressed` state, and 44px mobile targets.
- Localized `LoadingComponent` and exposed its loading message as a polite named status.
- Kept `LocationPicker`, grave badges, cemetery map, events, and notification primitives on their existing `next-intl` contracts; upgraded `LocationPicker`'s caller label to a semantic fieldset legend. Notification switches now have localized accessible names; EventCard has a localized name, button role, focus target, and Enter/Space activation.
- Added three-locale component coverage and a Jest-only `next-intl` adapter because the package ships ESM that the existing Jest transform does not load. The adapter reads the actual vi/en/zh catalogs and defaults to Vietnamese for existing component contracts.

## Changed files owned by this task

- `components/DateInput.tsx`
- `components/ViewToggle.tsx`
- `components/LoadingComponent.tsx`
- `components/LocationPicker.tsx`
- `components/EventsList.tsx`
- `components/NotificationSettings.tsx`
- `messages/{vi,en,zh}.json`
- `jest.config.js`
- `__tests__/mocks/next-intl.ts`
- `__tests__/components/shared-primitives-i18n.test.tsx`
- `__tests__/components/GraveStatusBadge.test.tsx`
- `__tests__/components/NotificationSettings.test.tsx`
- `__tests__/components/CemeteryMapView.test.tsx`
- `__tests__/components/EventsList.test.tsx`
- `__tests__/components/LocationPicker.test.tsx`

Existing dirty Todo 7 changes in `CemeteryMapView`, `EventsList`, `GraveStatusBadge`, and `NotificationSettings` were preserved and revalidated; they were not overwritten.

## Verification

| Check | Result |
| --- | --- |
| Focused Jest run | 33 tests across 6 suites passed |
| `pnpm lint` | Exit 0, zero warnings |
| `pnpm exec tsc --noEmit` | Exit 0 |
| Catalog parity | 2,446 equal leaf values in vi/en/zh |
| `git diff --check` | Exit 0 |

The locale tests assert vi/en/zh control names, loading feedback, map popup status, notification switches, event-card keyboard activation, and grave-status labels. The date test switches calendar mode in all three locales and asserts the same lunar values (`14`, `1`, `2025`) and solar values (`11`, `2`, `2025`), locking the conversion/storage contract. A multiple-DateInput regression test proves unique label associations, and ViewToggle assertions prove each mobile target carries `min-h-11 min-w-11`.

## Manual QA

Chrome DevTools MCP is not configured in this environment, so a browser route, screenshot, and DevTools artifact could not be created. The auxiliary runtime surface was real Testing Library rendering in jsdom for each locale. No app server or browser process was started, so no process cleanup was required.

## Adversarial checks

- Locale-state leakage: the first three-locale `LocationPicker` test exposed a stale zh locale affecting later Vietnamese tests. The Jest adapter now resets vi in `beforeEach`; the final six-suite focused run passed.
- Dirty worktree: only task-owned files above were edited; existing concurrent Todo 7 work remained intact.
- Misleading success logs: lint, typecheck, catalog parity, and whitespace check were independently run after the final edits.
- Other classes: no API/auth/data changes were in scope; lunar conversion and database storage were not modified.
