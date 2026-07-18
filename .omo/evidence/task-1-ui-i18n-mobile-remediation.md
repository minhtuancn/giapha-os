# Todo 1 — Design system and development-audit baseline

Date: 2026-07-18

## Scope

- Added `DESIGN.md` as the documented source of truth for the existing Warm stone / amber identity.
- Added a focused Jest contract for the design-system and development-only audit setup.
- Wired React Scan and React Grab only under `process.env.NODE_ENV === "development"` in `app/layout.tsx`.
- Added a local-development-only React Doctor command: `pnpm audit:react-doctor` resolves the pinned `react-doctor@0.7.8` through `pnpm dlx`; it is neither a runtime dependency nor a production script.

## TDD evidence

1. Baseline before implementation: `DESIGN.md` was absent; no client instrumentation or audit packages were configured.
2. RED: `pnpm exec jest __tests__/design-system-contract.test.ts --runInBand` failed with `ENOENT` for missing `DESIGN.md`.
3. GREEN for the documentation contract: the same focused Jest command passed after `DESIGN.md` was created.
4. RED for audit wiring: `pnpm exec jest __tests__/design-system-contract.test.ts --runInBand --no-cache` failed because the development guard and audit command were absent.
5. GREEN after wiring: `pnpm exec jest __tests__/design-system-contract.test.ts --runInBand --no-cache` passed with 2/2 tests.
6. Independent-verifier RED: the focused contract test was extended with reusable header/button/menu/loading/error-state and BrandLogo dark-mode requirements; it failed because `DESIGN.md` did not yet name those rules.
7. Independent-verifier GREEN: after documenting the missing rules, the focused contract passed with 2/2 tests.

## Verification results

| Command | Result |
| --- | --- |
| `pnpm exec jest __tests__/design-system-contract.test.ts --runInBand --no-cache` | PASS — 1 suite, 2 tests |
| `pnpm lint` | PASS — exit 0, zero warnings |
| `pnpm exec tsc --noEmit` | PASS — exit 0 after the approved `.next` cleanup. |
| `pnpm build` | PASS — exit 0 (fresh build run by the verified hygiene handoff). |
| `pnpm exec next start -H 127.0.0.1 -p 3151` | PASS — task-owned server ready in 210ms. |
| `curl -fsS -D - http://127.0.0.1:3151/` + audit-source check | PASS — HTTP 200 production HTML contained no `react-scan` or `react-grab` source. |
| Fresh repair verification: focused Jest, `pnpm lint`, `pnpm exec tsc --noEmit` | PASS — 2/2 tests, zero lint warnings, TypeScript exit 0. |
| Fresh repair production HTTP check on `127.0.0.1:3152` | PASS — task-owned server ready in 206ms; HTTP 200 and no `react-scan`/`react-grab` production HTML source. |
| Isolated Chrome DOM/network QA | BLOCKED by environment — Chrome returned `net::ERR_ACCESS_DENIED` for both `http://127.0.0.1:3151/` and `http://localhost:3151/`. |

## Development-audit gate evidence

- `curl -fsSI https://unpkg.com/react-scan@0.5.7/dist/auto.global.js` returned HTTP 200.
- `curl -fsSI https://unpkg.com/react-grab@0.1.48/dist/index.global.js` returned HTTP 200.
- Both scripts appear only in the `NODE_ENV === "development"` branch. Fresh production HTML has no audit script source; direct browser DOM/network inspection is blocked by Chrome's localhost access policy below.

## Production QA handoff and browser blocker

- A fresh `pnpm build` completed successfully before this QA handoff and no build process remained.
- This task started only `pnpm exec next start -H 127.0.0.1 -p 3151`; the server returned HTTP 200 for `/`, and the saved response was checked with `rg -n 'react-(scan|grab)'` (no matches).
- Playwright used the installed `@playwright/test` with `/usr/bin/google-chrome` in a new headless browser. Chrome refused both loopback hostnames before page navigation with `net::ERR_ACCESS_DENIED`, so no DOM/network assertion or screenshot is claimed from a real browser.
- The task-owned server was stopped with SIGINT and a follow-up loopback request confirmed port 3151 no longer accepted connections. The temporary HTML response and incomplete screenshot artifact were removed/not created.
- The repair-verification server on port 3152 was also stopped with SIGINT immediately after its HTTP check.

## Cleanup and worktree safety

- No deletion was performed.
- No `pnpm-lock.yaml` change was needed.
- `git diff --check -- DESIGN.md __tests__/design-system-contract.test.ts app/layout.tsx package.json` completed with no reported whitespace errors.
