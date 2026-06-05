# Project Audit and Fixes Design

## Goal

Bring the project to a reliable baseline, then audit core modules for concrete defects and operational risks. The first success criterion is clean local verification for lint, TypeScript, Jest, and production build. Deeper changes must be evidence-based and scoped.

## Current Evidence

- `pnpm exec tsc --noEmit --pretty false` passes.
- `pnpm exec jest --runInBand` passes: 39 suites, 550 tests.
- `pnpm build` passes, with warnings for `process.env.NEXT_RUNTIME` conflict and deprecated `middleware` convention.
- `pnpm lint` fails because it scans `.claude/worktrees`, reports `require()` imports in `lib/storage/index.ts`, and treats unused warnings as fatal via `--max-warnings=0`.
- The working tree already contains many unrelated modified and untracked files. Fixes must not revert or overwrite them.

## Scope

### Phase 1: Stabilize Baseline

Fix validation blockers that are already reproducible:

- Update ESLint ignores so local agent worktrees and generated outputs are not linted.
- Replace `require()`-based provider loading in `lib/storage/index.ts` with lint-compliant TypeScript imports while preserving provider selection by `STORAGE_PROVIDER`.
- Remove or intentionally prefix unused imports/arguments that currently fail lint in project source.
- Remove the `NEXT_RUNTIME` DefinePlugin override in `next.config.ts` if verification confirms it only creates build warnings and is not needed for client bundling.

### Phase 2: Module Audit

Review these areas in order:

- Auth and route protection: middleware/proxy behavior, role redirects, API auth header propagation, token revocation assumptions.
- Storage and upload: local/minio provider boundaries, server/client separation, upload route coverage, public URL generation.
- API routes: validation consistency, pagination patterns, error response shape, duplicated endpoints.
- i18n and UI routes: missing locale keys, detail pages, public/community flows, stale imports.

Each finding must include the file path, root cause, risk, proposed fix, and verification command.

### Phase 3: Hardening

Propose targeted improvements only when supported by evidence:

- Build and CI commands that avoid generated/cache directories.
- Security headers and environment variable validation.
- Test gaps for flows not covered by the existing Jest suite or Playwright specs.
- Migration/schema/type synchronization checks.

## Non-Goals

- No broad redesign, feature expansion, dependency upgrades, or formatting churn.
- No destructive git operations.
- No changes to user-owned working tree edits unless required to fix verified failures.
- No production behavior changes without a clear test or build signal.

## Verification Strategy

Run the smallest relevant command after each fix, then run the full baseline:

- `pnpm exec eslint <changed paths> --ext .ts,.tsx,.js,.jsx --max-warnings=0`
- `pnpm lint`
- `pnpm exec tsc --noEmit --pretty false`
- `pnpm exec jest --runInBand`
- `pnpm build`

Playwright runs are reserved for UI or route behavior changes because they are slower and may require seeded auth state.

## Risks and Mitigations

- Dirty working tree: inspect diffs before editing touched files and keep patches minimal.
- Lint fixes can hide real problems: remove unused code when clearly dead; use `_` prefixes only when the argument is required by an interface.
- Build config changes can affect deployment: verify with `pnpm build` and preserve existing fallbacks unless a warning has a confirmed source.
- Middleware migration may be broader than baseline cleanup: treat `middleware` to `proxy` as a separate hardening task unless it is needed for current build success.
