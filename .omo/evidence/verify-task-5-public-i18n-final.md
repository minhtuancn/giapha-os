# Independent re-verification — Todo 5 public i18n blocker

## Verdict: CONFIRMED

The prior unresolved translation call is fixed narrowly and correctly:

- `app/login/page.tsx` now declares `const tNav = useTranslations("nav")`.
- The `/about` link now renders `{tNav("about")}`, while auth labels remain
  in the `auth` namespace.
- `__tests__/i18n/public-messages.test.ts` now explicitly guards this mapping
  and rejects the old `{t("about")}` form.

## Verification

- Re-ran the static resolver over the same 16 scoped public sources: **155**
  direct translation references, **0** missing keys across vi/en/zh.
- `pnpm test -- --runInBand __tests__/i18n/public-messages.test.ts`: PASS
  (1 suite, 3 tests, including the new login-nav-namespace regression).
- `pnpm lint`: PASS.
- `pnpm exec tsc --noEmit`: PASS.
- `git diff --check`: PASS.

No auth, API, data, token-validation, or locale-cookie behavior was changed by
this follow-up.  The prior browser limitation remains: Chromium loopback is
denied in this environment, so browser locale/viewport interaction must be
covered in the later browser-enabled QA wave.
