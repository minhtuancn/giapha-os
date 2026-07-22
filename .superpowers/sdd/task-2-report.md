# Task 2 Report — Fix Bug 2: DashboardProvider sync rootId from initialRootId prop

## Status: DONE

## Commits
- `607211d` fix: sync rootId from initialRootId prop in DashboardProvider

## Changes
- `components/DashboardContext.tsx`
  - Line 33: init `rootId` state directly from `initialRootId ?? null` (was `null`).
  - Split the old single mount effect: Effect 1 now only reads URL params (avatar, view, URL `rootId`, memberModalId) with `[]` deps. The `initialRootId` branch was removed from effect 1.
  - Added Effect 2: `useEffect(() => { if (initialRootId && !rootId) setRootIdState(initialRootId); }, [initialRootId, rootId])` — syncs `rootId` from a deferred `initialRootId` (e.g. set after members fetch completes) without overriding an already-set root (user's RootSelector choice).
- `__tests__/components/DashboardContext.test.tsx` (new)
  - Mocks `next/navigation` `useSearchParams` (returns `new URLSearchParams()`) since the component uses it but the test runs outside the Next.js router.
  - Test 1: `rootId` initialized from `initialRootId` prop → expects `"root-123"`.
  - Test 2: after user calls `setRootId("user-choice")`, re-rendering with a new `initialRootId="new-initial-root"` does NOT override → still `"user-choice"`.

## Test Summary
```
PASS __tests__/components/DashboardContext.test.tsx
  DashboardProvider rootId sync
    ✓ initializes rootId from initialRootId prop
    ✓ does not override rootId when initialRootId changes after user sets root
Tests: 2 passed, 2 total
```

Verification commands:
- `pnpm test __tests__/components/DashboardContext.test.tsx` → PASS (2/2)
- `pnpm lint` → 0 warnings
- `npx tsc --noEmit` → 0 errors

## Concerns
- **Manual Docker verification (Step 2.5) not performed** — no running local Docker instance in this environment. The fix is covered by unit tests; visual confirmation of the gen=1 ancestor as root on `/dashboard/members` should be done in a live environment before shipping.
- The new Effect 2 includes `rootId` in deps; the `!rootId` guard prevents the infinite re-render loop (effect re-runs after `setRootIdState` flips `rootId`, but the guard then blocks the update). Confirmed stable via test 1 (waits and settles at the correct value).
- URL `rootId` param still takes priority over `initialRootId` (effect 1 sets it first), preserving existing deep-link behavior.
