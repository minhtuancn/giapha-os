# Independent verification — Task 1 design-system and development-audit baseline

Verified: 2026-07-18 (read-only source and runtime verification; this verifier did not modify product source, dependencies, lockfiles, or build artifacts)

## Verdict

**needs-fix**

The development-only audit-tool gate is independently confirmed, and all requested fresh focused checks pass. The written design-system baseline does **not** yet meet the Task 1 plan in full: it omits named reusable header, button, menu, loading, and error states, and its `BrandLogo` section does not explicitly state that each of the three variants honours dark mode. The current Jest contract is therefore misleadingly weak: it passes while these acceptance criteria remain absent.

## Requirement-by-requirement evidence

| Requirement | Verdict | Evidence |
| --- | --- | --- |
| Seven-section design document | Pass | `DESIGN.md` has exactly the top-level sections 1 through 7: principles; color/surface; typography/content; spacing/components; responsive/mobile-first; layer/motion/accessibility; `BrandLogo`. |
| BrandLogo has only `public`, `dashboard`, `compact` | Pass | `DESIGN.md` section 7 enumerates only those three variants and prohibits a fourth variant for spacing/breakpoint differences. |
| Exact asset/link/name/image/target requirements | Pass | Section 7 requires `/icon.png`, a link to `/`, accessible site name `Gia Phả OS`, intrinsic 32px image, empty image alt, and a 44px by 44px target. |
| BrandLogo dark-mode requirement | **Fail** | Task 1 explicitly requires all three variants to honour dark mode. `DESIGN.md` covers application light/dark semantics generally, but section 7 has no explicit variant-level dark-mode rule. |
| Named reusable header/button/menu/loading/error states | **Fail** | No corresponding named states are documented. The file discusses cards, controls, focus, layers, and motion but does not define header, button, menu, loading, and error component states required by the plan. |
| React Scan and React Grab development-only guard | Pass | `app/layout.tsx:33-46` encloses both external scripts in `process.env.NODE_ENV === "development"`; neither is a package dependency. |
| React Doctor development-only audit command | Pass | `package.json:16` uses pinned `pnpm dlx react-doctor@0.7.8`; it is not listed in dependencies or devDependencies and is not injected into layout markup. |
| No production audit markup | Pass | Fresh production HTTP probe below returned `200` and 149,179-byte HTML with zero matches for `react-scan`, `react-grab`, `react-doctor`, or `unpkg.com`. |

## Fresh verification commands

| Command | Result |
| --- | --- |
| `pnpm exec jest __tests__/design-system-contract.test.ts --runInBand` | Pass — 1 suite, 2 tests. It only asserts selected substrings and development source strings; it does not catch the two documentation omissions above. |
| `pnpm lint` | Pass — exit 0. |
| `pnpm exec tsc --noEmit` | Pass — exit 0. |
| `pnpm exec next start -H 127.0.0.1 -p 3161`, then `curl -fsS http://127.0.0.1:3161/` | Pass — HTTP 200; audit-tool text absent from fresh production HTML. The task-owned server was stopped with Ctrl-C immediately after the probe. |

## Stale state, worktree, and leakage probes

- Build freshness: `app/layout.tsx` (04:12 UTC), `package.json` (04:03 UTC), and `DESIGN.md` (04:02 UTC) predate `.next/BUILD_ID` (04:26 UTC), so the production HTML came from a build newer than the audited Task 1 source changes.
- Worktree is dirty, including unrelated generated package links and files outside Task 1. This verification did not reset, clean, or attribute those changes to Task 1. `git diff --check` exited 0 for the current worktree.
- Source search was limited to application/config/package inputs and found only the two guarded layout URLs plus the local audit command; `pnpm why react-scan react-grab react-doctor` produced no installed dependency paths.
- Existing unrelated `next-server` processes on other ports were left untouched. The probe used the unique port `3161` and stopped its own server.
- No long build was rerun: a verified, newer production build already existed, while focused Jest, lint, TypeScript, and an actual production HTTP surface were rerun fresh.

## Browser limitation

Chrome browser DOM/network inspection remains unavailable in this environment because Chrome rejects local loopback navigation with `net::ERR_ACCESS_DENIED` (the prior task evidence records both `127.0.0.1` and `localhost`). This is an environment browser-policy limitation, not a claimed browser pass. The independent source inspection plus fresh production HTTP HTML probe confirms the absence of audit markup without relying on that unavailable browser surface.

## Required correction

Add concise, named reusable states for header, button, menu, loading, and error to `DESIGN.md`, and state explicitly that every `BrandLogo` variant honours light/dark mode. Strengthen `__tests__/design-system-contract.test.ts` so those two requirements cannot regress behind a passing substring-only test.
