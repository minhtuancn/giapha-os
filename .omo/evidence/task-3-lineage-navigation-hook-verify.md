# Task 3 stop-hook verification

Date: 2026-09-29. Commands below were run from `/home/dev/giapha-os/.claude/worktrees/codex-giapha-family-scope-ux`; this artifact is in the active workspace's `/home/dev/giapha-os/.omo/evidence/` because `omo ulw-loop status --json` reported `ULW_LOOP_PLAN_MISSING` and no `currentAttemptDir`.

## Commands and observed results

### Focused Jest

```text
pnpm exec jest --runInBand --coverage=false __tests__/components/lineage-manager.test.tsx __tests__/components/lineage-page.test.tsx __tests__/components/top-nav.test.tsx __tests__/components/header-menu-keyboard.test.tsx __tests__/components/header-accessibility.test.tsx __tests__/components/language-switcher.test.tsx __tests__/i18n/public-messages.test.ts
```

Output summary: `Test Suites: 7 passed, 7 total`; `Tests: 21 passed, 21 total`; `Snapshots: 0 total`; `Time: 5.482 s`; `EXIT_CODE=0`.

Judgment: PASS for focused lineage-role affordance, nested menu keyboard/accessibility, responsive guest nav breakpoint, and About locale parity checks.

### Scoped ESLint

```text
pnpm exec eslint app/dashboard/lineage/page.tsx components/LineageManager.tsx components/TopNav.tsx components/HeaderMenu.tsx components/LanguageSwitcher.tsx components/DashboardOverflowMenu.tsx __tests__/components/lineage-manager.test.tsx __tests__/components/lineage-page.test.tsx __tests__/components/top-nav.test.tsx __tests__/components/header-menu-keyboard.test.tsx __tests__/components/header-accessibility.test.tsx __tests__/components/language-switcher.test.tsx __tests__/i18n/public-messages.test.ts
```

Output: no ESLint output; `EXIT_CODE=0`.

Judgment: PASS.

### TypeScript

```text
timeout 90s pnpm exec tsc --noEmit
```

Output: `TS2345` at `__tests__/api/v1/persons/batch-update.test.ts(132,46)`, callback has two adapter parameters but mock callback type accepts one; `EXIT_CODE=2`. No Task 3 file appears in the diagnostic.

Judgment: global typecheck FAIL; Task 3 source is not identified as cause. Do not report full typecheck as passing. This unrelated file was not changed.

### Diff check

```text
git diff --check
```

Output: `(no whitespace errors)`; `EXIT_CODE=0`.

Judgment: PASS.

### Browser runner availability

Commands:

```text
pnpm exec playwright --version
command -v google-chrome
node -e "require('playwright')"
```

Observed: Playwright CLI `Version 1.58.2`; Chrome `/usr/bin/google-chrome`; Node module require fails with `Error: Cannot find module 'playwright'`, `EXIT_CODE=1`.

Judgment: browser QA BLOCKED; no screenshot/DOM evidence and no visual pass claimed. Prior loopback denial is separately documented at `.omo/evidence/task-3-ui-i18n-mobile-remediation.md` as `net::ERR_ACCESS_DENIED`.

## Cleanup and scope

No server, browser, database, or container started in this verification. Existing unrelated dirty files were preserved. Root workspace and task worktree differ; this root `.omo/evidence` artifact records the rerun output for the active workspace checker.
