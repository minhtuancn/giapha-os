# Gia Phả OS v2.3.0 — Release Notes

**Release Date:** 2026-07-16
**Previous:** v1.7.0-beta.1

---

## Tổng quan

Phiên bản v2.3.0 hoàn thiện Track A (Ship Production), Track B (v1.11 Features) và Track C (AI Features). Tổng cộng 740 tests pass, lint clean, tsc clean. Hỗ trợ dual-mode (Cloud Vercel+Supabase / Self-hosted Docker+Prisma).

---

## Track A: Ship Production (A1-A7)

| Task | Status | Mô tả |
|------|--------|-------|
| A1: ESLint zero warnings | DONE | 0 warnings allowed |
| A2: CORS + Rate limiting | DONE | Middleware + rateLimitMiddleware applied |
| A3: refresh_tokens table | DONE | Migration + cleanup cron |
| A4: CI/CD GitHub Actions | DONE | Lint + test + build + deploy |
| A5: Backup/Restore scripts | DONE | `scripts/backup.sh`, `restore.sh` |
| A6: Test coverage 80% | DONE | Threshold enforced |
| A7: Production deploy | DONE | Docker + Coolify |

---

## Track B: v1.11 Features (B1-B6)

| Task | Mô tả |
|------|-------|
| B1: Batch Photo Upload | Multi-file upload với progress |
| B2: Traditional Gia Phả PDF | Xuất sơ đồ gia phả PDF (jsPDF) |
| B3: JSON Round-Trip Import | Import JSON với conflict resolution |
| B4: Branch Badges & Icons | Màu + icon cho chi/nhánh |
| B5: Drag & Drop Reorder Children | Sắp xếp con cháu bằng kéo thả (dnd-kit) |
| B6: Advanced Search | Tìm kiếm nâng cao (11 filters) |

---

## Track C: AI Features (C1-C4)

| Task | Mô tả |
|------|-------|
| C1: AI Chat Config UI | Cấu hình AI per-family (AES-256-GCM encrypted), admin-only, test-connection |
| C2: Kinship Q&A Chat | Chat modal với context per-user (ancestors + immediate family), rate limit |
| C3: Duplicate Detection | Fuzzy match (Levenshtein + Vietnamese metaphone), threshold 0.85 |
| C4: AI Relationship Suggest | Chọn 2 người → AI giải thích quan hệ (dùng computeKinship + AI) |

---

## Technical Changes

- **API:** Added 5 new endpoints (`/ai/config`, `/ai/config/test`, `/ai/chat`, `/persons/find-duplicates`, `/ai/suggest-relationship`)
- **DB:** New `ai_configs` table (encrypted), `bot_conversations` extended (family_id, user_id)
- **Security:** AES-256-GCM encryption for AI keys, never returned by GET
- **i18n:** Added `jsonImport`, `childReorder`, `aiChat`, `aiRelationship` keys (vi/en/zh)
- **Tests:** +39 new tests (C1-C4), total **740 pass**

---

## Deployment

- **Self-hosted:** `docker compose up -d` (Caddy + app + cron + postgres + minio)
- **Cloud:** Vercel deploy với Supabase env vars
- **Coolify:** Application created in "APP PROD" project

---

## Breaking Changes

- Không có breaking change. Migration `ai_configs` là additive.

---

## Upgrade Notes

1. Chạy migration `20260716120001_ai_config` (Prisma db push auto-runs on boot)
2. Admin cấu hình AI trong Settings -> AI Chat
3. Tất cả dual-mode parity đã verified
