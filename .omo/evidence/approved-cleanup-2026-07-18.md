# Approved constrained cleanup receipt — 2026-07-18

## Authorization and scope

User approval was received to stop only the verified current-session Jest trees
and delete only these ignored build/test artifacts:

- Jest tree roots: `445484`, `499923`, `507082`, `514434`
- Artifact paths: `/home/dev/giapha-os/.next`,
  `/home/dev/giapha-os/coverage`, and
  `/home/dev/giapha-os/test-results`

No source, dependency, lockfile, shared cache, `/tmp`, `.turbo`, `.claude`, or
`node_modules` path was targeted.

## Process verification and termination

Before termination, every process in the four trees was checked for command,
cwd, parent lineage, and ancestor. All had cwd
`/home/dev/giapha-os` and ancestor `codex` PID `429471`.

| Tree root | Verified process IDs |
| --- | --- |
| `445484` | `445484`, `445525`, `445583` |
| `499923` | `499923`, `499925`, `499926`, `499938`, `499964` |
| `507082` | `507082`, `507101`, `507102`, `507133`, `507234` |
| `514434` | `514434`, `514435` |

`SIGTERM` was used first. Processes exited while their respective tree was
being signalled, so no `SIGKILL` was needed or sent. A final process recheck
showed no live PID from the verified set. One intermediate recheck refused to
signal PID `507133` after its parent had already exited; it was not signalled
again and was absent in the final check. This preserved the constraint against
acting on a process that could no longer be proven in scope.

## Artifact verification and deletion

Immediately before deletion:

- `.next/lock` was absent.
- `lsof +D /home/dev/giapha-os/.next` returned no file-descriptor references.
- Git confirmed all targets ignored: `.gitignore` lines 17 (`/.next/`), 14
  (`/coverage`), and 50 (`/test-results/`).
- Target sizes were `.next` 1.1G, `coverage` 5.7M, and `test-results` 2.4M.

Only the three approved paths were removed. Final existence checks confirmed
all three paths are absent. Available disk space increased from 4.5G to 5.6G.

## Protected processes

No signal or filesystem operation targeted protected processes. Final checks
confirmed these remained running:

- PID `507722` (`next start --port 3050` in `/home/dev/xaynha-chiphi`)
- PID `2555630` (root-owned launcher for `next start -H 127.0.0.1 -p 8788`)

PID `8788` itself was not present in either the pre- or post-cleanup `ps`
output; it was not touched.
