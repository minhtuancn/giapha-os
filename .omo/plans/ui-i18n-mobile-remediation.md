# ui-i18n-mobile-remediation - Work Plan

## TL;DR (For humans)
**What you'll get:** The public home page will open without logging in; headers will use one responsive logo and remain usable on phones. The entire visible interface will use complete Vietnamese, English, and Chinese copy, protected by automated regression tests.

**Why this approach:** We first codify the existing visual language, then improve shared components once and reuse them. This fixes the mobile/logo problem at its source and makes future screens less likely to reintroduce mixed-language UI.

**What it will NOT do:** It will not change family data, permissions, APIs, authentication policy, or replace the current brand. Unverified marketing figures and placeholder family cards will become neutral localized content rather than claims.

**Effort:** XL
**Risk:** Medium - wide UI-string migration and request-boundary rename require route-by-route regression coverage.
**Decisions to sanity-check:** Keep the current warm genealogy visual identity; use the existing icon asset; make compact-header controls available through an accessible overflow menu instead of removing features.

Your next move: choose whether to start implementation now or request the optional high-accuracy plan review first. Full execution detail follows below.

> TL;DR (machine): XL, medium risk; design system + responsive brand/header + full visible i18n migration + regression coverage, with conditional build-hygiene diagnosis.

## Scope
### Must have
- Make `/` public while retaining the existing protected-route allowlist and authorization behavior.
- Create a root `DESIGN.md` that codifies the existing warm genealogy identity, responsive breakpoints, touch-target rule, z-index scale, typography, colors, and reusable component states.
- Use one accessible `BrandLogo` primitive throughout public, dashboard, and inactive-account headers.
- Make public/dashboard headers and their menus responsive and keyboard/touch accessible at 375px, 768px, and 1280px.
- Localize all user-visible React/page strings in `app/` and `components/`, including labels, placeholders, dialogs, validation/toast/error copy, and ARIA labels, in vi/en/zh.
- Add machine-enforced message parity, locale-leakage, interaction, and viewport regression coverage.
- Migrate the Next 16 request interception convention to `proxy.ts`, fix the tracing-root warning using the repository root, and diagnose any reproducible Jest open-handle warning.
### Must NOT have (guardrails, anti-slop, scope boundaries)
- Must not alter database schemas, RLS, API response contracts, authentication policy, family data, or translation selection semantics.
- Must not introduce a visual rebrand, a generated replacement logo, or unreferenced raw design tokens.
- Must not retain unverified marketing metrics or placeholder family records as production claims; use neutral localized content instead.
- Must not hide overflowing UI globally; responsive layout and information architecture must solve the source overflow.
- Must not commit, push, or overwrite the existing dirty worktree without a separate user request.

## Verification strategy
> Zero human intervention - all verification is agent-executed.
- Test decision: TDD for public-route, logo/header, and locale-leak regressions; tests-after for systematic literal migration + Jest/Playwright.
- Evidence: `.omo/evidence/task-1-ui-i18n-mobile-remediation.md` through `.omo/evidence/task-12-ui-i18n-mobile-remediation.md`, plus generated Playwright screenshots/traces outside version control.
- Per implementation task run focused Jest/Playwright first; at wave boundaries run `pnpm lint`, `pnpm exec tsc --noEmit`, `pnpm test`, and affected Playwright specs. A production build runs only after no concurrent Next process owns `.next`.

## Execution strategy
### Parallel execution waves
> Target 5-8 todos per wave. Fewer than 3 (except the final) means you under-split.

### Dependency matrix
| Todo | Depends on | Blocks | Can parallelize with |
| --- | --- | --- | --- |
| 1 | none | 2-12 | none |
| 2 | none | 10 | 3-9, 12 |
| 3 | 1 | 4, 10 | 5-9, 12 |
| 4 | 1, 3 | 10 | 5-9, 12 |
| 5 | 1 | 10 | 2-4, 6-9, 12 |
| 6 | 1 | 10 | 2-5, 7-9, 12 |
| 7 | 1 | 10 | 2-6, 8-9, 12 |
| 8 | 1 | 10 | 2-7, 9, 12 |
| 9 | 1 | 10 | 2-8, 12 |
| 10 | 2-9 | 11 | 11, 12 |
| 11 | 1, 2, 10 | final wave | 12 |
| 12 | none | final wave (only if evidence permits) | 2-11 |

## Todos
> Implementation + Test = ONE todo. Never separate.
<!-- APPEND TASK BATCHES BELOW THIS LINE WITH edit/apply_patch - never rewrite the headers above. -->
- [x] 1. Establish the design-system and development-audit baseline.
  What to do / Must NOT do: Create `DESIGN.md` from existing app patterns before UI code; document color/typography/spacing tokens, responsive layout rules, 44px touch targets, accessibility, z-index layers, `BrandLogo`, header, button, menu, loading/error states. Define `BrandLogo` only with `public`, `dashboard`, and `compact` variants: each uses `/icon.png`, links to `/`, has a site-name accessible label, honors dark mode, and has an intrinsic 32px image plus 44px interactive target. Wire `react-grab`, `react-doctor`, and `react-scan` development-only according to their official setup; do not leak runtime tooling or add a new visual direction.
  Parallelization: Wave 1 | Blocked by: none | Blocks: 3-9
  References (executor has NO interview context - be exhaustive): app/globals.css:1-91; app/layout.tsx:1-54; package.json:1-78; `DESIGN.md` absent; frontend design-system gate.
  Acceptance criteria (agent-executable): `DESIGN.md` contains all seven architecture sections, the exact variants, and named reusable states; `rg -n "react-(grab|scan|doctor)" package.json app` proves development gating; `pnpm lint` and `pnpm exec tsc --noEmit` exit 0.
  QA scenarios (name the exact tool + invocation): happy—inspect `DESIGN.md` and run static checks; failure—run production build in an isolated worktree and verify no audit overlay/tool is present in the rendered DOM. Evidence `.omo/evidence/task-1-ui-i18n-mobile-remediation.md`.
  Commit: N | `docs(design): codify responsive genealogy design system`
- [x] 2. Make the public landing reachable and migrate request interception to Next 16 Proxy.
  What to do / Must NOT do: Rename `middleware.ts` to `proxy.ts`, rename its exported entry point and all test imports, preserve `verifyLocalToken`, `roleRedirect`, matcher behavior, and every current public prefix; add an exact pathname equality condition for `/` rather than adding `/` to any prefix list (`startsWith('/')` would make every route public). Snapshot/compare the matcher text before and after. Add a unit test for unauthenticated `/` returning `NextResponse.next()` and retain no-token `/dashboard`, invalid/inactive token, and admin/editor redirect coverage.
  Parallelization: Wave 1 | Blocked by: none | Blocks: 10
  References (executor has NO interview context - be exhaustive): middleware.ts:6-17,92-142; __tests__/middleware.test.ts:1-220; __tests__/middleware/proxy.test.ts:1-220; official Next Proxy migration documentation.
  Acceptance criteria (agent-executable): focused proxy tests have explicit root-next, dashboard-redirect, invalid/inactive-token, and role-redirect assertions; `pnpm test -- --runInBand __tests__/middleware.test.ts __tests__/middleware/proxy.test.ts` exits 0; no `middleware.ts` convention warning appears in a clean production build.
  QA scenarios (name the exact tool + invocation): happy—fresh unauthenticated Playwright context or `curl -I` against an isolated local production server receives non-redirect for `/`; failure—same context receives redirect to `/login` for `/dashboard`. Evidence `.omo/evidence/task-2-ui-i18n-mobile-remediation.md`.
  Commit: N | `fix(routing): expose landing through Next proxy`
- [x] 3. Implement one accessible, responsive brand mark and apply it to every top-level header.
  What to do / Must NOT do: Add the exact `BrandLogo` primitive contracted in task 1. Use the public variant in PublicHeader, dashboard variant in DashboardHeader, and compact variant in the inactive-account header; each preserves a visible or screen-reader site-name fallback as specified. Replace the public generic tree mark and dashboard ad-hoc image block. Do not change the underlying PNG, invent arbitrary variants, or introduce duplicate brand visuals.
  Parallelization: Wave 1 | Blocked by: 1 | Blocks: 4, 10
  References (executor has NO interview context - be exhaustive): public/icon.png; components/PublicHeader.tsx:38-50; components/DashboardHeader.tsx:25-41; app/dashboard/layout.tsx:22-39; app/config.ts:1-7; DESIGN.md.
  Acceptance criteria (agent-executable): all three header paths render the same `BrandLogo`; source search finds no competing header-specific `/icon.png` markup or `TreeDeciduous` brand mark; component/route tests verify image alt text and link target.
  QA scenarios (name the exact tool + invocation): happy—Playwright checks the logo link at 375/768/1280px; failure—axe/locator assertion rejects missing accessible name or image dimension. Evidence `.omo/evidence/task-3-ui-i18n-mobile-remediation.md`.
  Commit: N | `fix(branding): unify responsive header logo`
- [x] 4. Rebuild header control layout for mobile resilience and accessible menus.
  What to do / Must NOT do: Use the design-system primitives to prevent overflow at 320-375px, reserve 44px hit areas, and use `min-w-0`/truncation for wordmarks. At compact widths keep only BrandLogo, account menu, and one explicit header-overflow trigger visible; place global search, advanced search, AI, locale, and theme controls into that keyboard-accessible overflow/sheet in a documented order. At tablet/desktop preserve the current direct-access controls. Add `aria-expanded`, `aria-controls`, Escape, outside-click, focus return/trap behavior. Make the public header expose `LanguageSwitcher` in desktop and mobile navigation. Replace emoji flags—especially `🀄`—with a neutral language icon plus localized text; do not use emojis as UI icons.
  Parallelization: Wave 1 | Blocked by: 1, 3 | Blocks: 10
  References (executor has NO interview context - be exhaustive): components/DashboardHeader.tsx:21-69; components/HeaderMenu.tsx:30-195; components/PublicHeader.tsx:29-106; components/LanguageSwitcher.tsx:8-90; components/GlobalSearch.tsx; components/AdvancedSearch.tsx; DESIGN.md.
  Acceptance criteria (agent-executable): Playwright at 320/375/768/1280px in light and dark themes finds no document horizontal overflow, all header actions remain discoverable, menus expose correct ARIA state, and keyboard Escape returns focus to their trigger.
  QA scenarios (name the exact tool + invocation): happy—Playwright drives desktop/mobile menus and locale selector; failure—assert `scrollWidth === clientWidth`, active control ≥44 CSS px, no icon-only language ambiguity, and no hidden control is unreachable. Evidence `.omo/evidence/task-4-ui-i18n-mobile-remediation.md`.
  Commit: N | `fix(header): make navigation responsive and accessible`
- [x] 5. Localize public routes, landing, footer, and share/error views end to end.
  What to do / Must NOT do: Replace all visible strings in `app/page.tsx`, `components/LandingPage.tsx`, `components/PublicHeader.tsx`, `components/Footer.tsx`, `app/about`, `app/login`, `app/join`, `app/offline`, `app/not-found`, `app/error`, `app/public/**`, and public share settings with `next-intl`. Introduce explicit `landing`, `auth`, `join`, `search`, and `public` key schemas and typed key adapters rather than `(key: string) => string`; preserve interpolation data and add every key to vi/en/zh with identical JSON structure. Replace the unverified landing usage metrics and named placeholder families with neutral localized coming-soon content. Do not translate token values, URLs, API codes, person-provided data, product name, or external brand names.
  Parallelization: Wave 2 | Blocked by: 1 | Blocks: 10
  References (executor has NO interview context - be exhaustive): app/page.tsx:1-19; components/LandingPage.tsx:1-345; components/PublicHeader.tsx:12-107; components/Footer.tsx:1-74; app/login/page.tsx; app/join/[token]/JoinForm.tsx; app/public/[token]/**; messages/{vi,en,zh}.json; i18n/request.ts:1-18.
  Acceptance criteria (agent-executable): a locale-parity script/test reports equal leaf paths and value types; en/zh public-page tests find target-language hero/navigation/auth text and reject a curated Vietnamese-leak list; landing contains neither unverified usage metrics nor named placeholder families.
  QA scenarios (name the exact tool + invocation): happy—Playwright opens `/` and `/login` with each locale cookie; failure—an intentionally removed message key fails the parity test and an injected Vietnamese label fails locale-leak assertion. Evidence `.omo/evidence/task-5-ui-i18n-mobile-remediation.md`.
  Commit: N | `feat(i18n): localize public experiences`
- [x] 6. Localize dashboard shell, discovery, member, and settings workflows.
  What to do / Must NOT do: Migrate visible strings in dashboard layouts/pages plus `DashboardHeader`, `HeaderMenu`, `GlobalSearch`, `AdvancedSearch`, `DashboardMemberList`, `MemberForm`, `RelationshipManager`, settings components, AI modal, and all their form/error/empty/ARIA copy. Centralize shared status labels in messages rather than duplicating literals; add localized formatting only where dates/numbers are currently user-visible. Do not alter roles, routes, query parameters, or mutation behavior.
  Parallelization: Wave 2 | Blocked by: 1 | Blocks: 10
  References (executor has NO interview context - be exhaustive): app/dashboard/layout.tsx:1-98; app/dashboard/page.tsx; app/dashboard/members/page.tsx; app/dashboard/settings/page.tsx; components/DashboardHeader.tsx; components/HeaderMenu.tsx:57-190; components/GlobalSearch.tsx; components/AdvancedSearch.tsx; components/DashboardMemberList.tsx; components/MemberForm.tsx; components/RelationshipManager.tsx; messages/{vi,en,zh}.json.
  Acceptance criteria (agent-executable): en/zh authenticated dashboard tests cover dashboard, members, settings, global search, and advanced search; locators assert translated labels/placeholders and known Vietnamese navigation/search strings are absent.
  QA scenarios (name the exact tool + invocation): happy—authenticated Playwright selects each locale and completes a non-mutating search/filter flow; failure—missing key throws in test and a hard-coded label triggers the leak assertion. Evidence `.omo/evidence/task-6-ui-i18n-mobile-remediation.md`.
  Commit: N | `feat(i18n): localize dashboard workflows`
- [x] 7. Localize genealogy, events, calendar, grave, gallery, and AI feature surfaces.
  What to do / Must NOT do: Systematically migrate all remaining user-visible literals in `components/` and non-API `app/` feature routes, including calendar/fengshui/tuvi, grave/cemetery, events/family-events, gallery, timeline, imports/exports, AI dialogs, notifications, and admin interfaces. Use domain namespaces and plural/interpolation syntax compatible with next-intl; do not localize internal logs, API error codes, database enum values, SVG path data, or test fixtures.
  Parallelization: Wave 2 | Blocked by: 1 | Blocks: 10
  References (executor has NO interview context - be exhaustive): all `app/**/*.tsx` excluding `app/api/**`; all `components/**/*.tsx`; audit inventory shows 181/217 TSX files with Vietnamese literals; messages/{vi,en,zh}.json.
  Acceptance criteria (agent-executable): inventory script enumerates remaining non-comment Vietnamese literals and permits only an explicit reviewed allowlist (user data/test-only/non-visible); locale parity remains equal after every namespace addition.
  QA scenarios (name the exact tool + invocation): happy—route matrix opens each feature's loading/empty/content state under vi/en/zh; failure—new visible Vietnamese literal outside allowlist fails the inventory test. Evidence `.omo/evidence/task-7-ui-i18n-mobile-remediation.md`.
  Commit: N | `feat(i18n): complete feature-surface localization`
- [x] 8. Align reusable date, map, status, and feedback primitives with localization and accessibility.
  What to do / Must NOT do: Migrate shared `DateInput`, `LocationPicker`, `ViewToggle`, `GraveStatusBadge`, `CemeteryMapView`, `EventsList`, `LoadingComponent`, and notification primitives before their consumers rely on the new locale contract. Use `Intl`/existing locale config for formatting and accessible labels. Do not change lunar calculation or database date storage.
  Parallelization: Wave 2 | Blocked by: 1 | Blocks: 10
  References (executor has NO interview context - be exhaustive): components/DateInput.tsx:100-180; components/LocationPicker.tsx:70-105; components/ViewToggle.tsx:1-38; components/GraveStatusBadge.tsx:1-30; components/CemeteryMapView.tsx:50-100; components/EventsList.tsx; components/LoadingComponent.tsx:1-18; utils/lunar/**.
  Acceptance criteria (agent-executable): focused component tests render vi/en/zh labels; date/lunar values remain numerically identical across locales; all interactive labels have accessible names.
  QA scenarios (name the exact tool + invocation): happy—Testing Library renders each component in three message providers; failure—test fails if translated label is missing or lunar date conversion changes. Evidence `.omo/evidence/task-8-ui-i18n-mobile-remediation.md`.
  Commit: N | `feat(i18n): localize shared interface primitives`
- [x] 9. Preserve reliable locale selection and locale-aware metadata.
  What to do / Must NOT do: Keep the existing `NEXT_LOCALE` cookie protocol and `getRequestConfig` source of truth; tighten the switcher UI and test refresh behavior. Localize route metadata, document language, error/loading fallback content, and PWA application labels where supported. Do not introduce locale-prefixed routes or change default locale from vi.
  Parallelization: Wave 2 | Blocked by: 1 | Blocks: 10
  References (executor has NO interview context - be exhaustive): i18n/request.ts:1-18; i18n/routing.ts:1-6; app/layout.tsx:1-54; components/LanguageSwitcher.tsx:20-90; app/error.tsx; app/not-found.tsx; app/offline/page.tsx; public/manifest.json.
  Acceptance criteria (agent-executable): cookie changes vi→en→zh and `router.refresh()` render the expected `html[lang]`, visible selector label, page title/metadata, and UI strings without stale locale state.
  QA scenarios (name the exact tool + invocation): happy—Playwright changes locale through the actual UI then reloads; failure—invalid cookie falls back to vi and is asserted. Evidence `.omo/evidence/task-9-ui-i18n-mobile-remediation.md`.
  Commit: N | `fix(i18n): make locale switching and metadata consistent`
- [x] 10. Add regression coverage for routing, messages, mobile geometry, and language leakage.
  What to do / Must NOT do: Add a deterministic JSON parity test, a checked visible-literal inventory, focused Proxy tests, and Playwright specs for public/authenticated routes at 320/375/768/1280px. Replace log-only i18n/responsive assertions in existing specs with stable role/ARIA/test-id locators and explicit expectations. Use `baseURL`/relative paths (not existing hard-coded port 3501), a fresh unauthenticated context for public landing, and the existing seeded authentication fixture only for dashboard flows. Keep screenshots/traces in Playwright artifacts and out of source control. Client component tests require file-level jsdom or a dedicated test config because Jest defaults to node.
  Parallelization: Wave 3 | Blocked by: 2-9 | Blocks: 11
  References (executor has NO interview context - be exhaustive): __tests__/middleware.test.ts; __tests__/middleware/proxy.test.ts; __tests__/setup.ts; e2e/comprehensive-test.spec.ts:265-292; e2e/interaction-test.spec.ts:138-146; e2e/homepage-public.spec.ts:1-38; playwright.config.ts:1-27; messages/{vi,en,zh}.json.
  Acceptance criteria (agent-executable): intentional parity mismatch, leaked literal, root protection regression, stale locale after reload, and 320px overflow each fail their targeted test; restored implementation passes `pnpm test` and affected `pnpm test:e2e` projects.
  QA scenarios (name the exact tool + invocation): happy—run full locale/viewport suite against a production server; failure—mutate each guard in a temporary worktree and record red-green evidence. Evidence `.omo/evidence/task-10-ui-i18n-mobile-remediation.md`.
  Commit: N | `test(i18n): cover locale and responsive regressions`
- [x] 11. Run the core product verification wave without letting infrastructure diagnostics mask UI acceptance.
  What to do / Must NOT do: Run isolated production build/start, route smoke tests, full Jest, lint, TypeScript, and affected Playwright suites after tasks 1-10. Record each command's exit code and artifact. Do not claim the UI work passed because only a static check or stale screenshot passes.
  Parallelization: Wave 4 | Blocked by: 1, 2, 10 | Blocks: final wave
  References (executor has NO interview context - be exhaustive): package.json:1-78; playwright.config.ts:1-27; jest.config.js:1-33; `.omo/evidence/`.
  Acceptance criteria (agent-executable): clean isolated `pnpm lint`, `pnpm exec tsc --noEmit`, `pnpm test`, production `pnpm build`, and affected Playwright spec invocations pass; artifacts demonstrate public root, protected dashboard, 3 locales, 4 viewports, and both themes.
  QA scenarios (name the exact tool + invocation): happy—fresh isolated server renders all route matrix entries; failure—disable one test guard in a disposable worktree and confirm it fails. Evidence `.omo/evidence/task-11-ui-i18n-mobile-remediation.md`.
  Commit: N | `test(ui): verify responsive localized remediation`
- [x] 12. Conditionally investigate build/test hygiene findings from reproducible evidence.
  What to do / Must NOT do: First capture an exact isolated `pnpm build` warning and identify the intended monorepo tracing root; only then set `outputFileTracingRoot` and verify standalone/Docker artifact inclusion. First reproduce Jest worker/open-handle warning with `pnpm test -- --runInBand --detectOpenHandles`, identify the owning resource/suite, and only then add minimal teardown. If either issue is not reproducible, preserve the baseline and write evidence rather than changing config. Never suppress warnings globally, delete outside-workspace lockfiles, or force-kill unrelated processes.
  Parallelization: Wave 4 | Blocked by: none | Blocks: final wave only when a change occurs
  References (executor has NO interview context - be exhaustive): next.config.ts:1-64; package.json:1-78; pnpm-workspace.yaml; docker-compose*.yml; jest.config.js:1-33; test output recorded 2026-07-18; official Next output tracing documentation.
  Acceptance criteria (agent-executable): if reproduced, clean isolated `pnpm build` exits without tracing-root warning and standalone/Docker output resolves workspace imports; if not reproduced, `.omo/evidence/task-12-ui-i18n-mobile-remediation.md` records command/environment/output. Any teardown change makes `pnpm test -- --runInBand --detectOpenHandles` clean without concealing test failures.
  QA scenarios (name the exact tool + invocation): happy—build/start smoke route checks; failure—temporarily remove an evidence-backed tracing setting in a disposable worktree and observe the recorded warning, then restore. Evidence `.omo/evidence/task-12-ui-i18n-mobile-remediation.md`.
  Commit: N | `chore(next): stabilize build and test diagnostics`

## Final verification wave
> Runs in parallel after ALL todos. ALL must APPROVE. Surface results and wait for the user's explicit okay before declaring complete.
- [x] F1. Plan compliance audit
  Verify every completed diff maps to one todo, no forbidden API/auth/data/design-rebrand change is present, and every evidence artifact exists. Run `git diff --check`, `git diff --name-only`, and compare with Scope. Evidence `.omo/evidence/f1-plan-compliance-ui-i18n-mobile-remediation.md`.
- [x] F2. Code quality and security review
  Review all changed TypeScript/CSS/message files for type safety, raw untranslated literals, missing localization keys, accessibility regressions, unsanitized interpolation, and Proxy authorization broadening. Run `pnpm lint`, `pnpm exec tsc --noEmit`, and a targeted review. Evidence `.omo/evidence/f2-quality-ui-i18n-mobile-remediation.md`.
- [x] F3. Real browser QA
  In a fresh production server browser session, verify `/` unauthenticated, `/dashboard` unauthenticated, and authenticated core routes at 320/375/768/1280px in light/dark and vi/en/zh. Exercise logo navigation, locale persistence, overflow menu, search/filter access, AI action, user menu, and Escape/focus behavior. Evidence `.omo/evidence/f3-browser-ui-i18n-mobile-remediation.md` plus Playwright trace/screenshot artifacts.
- [x] F4. Scope fidelity review
  Check that all visible non-API React strings are translated or documented in the reviewed allowlist, all three JSON catalogs remain structurally identical, and no placeholder metrics/families remain. Confirm optional hygiene changes were made only when their recorded reproduction warranted them. Evidence `.omo/evidence/f4-scope-ui-i18n-mobile-remediation.md`.

## Commit strategy
- All todos committed and pushed (commits `4045daf` → `b7e08ce`). Final verification wave (F1–F4) completed with evidence in `.omo/evidence/`. Pre-existing auth-token and landing-overflow issues resolved in `b7e08ce`. Deployed to remote `main`; local Docker rebuild skipped (apt dep `tesseract-ocr-vie` hung; out of scope).

## Success criteria
- `/` is public and `/dashboard` remains protected under the migrated Proxy.
- A single documented design system and `BrandLogo` govern every top-level header, with no horizontal overflow or inaccessible header action at 320/375/768/1280px.
- All user-visible application UI renders vi/en/zh from parity-checked message catalogs, with locale switching persisting and no unapproved Vietnamese literals.
- Focused and full Jest, TypeScript, ESLint, production build, and affected Playwright suites pass on fresh evidence; the final manual browser QA verifies real interactions at all four widths.
