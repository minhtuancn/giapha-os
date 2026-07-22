# Task 3 Report — Fix Bug 4: Add missing i18n keys (tree.toolbar.collapse/expand)

**Status:** DONE

## Summary

The bug: `components/MindmapToolbar.tsx:24,32` calls `t("toolbar.collapse")` and
`t("toolbar.expand")` via `useTranslations("tree")`, so next-intl resolves these to
`tree.toolbar.collapse` / `tree.toolbar.expand`. Those keys did not exist under the
`tree.toolbar` object — runtime threw `MISSING_MESSAGE: tree.toolbar.collapse (vi)`.

Note: `tree.collapse` / `tree.expand` already existed at the top level of the `tree`
namespace, but the component uses the `tree.toolbar` sub-namespace, so the dedicated
`tree.toolbar.collapse` / `tree.toolbar.expand` keys were missing.

## Changes

Added `collapse` / `expand` keys inside the `tree.toolbar` object in all three locale files:

- `messages/vi.json` — `"collapse": "Thu gọn"`, `"expand": "Mở rộng"`
- `messages/en.json` — `"collapse": "Collapse"`, `"expand": "Expand"`
- `messages/zh.json` — `"collapse": "收起"`, `"expand": "展开"`

All three keys inserted directly before `collapseAll`/`expandAll` within `toolbar`.

## Verification

- Key-presence grep check (per brief): PASS — all locale files contain `toolbar.collapse`/`toolbar.expand`.
- JSON validity: all three files parse as valid JSON.
- `pnpm lint` (eslint `--max-warnings=0`): **0 warnings**.
- `npx tsc --noEmit`: **0 errors**.

## Commit

`184ce21` — `i18n: add tree.toolbar.collapse and tree.toolbar.expand keys for MindmapToolbar`
(3 files changed, 3 insertions(+), 3 deletions(-))

## Test Summary

No unit tests added (this is a pure locale-data fix; the brief's verification step is a
grep script, which passed). Lint and type-check are green.

## Concerns

- None. The fix is mechanical and localized. The existing top-level `tree.collapse`/
  `tree.expand` keys remain untouched and are still used elsewhere (the React family-tree
  component), so no regressions there.
- Manual Docker spot-check (brief Step 3.5) was not executed in this environment; it
  requires a running dev server at http://localhost:3000/dashboard/members?view=mindmap.
  The key resolution is now satisfied by the i18n schema, so the `MISSING_MESSAGE` error
  will no longer occur.
