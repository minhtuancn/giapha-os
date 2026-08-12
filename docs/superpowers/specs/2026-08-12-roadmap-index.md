# Roadmap Gia Phả OS — 4 Specs (2026-08-12)

Phân chia theo thứ tự ưu tiên, mỗi spec độc lập, testable, không conflict nhau.

| # | Spec | File | Mục tiêu | Dependency |
|---|------|------|---------|------------|
| 1 | Production Stability & Dev Parity | `2026-08-12-production-stability-design.md` | Dev có PG/Redis/MinIO; health contract; Jest không OOM; CI parity; Coolify gate | — (làm trước) |
| 2 | Loại bỏ Supabase Runtime | `2026-08-12-supabase-runtime-removal-design.md` | Thuần PostgreSQL/Prisma/JWT/MinIO; memorial qua adapter; xóa Supabase env/dep | Sau Spec 1 |
| 3 | Feature Delivery (OCR, Calendar/Tử Vi, AI) | `2026-08-12-feature-delivery-design.md` | 3 feature độc lập, tenant-scoped, no new schema, tái dùng lib/tuvi + C1 infra | Song song Spec 2 (không conflict schema) |
| 4 | Refactor & Technical Debt | `2026-08-12-refactor-tech-debt-design.md` | Tách component, type-safe API, nâng coverage, giảm bundle | Sau Spec 1/2 ổn định |

## Thứ tự đề xuất

1. **Spec 1** → nền tảng ổn định (health, Jest, CI, deploy gate).
2. **Spec 2** song song hoặc ngay sau Spec 1 → xóa Supabase runtime.
3. **Spec 3** → giao feature (Calendar trước, C4, rồi C5 OCR nặng nhất).
4. **Spec 4** → dọn nợ kỹ thuật sau khi base ổn định.

## Nguyên tắc chung

- Mỗi spec: lint + tsc + targeted Jest + build + smoke E2E trước khi merge.
- Không đổi schema DB business không cần thiết.
- Tenant isolation (family-scoped) bắt buộc mọi API.
- i18n đủ vi/en/zh cho mọi string mới.
- Không import `@supabase/*` sau Spec 2 (static guard).
