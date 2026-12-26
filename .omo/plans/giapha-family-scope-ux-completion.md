# Gia Pha family-scope and UX completion

Approved objective: finish the family-scope, member-creation, lineage-permission, navigation, documentation, and CI fixes from the user-approved plan. Work in a task-owned `codex/` branch based on current local `HEAD`; preserve package/lockfile edits and untracked planning documents. No main push, merge, deploy, or production data change. Push/PR operations wait for confirmation that exposed PAT was revoked.

## TODOs

- [ ] 1. Secure batch person updates at the API boundary. Use `requireFamilyContext`, authorize owner/admin/editor in selected family only, validate nonempty updates and integer-or-null lineage values, preserve response shape and field allowlist, and prove tenant predicate in adapter tests. Capture malformed payload, missing context, viewer role, extra fields, and foreign-family ID behavior.
  State: in progress
- [ ] 2. Scope add-member page to user memberships. Resolve only verified family UUID/slug, require explicit family when multiple, scope branch/person reads to chosen family, accept only a parent from that family, and cover zero/one/multiple family cases.
  State: pending
- [ ] 3. Wire lineage permissions and fix navigation semantics. Use active-family permission response for UI affordance while keeping API authorization independent; localize `nav.about` in all locales; make account menu and LanguageSwitcher keyboard/ARIA behavior valid; prevent guest-menu duplication at tablet widths.
  State: pending
- [ ] 4. Reconcile docs, design inventory, CI scripts, and adjacent workflow findings. Update only evidence-backed architecture/design docs; verify relationships, events, graves, import/export, and role-management access paths; record unconfirmed gaps as backlog. Do not migrate theme or add dependency upgrades.
  State: pending
- [ ] 5. Verify the changed behavior. Run focused Jest, lint, typecheck, full tests, production build, and Playwright/manual browser QA at 360/390/375/768/1280/1440px for member creation, lineage, account menu, keyboard, reduced motion, overflow, console, and failed requests. Record observed results and clean up QA processes/artifacts.
  State: pending
- [ ] 6. Review and deliver. Run independent review lanes and runtime hypotheses on the exact commit; commit only scoped implementation/docs/tests to the task branch. Fetch/check PR #2/#3 and push/update the appropriate draft PR only after PAT revocation is confirmed. Never merge or deploy.
  State: pending

## Acceptance

- Family context and selected-family role are enforced before every batch write; tenant adapter also constrains person writes by family.
- Add-member never queries or exposes family/parent data outside the signed-in user's membership.
- Viewers retain lineage preview but cannot see/apply writes; translations have vi/en/zh parity; menu remains operable by keyboard and has no tablet duplication.
- Dependency/lockfile changes and existing untracked plan documents remain untouched and unstaged.
- All claimed test/build/browser results include observed command output and artifact location.
- No remote GitHub operation before the exposed PAT is confirmed revoked; no push to `main`, merge, deployment, or production mutation.
