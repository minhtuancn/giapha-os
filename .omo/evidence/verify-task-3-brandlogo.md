# Independent verification — Todo 3: shared BrandLogo

Date: 2026-07-18 (UTC)
Verifier: independent read-only agent `/root/verify_todo3`
Verdict: **confirmed**

## Scope checked

- `components/BrandLogo.tsx`
- `components/PublicHeader.tsx`
- `components/DashboardHeader.tsx`
- `app/dashboard/layout.tsx`
- `__tests__/components/BrandLogo.test.tsx`

## Structural and accessibility evidence

- `BrandLogoVariant` is exactly `"public" | "dashboard" | "compact"`.
- All three top-level header contexts import and render the shared primitive: public (`public`), dashboard (`dashboard`), and inactive dashboard (`compact`). No direct `next/image`, `TreeDeciduous`, or `TreePine` branding remains in those header files.
- The canonical asset is `/icon.png`; the source asset is a 512×512 RGBA PNG and the rendered Next Image contract is `width={32}`, `height={32}`, `sizes="32px"`, and `object-contain`.
- The home link has `aria-label={siteName}`, the image has descriptive Vietnamese alt text, a visible focus ring, and `min-h-[44px] min-w-[44px]` for the mobile touch target.
- Public and dashboard wordmarks have explicit dark-mode text classes. The compact variant is intentionally icon-only and the link still retains an accessible name.

## Automated verification

| Command | Result |
| --- | --- |
| `pnpm exec jest __tests__/components/BrandLogo.test.tsx --runInBand` | PASS — 1 suite, 5 tests |
| `pnpm lint` | PASS — exit 0 |
| `pnpm exec tsc --noEmit` | PASS — exit 0 |

The Jest run emitted Node's existing `punycode` deprecation warning only; it did not affect the passing result.

## Runtime / viewport QA

- The required task-owned endpoint `127.0.0.1:3103` was checked with `ss` and `curl`; no listener existed and the connection was refused.
- Therefore no existing task-owned Next server was reachable for the requested 375/768/1280 viewport capture. No browser session or unrelated server was started or altered.
- The only discovered Next processes belong outside this repository (`/home/dev/xaynha-chiphi` on 3050 and an unrelated 8788 process); both were left untouched.

## Limitation

Fresh browser screenshots at 375/768/1280 are not available because the specified task-owned server was absent. Static responsive contracts and focused tests passed; live viewport capture must be repeated once a task-owned server is started for the following UI task.
