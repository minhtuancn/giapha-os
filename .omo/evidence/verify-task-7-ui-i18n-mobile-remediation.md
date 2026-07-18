# Adversarial verification — Todo 7

Date: 2026-07-18

## Verdict

`needs-fix` (confidence: high)

The executor's focused catalog test and TypeScript check pass, and the Todo-7 diff
does not alter API/auth/data contracts.  However, the Todo's acceptance criterion
requires an inventory with only reviewed non-visible/user-data/test-only exceptions.
The current tree contains multiple visible Vietnamese literals that are neither
localized nor listed in the executor's allowlist.  The claimed lint pass is also
not reproducible.

## Independent evidence

| Check | Command | Result |
| --- | --- | --- |
| Whitespace | `git diff --check` | pass (exit 0) |
| Focused test | `pnpm test -- --runInBand __tests__/i18n/feature-surface-messages.test.ts` | pass: 1 suite, 4 tests |
| Catalog shape | sorted leaf-path/type comparison of `messages/vi.json` to `en.json` and `zh.json` | pass: 2,402/2,402 leaves each |
| TypeScript | `pnpm exec tsc --noEmit --pretty false` | pass (exit 0) |
| Lint | `pnpm lint` | **fail (exit 1)**: `components/SubscriptionManager.tsx:87:6`, `react-hooks/exhaustive-deps`, missing `loadSub` dependency |
| Scope guard | `git diff --name-only -- app/api apps/api packages/api-client prisma supabase middleware.ts proxy.ts i18n lib/auth utils/supabase package.json pnpm-lock.yaml` | only pre-existing node_modules symlink target changes; no Todo-7 API/auth/data/design modification found |

## Blocking literal leaks (current source)

These are rendered text, attributes, or dynamic UI tooltips.  They are not
internal logs, API codes, database enums, SVG path data, tests, or user-provided
values, and none is named in the executor evidence allowlist.

| File | Lines | Visible literal(s) |
| --- | ---: | --- |
| `components/PanoramaViewer.tsx` | 9 | `Đang tải toàn cảnh 360°...` |
| `components/FamilyDistributionMap.tsx` | 139–142 | fallback `Tỉnh ${id}` and tooltip `${count} thành viên` |
| `components/RootSelector.tsx` | 23–24 | `Chọn người...`, `Gốc hiển thị` |
| `components/DuplicateResultsModal.tsx` | 47, 53, 62, 102 | title, close ARIA label, empty state, ignore action |
| `components/RichNoteEditor.tsx` | 14, 80–112, 123, 129 | default placeholder, toolbar titles/labels, ARIA fallback, character counter |

The current test only checks full catalog shape plus a representative subset of
routes/components.  It has no literal-inventory assertion or reviewed allowlist,
so it cannot fail for the leaks above.  This is insufficient for Todo 7's stated
failure scenario.

## Dirty-worktree and stale-success checks

- Worktree is materially dirty (124 modified tracked paths and untracked agent/evidence
  files). The reviewed Todo-7 source and test files are uncommitted; no historical
  fixed point isolates the executor work.
- The executor evidence claims `pnpm lint` exited 0, but the same command now exits 1.
  The failure is in a Todo-7-modified component, so it cannot be accepted as unrelated
  state without a fresh green lint run after repair.
- The executor's `439`-match scan/allowlist is only prose in
  `.omo/evidence/task-7-ui-i18n-mobile-remediation.md`; no checked inventory script
  or test is present in the diff.

## Manual browser QA limitation

`pnpm exec playwright --version` reports Playwright 1.58.2 and `playwright test
--list` can enumerate tests, but Chromium is not installed:

```text
/home/dev/.cache/ms-playwright/chromium-1208/chrome-linux/chrome: absent
```

Therefore real Playwright/Chrome route QA was not available. No browser behavior
is claimed; static and Jest evidence does not compensate for the Todo's route
matrix QA requirement.

## Reproduction

```bash
pnpm lint
rg -n --glob '*.tsx' '(Đang tải toàn cảnh 360|thành viên`|placeholder="Chọn người|label="Gốc hiển thị|Thành viên trùng lặp|Không tìm thấy cặp|aria-label="Đóng"|Bỏ qua cặp này|Thêm thông tin bổ sung|title="Đậm|Hỗ trợ Markdown|ký tự)' app components
pnpm test -- --runInBand __tests__/i18n/feature-surface-messages.test.ts
pnpm exec tsc --noEmit --pretty false
git diff --check
```

## Required repair before re-review

1. Localize the listed visible literals with domain message keys in vi/en/zh (or
   document a genuinely permitted non-visible exception, which these are not).
2. Add a deterministic literal inventory and explicit allowlist test/script that
   fails for a newly introduced visible Vietnamese literal.
3. Repair the `SubscriptionManager` hook warning and rerun lint.
4. Install/provide a browser runtime and execute the required route matrix when
   the dependent Todo 10/11 verification wave is reached.
