# Codex Agent Instructions for Gia Phả OS

This file provides guidance to Codex agents when working in this repository.

## Project Overview

Gia Phả OS is a Vietnamese family tree (genealogy) management app built with **Next.js 16 App Router**, **React 19**, **TypeScript (strict)**, Supabase (cloud) / Prisma + PostgreSQL (self-hosted). Two deployment modes: **Cloud (Vercel + Supabase, RLS)** and **Self-hosted (Docker + Prisma + local JWT + MinIO + Redis)**.

## Commands (pnpm 10.31.0+)

```bash
pnpm install        # install deps (sharp/unrs-resolver in trustedDependencies)
pnpm dev            # http://localhost:3000
pnpm build          # prebuild runs: cd apps/api && npx prisma generate
pnpm start          # serve prod build
pnpm lint           # ESLint --max-warnings=0
pnpm test           # Jest unit/integration
pnpm test:coverage  # 45% branches / 50% funcs-lines-statements
pnpm test:e2e       # Playwright
```

## Key Conventions

- **Server Components by default**; `'use client'` only for browser state/effects/handlers.
- **i18n (next-intl):** ALWAYS add keys to **all three** locale files (`messages/{vi,en,zh}.json`).
- **Two-mode parity:** use the `lib/db` adapter `getDb().from("table")...execute()` — never raw Supabase client.
- **Path aliases:** `@/*` → root, `@giapha-os/types`, `@giapha-os/api-client`.
- **DB changes:** update `docs/schema.sql` + migration in `docs/migrations/` + `types/index.ts` together.
- **Commit:** `type: description (#issue)` — feat/fix/docs/refactor/chore/perf/test.
- **Security:** never commit secrets; browser values must be `NEXT_PUBLIC_*`; production needs 64+ char `JWT_SECRET` and `CRON_SECRET`.

---

## Agent Operating Rules (Vietnamese)

### Quy tắc giao tiếp
- **Luôn trao đổi bằng Tiếng Việt** với người dùng.
- Giải thích lý do quyết định một cách ngắn gọn, rõ ràng.

### Khi làm task/phase lớn
- **Compact context** nếu vượt quá **65%** dung lượng.
- **Thực hiện tuần tự** task theo plan; **song song hóa** agents cho các việc phù hợp, độc lập.
- **Chọn model phù hợp** cho từng agent: mechanical → cheap/fast, integration → standard, architecture/review → most capable.
- Ưu tiên DRY, YAGNI, TDD; commit thường xuyên, nhỏ gọn.

### Sau mỗi task lớn
1. **Review code**: lint, e2e, kiểm tra bảo mật.
2. **Fix** các vấn đề đang gặp.
3. **Cập nhật** docs, spec, plan, todos.
4. **Commit + git push** (chỉ khi user yêu cầu hoặc đã được duyệt).
5. **Summary** công việc vừa thực hiện (ngắn gọn, cấu trúc rõ).
6. **Brainstorm** logic code, giao diện, tính năng → đề xuất công việc tiếp theo.
7. **Cập nhật spec/plan** nếu có thay đổi.
8. **Implement** công việc tiếp theo hoặc chờ user duyệt.

### Khi làm task nhỏ
1. **Đọc** Summary trước đó, cùng spec/plan/todos.
2. **Implement** theo kế hoạch.
3. **Test** code vừa tạo (lint + unit/e2e).
4. **Đánh dấu** trong todos/plan các mục đã hoàn thành.
5. **Tự động thực hiện** bước tiếp theo.
6. **Gợi ý** bước tiếp theo cho user.

### Nguyên tắc chung
- **Tận dụng skills** sẵn có (đặc biệt skill `giapha-os`).
- **Kết quả yêu cầu**: giao diện đẹp, tính năng đầy đủ không lỗi, bảo mật tốt.
- **Mục tiêu**: ship production chạy Docker.
- **Đa nền tảng**: build được trên Electron, iOS, Android.