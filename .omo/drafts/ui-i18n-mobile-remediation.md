---
slug: ui-i18n-mobile-remediation
status: plan-complete
intent: clear
pending-action: await user decision to start implementation or request high-accuracy plan review
approach: Preserve the existing visual language by extracting a lightweight DESIGN.md, then remediate shared responsive branding and migrate every user-visible interface string to next-intl in bounded feature slices.
---

# Draft: ui-i18n-mobile-remediation

## Components (topology ledger)
<!-- Lock the SHAPE before depth. One row per top-level component that can succeed or fail independently. -->
<!-- id | outcome (one line) | status: active|deferred | evidence path -->
| C1 | Root landing is publicly reachable without weakening protected-route authorization. | active | middleware.ts:6-17,92-142; __tests__/middleware.test.ts |
| C2 | Existing UI becomes governed by a documented design system and one responsive brand primitive. | active | app/globals.css; components/PublicHeader.tsx; components/DashboardHeader.tsx |
| C3 | Header controls, menus, language selector, and touch targets render without overflow at mobile/tablet/desktop widths. | active | components/DashboardHeader.tsx; components/HeaderMenu.tsx; components/LanguageSwitcher.tsx |
| C4 | Vietnamese, English, and Chinese render complete user-facing copy without mixed-language core flows. | active | messages/{vi,en,zh}.json; app; components |
| C5 | Automated localization/responsive checks prevent regressions and Next/Jest hygiene warnings are either fixed or evidenced. | active | e2e/comprehensive-test.spec.ts; next.config.ts; jest.config.js |

## Open assumptions (announced defaults)
<!-- Record any default you adopt instead of asking, so the user can veto it at the gate. -->
<!-- assumption | adopted default | rationale | reversible? -->
| Design direction | Preserve the current warm stone/amber genealogy identity; codify rather than visually redesign it. | User selected B without supplying a replacement reference. | Yes |
| Brand mark | Use existing public/icon.png as the sole mark, with accessible text fallback. | The asset is valid 512px and currently conflicts with the generic public tree icon. | Yes |
| i18n migration | Translate every user-visible React page/component; retain API logs, machine codes, and proper nouns unless rendered to users. | Avoids mixed UI while preserving external API contracts. | Yes |
| Test strategy | TDD for regressions and tests-after for code-path coverage; all QA agent-executed. | Existing Jest/Playwright infrastructure supports both. | Yes |
| React audit tooling | Add dev-only react-grab, react-doctor, and react-scan behind development guards. | Required by the selected frontend workflow; must not enter production bundles. | Yes |

## Findings (cited - path:lines)
 - Root is not in PUBLIC_ROUTES, so unauthenticated `/` redirects to `/login`: middleware.ts:6-17,92-112.
 - Landing receives `t` but aliases it `_t` and renders hard-coded Vietnamese: app/page.tsx:8-15; components/LandingPage.tsx:13-89.
 - Branding and mobile behavior conflict between the public and dashboard headers: components/PublicHeader.tsx:38-84; components/DashboardHeader.tsx:23-66.
 - Locale message structures are equal (561 leaf keys each), while user-visible literals remain across most TSX files: messages/{vi,en,zh}.json; audit evidence from 2026-07-18.
 - Existing E2E locale assertions only look for a few translated terms and do not reject Vietnamese leakage: e2e/comprehensive-test.spec.ts:265-292.
 - Next warns about workspace tracing root and deprecated middleware convention; Jest reports an open-handle worker warning: next.config.ts; middleware.ts; pnpm test output 2026-07-18.

## Decisions (with rationale)
 - Include root-public-route repair as a security-preserving allowlist addition with regression tests; do not loosen dashboard/API matching.
 - Extract `DESIGN.md` first and add shared `BrandLogo`; its only variants are `public`, `dashboard`, and `compact`, all link to `/`, use `/icon.png`, maintain a 44px target, and expose the configured site name accessibly.
 - Use a systematic i18n inventory and migrate visible UI by feature domain, adding keys concurrently to all three message files.
 - Add exact localized UI assertions and viewport interaction tests; screenshots/log-only checks do not qualify.
 - Replace unverified landing usage metrics and placeholder featured families with neutral localized coming-soon copy; do not present invented product claims as facts.
 - Treat tracing-root and Jest-teardown work as a separately gated diagnostic: change neither without reproduced, recorded evidence; UI/i18n acceptance does not depend on this optional hygiene work.

## Scope IN
 - Public landing access, consistent responsive branding, header/menu accessibility, full visible UI localization, tests, and the directly observed Next/Jest hygiene findings.

## Scope OUT (Must NOT have)
 - No database, schema, API response-contract, authentication-token, or business-feature changes.
 - No visual rebrand, logo redesign, or new product features.
 - No modification of pre-existing dirty-worktree paths unless the implementation necessarily overlaps and the diff is confirmed task-owned.

## Open questions
 - None. User selected the design-system extraction approach (B); reversible implementation details use the recorded defaults.

## Approval gate
status: plan-complete
<!-- When exploration is exhausted and unknowns are answered, set status: awaiting-approval. -->
<!-- That durable record is the loop guard: on a later turn read it and resume at the gate instead of re-running exploration. -->
