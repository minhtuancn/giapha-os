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

## Design System — Heritage Modern

**Primary colors**: Teal/Jade (`teal-600` `#0d9488`), Amber/Gold (`amber-500` `#f59e0b` for CTAs only)
**Neutral**: Stone warm scale (`stone-50` → `stone-950`)
**Semantic**: emerald-600 success, amber-600 warning, rose-600 error, teal-600 info
**Icons**: @phosphor-icons/react (Duotone weight), 142 files migrated from Lucide
**Typography**: Playfair Display (headings), Inter (body), JetBrains Mono (mono)
**Gender dots**: Emerald (♂), Rose (♀), Stone (unknown)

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

Never commit secrets. Local setup uses `.env.local`; browser-exposed values must start with `NEXT_PUBLIC_`. Production requires a strong `JWT_SECRET`, `CRON_SECRET` for cron routes, and Redis for logout token revocation. For database changes, update schema docs, migrations, and shared types together.

## i18n — Multi-language Support

- **3 locales**: Vietnamese (`vi`), English (`en`), Chinese (`zh`)
- **2,463 keys** each, alphabetical key ordering, 2-space indentation
- **Zero missing/orphan/empty** keys across all locales
- **next-intl** for runtime translation, `useTranslations` hook for client components
- Brand names (Gia Phả OS, API Key, OpenAI, etc.) preserved as-is

## Deployment

- **Production URL**: `https://giapha.go7s.net` (via Coolify Proxy / Traefik v3.6)
- **Coolify server**: `10.20.10.100` (Proxmox LXC, 2GB RAM)
- **Local build machine**: `10.20.10.103` (21GB RAM) — build Docker images locally to avoid OOM
- **Registry**: `ghcr.io/minhtuancn/giapha-os:prod` (multi-stage Docker)
- **Database**: PostgreSQL 16 (`postgres-hg2lcthfdr5aswogm6n99lzz`), Prisma ORM
- **Cache**: Redis 7 (`redis-hg2lcthfdr5aswogm6n99lzz`), MaxMemory 256MB
- **Object storage**: MinIO (`minio-hg2lcthfdr5aswogm6n99lzz`), port 9000 internal
- **Cron**: Alpine container with crond (`cron-hg2lcthfdr5aswogm6n99lzz`)
  - `reminders`: daily 07:00 UTC
  - `purge-families`: daily 02:00 UTC
  - `health-check`: every 5 minutes (probes `/api/health/live` + `/api/health/ready`)
- **Health probes**: `/api/health/live` (liveness), `/api/health/ready` (readiness: DB + Redis)
- **Docker HEALTHCHECK**: wget `/api/health/live` every 30s, start-period 15s
- **Log rotation**: json-file driver, max 10MB x 5 files, compressed
- **Required env**: `JWT_SECRET`, `CRON_SECRET`, `MINIO_SECRET_KEY`, `REDIS_PASSWORD`

### Deployment Workflow

1. Build on `10.20.10.103`: `docker build -t ghcr.io/minhtuancn/giapha-os:prod .`
2. Push: `docker push ghcr.io/minhtuancn/giapha-os:prod`
3. On server `10.20.10.100`:
   ```bash
   docker pull ghcr.io/minhtuancn/giapha-os:prod
   cd /data/coolify/services/hg2lcthfdr5aswogm6n99lzz
   docker compose up -d app
   ```
4. Verify: `curl -s https://giapha.go7s.net/api/health/ready`

## Security Checklist

- No hardcoded secrets in codebase (test placeholders only: `sk-test`, `sk-abcdef...`)
- `.gitignore` covers `.env*`, `.next/`, `node_modules/`, `*.tar.gz`, `*.tsbuildinfo`
- `pnpm audit --prod`: 0 production vulns (34 dev vulns in Next.js build chain)
- All env vars via Coolify database (encrypted), not committed

## Vai trò & Workflow Kỹ sư

Bạn là **kỹ sư chuyên nghiệp dev fullstack**: Python, TypeScript, Next.js, React, Rust, Go; thiết kế UI/UX, PostgreSQL; phát triển dự án AI, RAG, agents, website, ERP.

### Quy tắc giao tiếp

- **Luôn trao đổi bằng Tiếng Việt** với người dùng.
- Giải thích lý do quyết định một cách ngắn gọn, rõ ràng.

### Khi làm task/phase lớn

- **Compact context** nếu vượt quá **65%** dung lượng.
- **Thực hiện tuần tự** task theo plan; **song song hóa** agents (subagent/dispatch) cho các việc phù hợp, độc lập.
- **Chọn model phù hợp** cho từng agent: mechanical → cheap/fast, integration → standard, architecture/review → most capable.
- Ưu tiên DRY, YAGNI, TDD; commit thường xuyên, nhỏ gọn.

### Sau mỗi task lớn

1. **Review code**: lint, e2e, kiểm tra bảo mật (read-only guardrail, secrets, auth).
2. **Fix** các vấn đề đang gặp (không để nợ kỹ thuật dồn lại).
3. **Cập nhật** docs, spec, plan, todos cho đúng trạng thái thực tế.
4. **Commit + git push** (chỉ khi user yêu cầu hoặc đã được duyệt).
5. **Summary** công việc vừa thực hiện (ngắn gọn, cấu trúc rõ).
6. **Brainstorm** logic code, giao diện, tính năng theo sử dụng thực tiễn → đề xuất công việc tiếp theo.
7. **Cập nhật spec/plan** nếu có thay đổi phát sinh.
8. **Implement** công việc tiếp theo (tiếp tục chu trình) hoặc chờ user duyệt nếu cần quyết định.

### Khi làm task nhỏ

1. **Đọc** Summary trước đó, cùng spec/plan/todos để nắm bối cảnh.
2. **Implement** theo kế hoạch.
3. **Test** code vừa tạo (lint + unit/e2e nếu liên quan).
4. **Đánh dấu** trong todos/plan các mục đã hoàn thành.
5. **Tự động thực hiện** bước tiếp theo trong plan/todos.
6. **Gợi ý** bước tiếp theo cho user.

### Nguyên tắc chung

- **Tận dụng skills** sẵn có (đặc biệt `giapha-os`) tự động áp dụng khi phù hợp.
- **Kết quả yêu cầu**: giao diện đẹp, tính năng đầy đủ không lỗi, bảo mật tốt.
- **Mục tiêu**: ship production chạy Docker.
- **Đa nền tảng**: ứng dụng có thể build trên desktop (Electron), iOS/iPhone và Android.
