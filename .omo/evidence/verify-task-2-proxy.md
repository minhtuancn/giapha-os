# Independent review — Task 2 Proxy/root-public migration

Date: 2026-07-18 UTC

## Verdict: confirmed

The product change is limited to migrating `middleware.ts` to `proxy.ts` and
adding an exact-root bypass. No authentication or role guard was broadened.

## Static/diff evidence

- `middleware.ts` is absent and `proxy.ts` is present.
- A normalized source comparison of `HEAD:middleware.ts` against `proxy.ts`
  (renaming `middleware` to `proxy` and removing only the new root block)
  produced one hunk only:

  ```diff
  +  if (pathname === "/") {
  +    return NextResponse.next();
  +  }
  ```

- The matcher source is byte-identical before and after the migration:

  ```text
  69bb226a1cb8a6000ec39c0af54237678b2e455a73cc8cf4236a1cf4f7ea24e6
  ```

- The bypass is `pathname === "/"` at `proxy.ts:95`, not a prefix check. A
  path such as `/dashboard` therefore continues to reach token verification.
- `proxy.ts:116-138` retains missing/invalid-token redirects, inactive and
  non-active account checks, and request-header injection unchanged.
- `roleRedirect` retains the existing admin and editor restrictions at
  `proxy.ts:61-78`.
- `git diff --check -- proxy.ts middleware.ts __tests__/middleware.test.ts
  __tests__/middleware/proxy.test.ts` emitted no whitespace errors.
- No live source import still targets `@/middleware`; remaining search hits
  are historical documentation or the separate API service middleware.

## Test and HTTP evidence review

The contemporaneous Task 2 record
(`.omo/evidence/task-2-ui-i18n-mobile-remediation.md`, modified
2026-07-18 04:08:40 UTC) reports:

```text
pnpm test -- --runInBand __tests__/middleware.test.ts __tests__/middleware/proxy.test.ts
PASS: 2 suites, 40 tests

HEAD /            -> 200, no Location header
HEAD /dashboard   -> 307, Location: /login
```

That evidence postdates the current `proxy.ts` and both focused test files
(04:01:33, 04:06:30, and 04:06:31 UTC respectively), so it covers the exact
files reviewed. The test suite explicitly covers exact `/`, missing token,
inactive/suspended accounts, and member/editor/admin role guards.

## Runtime re-check limitation

No second server or cache cleanup was started during this independent review:
unowned processes were actively holding shared generated state (`.next/lock`),
including `next build --webpack` PID 529079 and the same focused Jest command
PID 514435. Starting another Next instance or deleting cache files would have
made the result unsafe and non-isolated. The prior isolated HTTP evidence used
port 3101 and records that the process was stopped and the port closed.

## Findings

No product defect found. The only caveat is operational: rerun the focused
Jest and isolated HTTP check after the active unowned build/test processes
finish if a new verification timestamp is required.
