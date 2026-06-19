# Repository Guidelines

## Project Structure & Module Organization

Gia Phả OS is a Next.js 16, React 19, TypeScript genealogy app. The root `app/` directory contains App Router pages, API routes under `app/api/`, protected screens under `app/dashboard/`, and public flows such as `app/login/`, `app/join/`, and `app/memorial/`. Shared UI lives in `components/`; reusable logic lives in `lib/`, `utils/`, and `hooks/`. Translations are in `messages/{vi,en,zh}.json`. Static assets and screenshots belong in `public/` and `docs/screenshots/`. Workspace packages are defined in `pnpm-workspace.yaml`: `apps/api` contains the Prisma-backed API service, while `packages/types` and `packages/api-client` provide shared contracts and SDK code. Jest tests live in `__tests__/`; Playwright specs live in `e2e/`.

## Build, Test, and Development Commands

Use pnpm 10.31.0+.

- `pnpm install` installs dependencies.
- `pnpm dev` starts the app at `http://localhost:3000`.
- `pnpm build` generates Prisma for `apps/api` and builds Next.js.
- `pnpm start` serves the production build.
- `pnpm lint` runs ESLint with zero warnings allowed.
- `pnpm test` runs Jest unit and integration tests.
- `pnpm test:coverage` creates a coverage report.
- `pnpm test:e2e` runs Playwright browser tests.

## Coding Style & Naming Conventions

Write TypeScript in strict mode and use the `@/*`, `@giapha-os/types`, and `@giapha-os/api-client` path aliases. Prefer Server Components; add `'use client'` only for browser state, effects, or event handlers. Keep variables, functions, files, commit messages, and code comments in English. Localize user-facing copy in all three locale files. ESLint allows `_`-prefixed unused args and currently permits `any`; do not add broad type escapes unless unavoidable.

## Testing Guidelines

Name Jest tests `*.test.ts` or `*.test.tsx` under `__tests__/`, grouped by feature such as `__tests__/utils/privacy.test.ts` or `__tests__/api/v1/persons.test.ts`. Reuse helpers from `__tests__/utils.ts` for mock requests, users, JWTs, and Supabase clients. Coverage thresholds are enforced globally in `jest.config.js`. Put end-to-end flows in `e2e/*.spec.ts` and avoid committing transient `test-results/` output.

## Commit & Pull Request Guidelines

Recent history uses Conventional Commit-style subjects: `feat: ...`, `fix: ...`, `docs: ...`, `refactor: ...`, `chore: ...`, `perf: ...`, and `test: ...`. Keep subjects imperative and scoped, optionally ending with an issue reference. Pull requests should include a concise summary, linked issue, test evidence (`pnpm lint`, `pnpm test`, relevant Playwright run), and screenshots for visible UI changes.

## Security & Configuration Tips

Never commit secrets. Local setup uses `.env.local`; browser-exposed values must start with `NEXT_PUBLIC_`. Production requires a strong `JWT_SECRET`, `CRON_SECRET` for cron routes, and Redis for logout token revocation. For database changes, update schema docs, migrations, and shared types together.
