# Task 12 — Build and Jest diagnostic evidence

Started: 2026-07-18

## Scope

- Reproduce or conclusively document the Next.js tracing-root warning and the Jest open-handle warning.
- Change `next.config.ts` or Jest lifecycle code only if an isolated reproduction proves a minimal fix.

## Baseline

- `next.config.ts`, `jest.config.js`, and `__tests__/setup.ts` have no local diff at diagnostic start.
- The shared workspace is dirty outside this task; those changes are preserved.
- A pre-existing `pnpm exec jest --runInBand --detectOpenHandles` process (PID 445484 tree) was already running. It is not owned by this task and was not terminated.

## Hypotheses

1. **Tracing warning:** Next resolves the tracing root to a parent workspace because the repository contains a workspace lockfile or parent lockfile. Evidence: an isolated `next build` prints the warning and identifies the competing lockfile. If true, fix: `outputFileTracingRoot`.
2. **Tracing warning is stale/misleading:** a prior build was launched from another working directory or build state; an isolated clean build from this repository does not print it. Evidence: fresh build output lacks the warning. If true, fix: none.
3. **Jest open handle:** a test creates a real resource (Redis/server/timer) and does not close it. Evidence: a serial `--detectOpenHandles` run reports a handle stack. If true, fix: lifecycle cleanup.
4. **Jest warning is stale/misleading:** an abandoned test process or external timeout, rather than the test suite, produced the observed warning. Evidence: a fresh bounded serial run exits without the warning/handle report. If true, fix: none.

## Commands and observations

Secrets are not recorded.

### Initial reproduction — tracing-root warning

Command: `env NEXT_TELEMETRY_DISABLED=1 timeout --signal=TERM --kill-after=15s 240s pnpm build`

Observed Next output before compilation:

```text
⚠ Warning: Next.js inferred your workspace root, but it may not be correct.
 We detected multiple lockfiles and selected the directory of /home/dev/package-lock.json as the root directory.
 To silence this warning, set `outputFileTracingRoot` in your Next.js config, or consider removing one of the lockfiles if it's not needed.
 Detected additional lockfiles:
   * /home/dev/giapha-os/pnpm-workspace.yaml
```

The command later failed with `ENOSPC: no space left on device, write`; that failure is independent of the warning.

### Configuration-load verification — tracing-root warning absent

Command: `env NEXT_TELEMETRY_DISABLED=1 timeout --signal=TERM --kill-after=15s 600s pnpm build`

Observed output:

```text
✔ Generated Prisma Client (v5.22.0) ...
▲ Next.js 16.2.6 (webpack)
- Environments: .env.local, .env

  Creating an optimized production build ...
✓ Compiled successfully in 2.9min
ELIFECYCLE Command failed (exit 143)
```

The prior tracing-root warning did not recur. The process was terminated after compilation, before Next completed all build phases, so this is configuration-load and compile evidence, not a full green-build result.

### Clean full-build verification — tracing-root warning absent

After approved cleanup removed `.next` and restored 5.6 GB free space:

Command: `env NEXT_TELEMETRY_DISABLED=1 timeout --signal=TERM --kill-after=15s 900s pnpm build`

Observed result: exit code `0`.

```text
✔ Generated Prisma Client (v5.22.0) ...
▲ Next.js 16.2.6 (webpack)
✓ Compiled successfully in 108s
Finished TypeScript in 24.1s ...
✓ Generating static pages using 9 workers (100/100) in 1920ms
Finalizing page optimization ...
Collecting build traces ...
ƒ Proxy (Middleware)
ƒ  (Dynamic)  server-rendered on demand
```

No tracing-root warning appeared anywhere in the complete build. `.next` exists after the command and no `pnpm build` or Next build process remains.

### Jest open-handle diagnosis

- At the initial snapshot, `pnpm exec jest --runInBand --detectOpenHandles` (PID 445484 process tree) had already been running for more than 15 minutes.
- It had no child test-worker process or listening socket. A second long-running serial Jest process also predated this task.
- Therefore the observed warning cannot be attributed to a specific test or teardown safely. No Jest setup/configuration was changed.

## Changes

- `next.config.ts`: set `outputFileTracingRoot` to the repository directory. This is the exact configuration Next requested in the isolated build warning; no lockfile was removed.
- Jest teardown: unchanged; no clean causal reproduction exists.
