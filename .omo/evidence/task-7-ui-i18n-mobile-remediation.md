# Todo 7 — feature-surface i18n evidence

Date: 2026-07-18

## Scope delivered

- Localized the remaining feature surfaces in `app/` and `components/`: genealogy/tree/lineage/kinship, events/family events/timeline/history/announcements, calendar/feng shui/Tử Vi, graves/cemetery/map, gallery, import/export, notifications, AI, invitations/preferences/families/community/memorial/setup, and admin.
- Added feature-domain namespaces and kept all message trees structurally identical in `messages/vi.json`, `messages/en.json`, and `messages/zh.json`.
- Preserved routes, query parameters, database/API enum values, logs, user-provided values, SVG paths, and test fixtures. Locale-sensitive dates now use the active locale where the UI previously fixed `vi-VN`.

## TDD / regression evidence

1. Added `__tests__/i18n/feature-surface-messages.test.ts` before adding the new feature namespaces.
2. RED: `pnpm test -- --runInBand __tests__/i18n/feature-surface-messages.test.ts` initially failed because the new namespaces were absent.
3. GREEN (final): same command exited 0: 1 suite, 4 tests passed. It verifies representative feature routes/components and complete vi/en/zh catalog shape.

## Final verification

| Command | Exit | Result |
|---|---:|---|
| `pnpm lint` | 0 | ESLint completed with zero warnings allowed. |
| `pnpm exec tsc --noEmit --pretty false` | 0 | TypeScript completed without diagnostics. |
| `pnpm test -- --runInBand __tests__/i18n/feature-surface-messages.test.ts` | 0 | 4/4 focused i18n regression tests passed. |
| JSON full-shape comparison vi → en/zh | 0 | `full locale parity OK`. |
| `git diff --check` | 0 | No whitespace errors. |

## Literal inventory and reviewed allowlist

The final non-API TSX character scan reports 439 Vietnamese-character matches. The changed Todo-7 files with remaining matches are reviewed and intentionally excluded from translation:

- `BotAISettings.tsx`: non-rendered AI test request payload.
- `NguHanhPanel.tsx`, `BatTrachPanel.tsx`, `LaBanSVG.tsx`, `TuViPalaceCard.tsx`: domain/API values used for comparisons, lookup, or color maps; rendered labels use messages.
- `TuViAnalysis.tsx`: backend-facing analysis prompt.
- `KinshipFinder.tsx`: existing Vietnamese semantic-output predicate from `utils/kinshipHelpers`; converting that engine requires a separately scoped relation-code/formatter migration.
- `FamilyBookExport.tsx`, `FamilyNodeCard.tsx`: comment/default domain fallback, not visible static UI.
- `memorial/[id]/page.tsx`: product name `Gia Phả OS`.

Other scan matches belong to completed Todo 5/6 UI, Todo 8 shared primitives (notably `DateInput`), user-provided/runtime data, comments, brand names, or intentional server-action/API error contracts. No user-visible hard-coded Vietnamese string remains in the Todo-7 feature files migrated here.

## Manual QA / browser matrix

- Started `pnpm dev`; Next was ready at `http://localhost:3000`.
- Browser automation could not be run: the configured Chrome DevTools MCP is unavailable and `playwright-cli` is not installed (`/bin/bash: playwright-cli: command not found`).
- Shut down the development process with Ctrl-C (exit 130); no server or test artifact was retained.
- Existing Playwright public spec is not suitable as fallback: it hard-codes port 3501 while `playwright.config.ts` starts port 8765. No stale screenshot was used as evidence.

## Adversarial checks

- Stale locale state: static regression covers all catalog shapes; runtime cookie-switch verification remains deferred to Todo 9/10 because browser automation is unavailable.
- Dirty worktree: inspected `git diff --name-only`; only Todo-7 source, message catalogs, and the focused i18n test were considered. Existing config, node_modules symlinks, `.codegraph`, and agent files were not modified.
- Misleading-success guard: every claimed command above was checked for its exit code; TypeScript was rerun after the concurrent Telegram trigger variable shadow was repaired.
- Flakiness: the focused test was rerun only after catalog/source changes and passed on the final state.

## Risks / follow-up

- Browser route matrix under vi/en/zh and locale-switch reload must be performed by Todo 9/10 once a browser CLI/MCP is available.
- `utils/kinshipHelpers.ts` still produces Vietnamese semantic result text. It needs a deliberate semantic relation-code + locale formatter migration, not literal substitution, to avoid breaking its text-dependent logic.
- Server actions keep their existing Vietnamese error contracts by scope guardrail; a future error-code mapping task can localize those runtime failures safely.

## Independent-verifier remediation (2026-07-18)

- Fixed the `SubscriptionManager` exhaustive-deps warning without suppressing ESLint: `loadSub` is now memoized with `useCallback` and the effect depends on it.
- Localized previously missed visible UI in `PanoramaViewer`, `FamilyDistributionMap`, `RootSelector`, `DuplicateResultsModal`, and `RichNoteEditor` through the new parity-checked `featureUi` namespace.
- Added `__tests__/i18n/feature-literal-inventory.test.ts`. It scans the migrated feature files deterministically, allows only reviewed non-visible values (test prompts, API/domain comparisons, SVG/color-map data, product name, and comments), and has a negative test proving an injected visible Vietnamese literal is rejected.

### Remediation verification

| Command | Exit | Result |
|---|---:|---|
| `pnpm lint` | 0 | No warnings remain. |
| `pnpm exec tsc --noEmit --pretty false` | 0 | TypeScript completed without diagnostics. |
| `pnpm test -- --runInBand __tests__/i18n/feature-literal-inventory.test.ts __tests__/i18n/feature-surface-messages.test.ts` | 0 | 2 suites, 6 tests passed. |
| JSON full-shape comparison vi → en/zh | 0 | `full locale parity OK`. |
| `git diff --check` | 0 | No whitespace errors. |
