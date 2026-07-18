# Independent verification — Task 12 build/test hygiene
Verified: 2026-07-18 (read-only inspection; no process, cache, source, or lockfile was removed or changed by this verification)

## Verdict

**confirmed** for the implemented hygiene change and the evidence requested by Task 12.

## Independent checks

| Check | Result | Evidence |
| --- | --- | --- |
| Intended tracing root | Pass | `next.config.ts:10` sets `outputFileTracingRoot: resolve(__dirname)`. Resolved from this repo it is `/home/dev/giapha-os`. |
| Built artifact applied that value | Pass | Current `.next/required-server-files.json:108` contains `"outputFileTracingRoot": "/home/dev/giapha-os"`; its config root and `appDir` are also the repository at lines 311 and 315. |
| Source/artifact freshness | Pass | `next.config.ts` mtime: `04:02:57 UTC`; full-build artifacts `.next/BUILD_ID` / `.next/trace-build`: `04:26:10` / `04:26:59 UTC`; Task 12 evidence was written at `04:27:25 UTC`. The artifact is newer than the config and evidence describes that build. |
| Full build outcome and warning | Pass from recorded command evidence | `.omo/evidence/task-12-ui-i18n-mobile-remediation.md` records the exact isolated `pnpm build`, exit `0`, completion through `Collecting build traces`, and no tracing-root warning. This verifier did not rerun a writing build because the requested scope prohibits cache alteration. |
| Build state hygiene | Pass | `.next/lock` is absent; no `next build` process was found. A repo-cwd `next-server` exists but is a server, not a build owner; no lock was present. |
| Lockfile safety | Pass | The repository retains both `pnpm-lock.yaml` and `package-lock.json`; `git diff --diff-filter=D -- '*lock*'` is empty. The parent `/home/dev/package-lock.json` still exists and was only inspected. |
| Jest teardown safety | Pass | `git diff -- jest.config.js __tests__/setup.ts` is empty. Task 12 evidence explicitly leaves Jest lifecycle code unchanged because no owning handle/suite was reproduced. |
| Dirty-worktree isolation | Pass | The worktree has unrelated tracked and untracked changes (including packages' generated `node_modules` links). The Task 12 production diff is limited to adding the `path` import and `outputFileTracingRoot` in `next.config.ts`; no unrelated changes were attributed to this task. |

## Configuration-focused validation

CodeGraph returned current `next.config.ts` source and confirms line 10 is in the live configuration. A direct TypeScript transpilation check of that file succeeded, and Node path resolution from the repository returned `/home/dev/giapha-os` for both `process.cwd()` and the configured directory.

## Scope caveat

The recorded successful build used the normal output mode. The Dockerfile does set `DOCKER_BUILD=1` and copies `.next/standalone`, but a fresh Docker/standalone build was not retained in Task 12 evidence. This is not a defect in the tracing-root setting: it is a remaining deployment verification gap that should be covered by the final Docker smoke/build gate, without changing this task's source.
