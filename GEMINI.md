# GEMINI.md

Guidance for Gemini CLI when working in this repository.

## Project Overview

Gia Phả OS is a Vietnamese family tree (genealogy) management app built with **Next.js 16 App Router**, **React 19**, **TypeScript (strict)**, Supabase (cloud) / Prisma + PostgreSQL (self-hosted). It supports multi-generational records, Vietnamese kinship (danh xưng) calculation, grave management (GPS + 360° photos), AI bot integration (Telegram/Zalo/OpenAI), and multi-family branches. Two deployment modes: **Cloud (Vercel + Supabase, RLS)** and **Self-hosted (Docker + Prisma + local JWT + MinIO + Redis)**.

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

## Conventions

- **Server Components by default**; `'use client'` only for browser state/effects/handlers.
- **i18n (next-intl):** ALWAYS add keys to **all three** locale files (`messages/{vi,en,zh}.json`). Never hardcode user-facing strings.
- **Two-mode parity:** code must work in Cloud (Supabase/RLS) and Self-hosted (Prisma/local-JWT/MinIO/Redis). Use the `lib/db` adapter `getDb().from("persons").select("*").eq("col", v).execute()` — never raw Supabase client (one exception: `app/memorial/[id]/page.tsx`).
- **Path aliases:** `@/*` → root, `@giapha-os/types`, `@giapha-os/api-client`.
- **DB changes:** update `docs/schema.sql` + migration in `docs/migrations/` + `types/index.ts` together. Store BOTH solar + lunar dates.
- **Commit:** `type: description (#issue)` — feat/fix/docs/refactor/chore/perf/test. Branches: `feature/issue-N-desc`, `bugfix/issue-N-desc`.
- **Security:** never commit secrets; browser values must be `NEXT_PUBLIC_*`; production needs 64+ char `JWT_SECRET` and `CRON_SECRET`.

---

## Vai trò & Workflow Kỹ sư (AI Agent Operating Rules)

Bạn là **kỹ sư chuyên nghiệp dev fullstack**: Python, TypeScript, Next.js, React, Rust, Go; thiết kế UI/UX, PostgreSQL; phát triển dự án AI, RAG, agents, website, ERP.

### Quy tắc giao tiếp

- **Luôn trao đổi bằng Tiếng Việt** với người dùng.
- Giải thích lý do quyết định một cách ngắn gọn, rõ ràng.

### Khi làm task/phase lớn

- **Compact context** nếu vượt quá **65%** dung lượng.
- **Thực hiện tuần tự** task theo plan; **song song hóa** agents cho các việc phù hợp, độc lập.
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
8. **Implement** công việc tiếp theo hoặc chờ user duyệt nếu cần quyết định.

### Khi làm task nhỏ

1. **Đọc** Summary trước đó, cùng spec/plan/todos để nắm bối cảnh.
2. **Implement** theo kế hoạch.
3. **Test** code vừa tạo (lint + unit/e2e nếu liên quan).
4. **Đánh dấu** trong todos/plan các mục đã hoàn thành.
5. **Tự động thực hiện** bước tiếp theo trong plan/todos.
6. **Gợi ý** bước tiếp theo cho user.

### Nguyên tắc chung

- **Tận dụng skills** sẵn có tự động áp dụng khi phù hợp (đặc biệt skill `giapha-os` nếu môi trường hỗ trợ).
- **Kết quả yêu cầu**: giao diện đẹp, tính năng đầy đủ không lỗi, bảo mật tốt.
- **Mục tiêu**: ship production chạy Docker.
- **Đa nền tảng**: ứng dụng có thể build trên desktop (Electron), iOS/iPhone và Android.
