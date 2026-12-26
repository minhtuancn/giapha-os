# GiaPha OS family-scope and UX PR audit

Date: 2026-09-27

## Goal and constraints

Verify and finish work already represented by PR #2 (`fix/ui-navigation-and-woodpecker-ci`) and PR #3 (`fix/security-batch-update-family-scope`) against current `main`. Preserve unrelated dirty worktree changes. Keep the PRs separate by scope, update the existing PR rather than create duplicate fixes, and keep them draft until relevant checks actually execute. Do not merge, deploy, push to `main`, or modify production data.

The requested review includes P0 tenant isolation/authorization, P1 member creation and lineage UI/role behavior, localization/accessibility/navigation, and package-manager/CI alignment. Broader workflows (relationships, branches, search, member detail, graves, events, import/export, role management) are audit targets only; changes are limited to evidence-backed defects and tests. Do not perform a broad theme migration.

## Current evidence

- Local branch: `fix/product-ux-production-polish` at `592fc24`; `origin/main` is `9bce7a1`.
- Worktree has pre-existing changes in `apps/api/node_modules/fastify`, `apps/api/package.json`, `package.json`, and `pnpm-lock.yaml`; preserve them without staging or overwriting.
- PR #2 and PR #3 are open, draft, and mergeable. Their heads include the expected changes; no duplicate branch should be created.
- Current PR GitHub Actions jobs failed with `runner_id=0` and empty `steps`; this proves no runner executed their scripts. Woodpecker reports failed, but its detail page was inaccessible during discovery.
- `pnpm` is 10.31.0 locally. No tests or build were run during discovery.
- A GitHub credential embedded in the configured `origin` URL was exposed by command output. Do not repeat or use that value; user must rotate/revoke it before further authenticated remote operations.

## Design and work sequence

1. **P0 — Security review of existing PRs and adjacent paths.** Review PR #3's family-context resolution, server-side role check, adapter tenant constraint, allowlist and tests. Review PR #2's membership-derived family selection, parent validation and role handling; compare UI permissions with API enforcement. Audit relevant family-scoped routes/components in requested workflows for concrete unscoped reads/writes, client-trusted family IDs, missing membership checks, or role mismatches. Add regression tests before fixes. Do not infer vulnerabilities from `getDb()` usage alone; verify data path, adapter behavior, membership checks, and impact.
2. **P1 — UI and CI verification.** Verify all three locale JSON files and namespaces, responsive/keyboard/accessibility behavior from code/tests, and Woodpecker's pnpm/frozen-lockfile commands against package scripts. Make only changes required by verified defects; no wholesale visual redesign.
3. **Verify and review.** Run focused tests first, then applicable lint, typecheck, test suite and build with local dependencies. Record commands and actual exit status. Check GitHub/Woodpecker again only after runner/token access is safe. Keep PRs draft if CI cannot run or critical findings remain. Do not claim visual/E2E verification without a working app/browser run.
4. **Handoff.** Update relevant existing PR descriptions with confirmed scope and actual test evidence. No merge or deploy. Record unverified broader flows as prioritized backlog rather than asserting they are complete.

## Acceptance criteria

- No batch person write runs without a server-resolved membership-bound family context and an authorized family role; database update is family-scoped and restricted to lineage fields.
- Add-member page derives selectable family only from signed-in memberships, requires an explicit choice for multiple families, scopes branch/person reads to that family, and preselects only a parent in that family. API remains the security boundary.
- Lineage preview remains available to viewers; only roles allowed by the active family API permission can see/use apply. Read-only explanation uses correct translations in vi/en/zh.
- Guest navigation labels are localized, desktop/mobile menu does not duplicate at tablet widths, and icon-only links have accessible names; tests cover relevant states.
- Locale files parse and contain matching new keys under component-used namespaces. CI uses pnpm 10.31.0 and frozen lockfile consistently with workspace scripts.
- Every confirmed security defect has a regression test. Pre-existing local changes remain untouched. No merge/deploy/production data change occurs.
- Report only checks that actually ran; if infrastructure blocks checks, preserve draft status and state the blocker precisely.

## QA scenarios

- Batch update: missing/invalid family context; member role; editor in one of several families; requested foreign family; allowed fields only; foreign-family person ID; malformed payload/value types.
- Add member: zero, one, and multiple memberships; unknown family slug/ID; foreign parent ID; read-only role; valid parent and branch within selected family.
- Lineage: viewer computes preview without write control; editor/admin of active family applies; editor of another family cannot apply; failed API response remains visible and localized.
- Navigation: vi/en/zh guest label, widths below/at/above breakpoints, keyboard traversal, accessible name for admin icon.
- CI: pnpm frozen install, script alignment, and actual runner execution where infrastructure permits.

## Risks and rollback

- Tenant/role changes can block legitimate writes if family context semantics differ by auth mode; use existing auth/adapter helpers and regression tests. If a fix breaks expected family flows, revert only that PR commit/change and leave the PR draft.
- Existing local package/lockfile edits may be user work; never stage, reset, or regenerate them. Run package commands only if they do not alter those files unexpectedly; inspect status after verification.
- Runner failures are an infrastructure blocker until logs show executed steps. Avoid weakening checks to make CI green.
- Do not use exposed remote credential. Rotate it, then authenticate via a credential-safe GitHub CLI mechanism before updating remote PRs.

## Evidence to retain

PR states and diffs vs current `main`; file/line references for confirmed findings; focused test output; lint/typecheck/build output with exit codes; CI job runner/step details; final clean-scope diff and preserved worktree status; PR links and draft state.
