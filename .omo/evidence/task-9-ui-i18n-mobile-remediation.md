# Todo 9 — Reliable locale selection and locale-aware metadata

## Scope delivered

- `NEXT_LOCALE` remains the request cookie protocol; `getRequestConfig` still reads it and now delegates validation to `resolveLocale`.
- `resolveLocale` accepts only `vi`, `en`, and `zh`; missing or invalid values use the required `vi` default.
- `LanguageSwitcher` starts from the request locale supplied by `NextIntlClientProvider`, persists the selected locale for one year, updates immediately, and calls `router.refresh()`.
- Root metadata and the generated `/manifest.webmanifest` use request-bound `metadata` translations. The document language remains `html[lang={locale}]`.
- A localized root loading fallback now reuses `LoadingComponent`; the existing global error boundary remains translation-backed.

## TDD evidence

RED command:

```text
pnpm test -- --runInBand __tests__/i18n/locale-selection.test.ts __tests__/components/language-switcher.test.tsx
```

Initial result: `locale-selection.test.ts` failed because `resolveLocale` and `app/manifest.ts` did not exist. This proved the missing resolver/metadata route before implementation.

GREEN command and result:

```text
pnpm test -- --runInBand __tests__/i18n/locale-selection.test.ts __tests__/components/language-switcher.test.tsx
2 suites passed; 10 tests passed
```

The focused cases cover `vi`, `en`, and `zh` request/reload state, UI selection from `vi` to `en` to `zh`, cookie persistence, refresh calls, and invalid/missing-cookie fallback to `vi`.

## Fresh validation

| Command | Result |
| --- | --- |
| `pnpm test -- --runInBand __tests__/i18n/locale-selection.test.ts __tests__/components/language-switcher.test.tsx` | Exit 0; 2 suites, 10 tests passed |
| `pnpm lint` | Exit 0 |
| `pnpm exec tsc --noEmit` | Exit 0 |
| Catalog leaf-path/type parity (`vi` vs `en`, `zh`) | 0 differences for both catalogs |
| `git diff --check` | Exit 0 |

## Manual browser QA status

No Chrome DevTools MCP server or usable local Chromium session is available in this workspace. Prior task evidence records the same loopback restriction (`net::ERR_ACCESS_DENIED`) and absent Playwright browser binary. No browser-pass claim is made here; Todo 11/F3 must still inspect cookie switching, reload persistence, `html[lang]`, title, and manifest on a permitted browser runner.

## Scope guardrails

- No locale-prefixed routes were added.
- Default locale remains `vi`.
- No authentication, API, database, family-data, or permission behavior changed.
- The legacy `public/manifest.json` is retained for compatibility; the application now advertises the localized Next metadata route at `/manifest.webmanifest`.
