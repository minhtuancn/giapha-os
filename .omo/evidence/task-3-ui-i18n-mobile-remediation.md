# Todo 3 — Shared BrandLogo evidence

## Scope

- Added `components/BrandLogo.tsx` with the only permitted variants: `public`, `dashboard`, and `compact`.
- Replaced top-level header branding in `components/PublicHeader.tsx`, `components/DashboardHeader.tsx`, and the inactive-account header in `app/dashboard/layout.tsx`.
- Added a focused component/consumer contract test.

## TDD evidence

1. RED: `pnpm exec jest __tests__/components/BrandLogo.test.tsx --runInBand` failed before implementation because `@/components/BrandLogo` did not exist.
2. GREEN: the same command passed after implementation: 1 suite, 5 tests.

## Automated verification

| Command | Result |
| --- | --- |
| `pnpm exec jest __tests__/components/BrandLogo.test.tsx --runInBand` | PASS — 1 suite, 5 tests |
| `pnpm lint` | PASS — zero warnings allowed |
| `pnpm exec tsc --noEmit` | PASS |

## Contract and adversarial checks

- Every variant renders an accessible link named `Gia Phả OS` to `/`.
- The canonical `/icon.png` image has empty alt text because the link provides the accessible name, and explicit `width="32"` / `height="32"`.
- Every variant keeps `min-h-[44px] min-w-[44px]` interaction targets and dark-mode text classes for text-bearing variants.
- `compact` renders no visible text but retains the accessible link name.
- The consumer test verifies all three top-level consumers and rejects residual `TreeDeciduous` public branding and ad-hoc dashboard `<Image src="/icon.png">` markup.
- A source inventory found no residual competing header branding in the three targeted files.

## Runtime and visual evidence

- Started an owned Next development server on port 3103. `curl http://localhost:3103/` returned HTTP 200 and the rendered HTML contained the accessible `Gia Phả OS` link, `/icon.png` image pipeline, 32px image dimensions, and the 44px target classes.
- Visual browser screenshots at 375/768/1280 could not run in this environment: bundled Playwright browser binaries are absent, and the installed Chrome channel rejected local navigation with `net::ERR_ACCESS_DENIED` for `http://localhost:3103/`. No browser visual success is claimed.
- Dashboard and inactive-account live routes require authenticated states, so their runtime rendering remains covered by source/contract checks until a browser test identity is available.

## Cleanup

- The task-owned server process tree for port 3103 was terminated with TERM after verification.
- `ss -ltn 'sport = :3103'` confirmed that port 3103 is no longer listening.

## Known limitation

- Real-browser viewport screenshots remain blocked by the local browser policy/dependencies, not by a product runtime failure.
