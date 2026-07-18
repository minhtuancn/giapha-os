# Adversarial verification — Todo 7 (final re-check)

Date: 2026-07-18

## Verdict

`confirmed` (confidence: high)

All three blockers recorded in the prior independent verification are fixed on the
current worktree. This verification is intentionally limited to Todo 7's static
and focused-Jest acceptance evidence; it does not claim the deferred browser
route matrix.

## Rechecked blockers

| Blocker | Direct evidence | Result |
| --- | --- | --- |
| ESLint hook dependency | `SubscriptionManager` now wraps `loadSub` in `useCallback` with `[t]`; the effect depends on `[loadSub]`. `pnpm lint` exits 0 with `--max-warnings=0`. | confirmed |
| Five missed feature surfaces | `PanoramaViewer`, `FamilyDistributionMap`, `RootSelector`, `DuplicateResultsModal`, and `RichNoteEditor` call `useTranslations("featureUi")`. A Vietnamese-character scan over exactly those five TSX files returned no matches. The `featureUi` keys are present in vi/en/zh and the focused catalog-shape test passes. | confirmed |
| Literal inventory guard | `__tests__/i18n/feature-literal-inventory.test.ts` has a per-file `REVIEWED_ALLOWLIST`, scans the five repaired files plus each documented exception file, and rejects unmatched Vietnamese-character lines. Its independent negative test injects `<button>Chuỗi giao diện chưa dịch</button>` and expects that line to be reported; it is not a self-comparison or a skipped assertion. | confirmed |

## Commands run on current state

| Command | Exit | Result |
| --- | ---: | --- |
| `pnpm lint` | 0 | ESLint clean; no exhaustive-deps warning remains. |
| `pnpm exec tsc --noEmit --pretty false` | 0 | No TypeScript diagnostics. |
| `pnpm test -- --runInBand __tests__/i18n/feature-literal-inventory.test.ts __tests__/i18n/feature-surface-messages.test.ts` | 0 | 2 suites, 6 tests passed. Inventory's allowlist and injected-literal negative case both passed. |
| `git diff --check` | 0 | No whitespace errors. |
| `pnpm exec playwright --version`; `pnpm exec playwright test --list` | 0 | Playwright 1.58.2 can enumerate tests, but no Chromium executable exists at `/home/dev/.cache/ms-playwright/chromium-*/chrome-linux/chrome`. No browser assertion is claimed. |

## Adversarial worktree and scope checks

- The worktree remains materially dirty (138 porcelain entries); the Todo-7 files
  under review are uncommitted. Commands above were rerun after source inspection,
  not accepted from prior evidence.
- `git diff --name-only -- app/api apps/api packages/api-client prisma supabase
  middleware.ts proxy.ts i18n lib/auth utils/supabase package.json pnpm-lock.yaml`
  reported only existing `node_modules` symlink targets under `apps/api` and
  `packages/api-client`; no Todo-7 API/auth/data-contract modification was found.
- The five repaired components have no Vietnamese-character matches at all. This
  is stronger than trusting only their rendered paths and avoids stale-success
  evidence from the prior failed review.

## Reproduction

```bash
pnpm lint
pnpm exec tsc --noEmit --pretty false
pnpm test -- --runInBand \
  __tests__/i18n/feature-literal-inventory.test.ts \
  __tests__/i18n/feature-surface-messages.test.ts
rg -n --glob '*.tsx' '[ÀÁÂÃÈÉÊÌÍÒÓÔÕÙÚĂĐĨŨƠàáâãèéêìíòóôõùúăđĩũơƯưẠ-ỹ]' \
  components/PanoramaViewer.tsx components/FamilyDistributionMap.tsx \
  components/RootSelector.tsx components/DuplicateResultsModal.tsx \
  components/RichNoteEditor.tsx
git diff --check
```

The `rg` command returns no matches for the five repaired components.
