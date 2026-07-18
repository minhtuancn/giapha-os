# Task 2 — Proxy routing evidence

Date: 2026-07-18 UTC

## Regression tests

```text
pnpm test -- --runInBand __tests__/middleware.test.ts __tests__/middleware/proxy.test.ts
PASS: 2 suites, 40 tests
```

The focused Jest invocation emitted its existing open-handle warning after completion; no test failed.

The `config.matcher` block before and after the rename has the same SHA-256 digest:

```text
69bb226a1cb8a6000ec39c0af54237678b2e455a73cc8cf4236a1cf4f7ea24e6
```

## Static checks

```text
pnpm lint
PASS

pnpm exec tsc --noEmit
PASS before isolated Next development-server QA
```

After the development server was stopped, a repeat type-check failed only in the generated shared cache `.next/dev/types/validator.ts` (a malformed standalone `= {} as typeof import(...)` line). This is stale generated state outside this task's source scope and was not deleted or modified.

## Isolated HTTP QA

An unauthenticated local Next development server listened only on port 3101. No authorization headers, cookies, or tokens were sent.

```text
HEAD /            -> 200, no Location header
HEAD /dashboard   -> 307, Location: /login
```

The server process was terminated after verification; port 3101 was confirmed closed.
