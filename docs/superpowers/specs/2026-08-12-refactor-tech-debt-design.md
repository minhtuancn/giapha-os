# Spec 4: Refactor & Technical Debt

## Mục tiêu

Giảm nợ kỹ thuật mà không đổi behavior business, chia nhỏ unit quá khổ, bịt
lỗ hổng type-safety ở API boundary, nâng coverage và giảm bundle size. Mọi thay
đổi phải pass lint + tsc + targeted tests + build. Không đổi schema DB, không đổi
auth/security contract (giữ Spec 1/2 đã định).

Spec này **không** viết feature mới; chỉ cải thiện code hiện có.

## Bằng chứng hiện tại (từ rà soát)

- Monorepo pnpm + Turborepo; root Next.js 16 App Router + `apps/api` Fastify.
- `app/` có 60+ components, nhiều page dashboard >400 lines; risk component quá
  khổ khó test/revue.
- API responses dùng `any`/`Record<string, unknown>` ở một số route; client
  `packages/api-client` chưa cover hết endpoint → type drift giữa server/client.
- Coverage threshold hiện tại thấp (45 branch / 50 func-line-statement) — dưới
  mức thông thường; nhiều util (`utils/kinshipHelpers`, `utils/date`, CSV, GEDCOM)
  chưa có unit test dù là logic thuần dễ test.
- Bundle: nhiều page import whole library (vd D3, Recharts, Leaflet) không
  dynamic import → initial JS lớn.
- `AppShell.test.tsx` OOM (Spec 1 fix riêng) là triệu chứng component/provider
  isolation kém.

## Phạm vi

### Bao gồm

1. **Component splitting**
   - Tách các page/component >300 lines thành leaf components + container rõ ràng.
   - Mỗi leaf component có một trách nhiệm, nhận props typed, testable độc lập.
   - Không rewrite UI; chỉ tách để test/đọc dễ hơn. Ưu tiên dashboard pages có
     nhiều conditional render/form.

2. **Type-safe API boundary**
   - Định nghĩa shared response/types cho các route `app/api/v1/*` chưa có.
   - Mở rộng `packages/api-client` hoặc `packages/types` để client dùng cùng type
     với server (single source of truth qua `packages/types`).
   - Loại `any` ở response handler; nếu cần宽松, dùng zod-inferred type.
   - API route validation giữ Zod (đã có ở `apps/api/src/validation`); áp dụng
     cùng pattern cho Next.js routes chưa validate.

3. **Test coverage lift**
   - Viết unit test cho logic thuần chưa cover: `utils/kinshipHelpers`,
     `utils/date`, `utils/csv`, `utils/gedcom`, `lib/calendar/*` (từ Spec 3),
     `lib/ocr/extractGraveDetails` (từ Spec 3).
   - Nâng threshold từng bước: 45→60 branch, 50→70 func/line, sau khi có test.
     Không nâng threshold trước khi có test thực tế.
   - Tái dùng `__tests__/utils.ts` helpers (mock request/user/JWT).

4. **Bundle size**
   - Dynamic import (`next/dynamic`) cho heavy client libs: D3 (tree), Leaflet
     (map), Recharts (stats), fengshui/tuvi compute.
   - Code-split dashboard routes theo segment.
   - Đo baseline (`@next/bundle-analyzer` hoặc `next build` output) trước/sau;
     mục tiêu giảm initial JS chuyển trang nặng.

5. **Lint/type hygiene**
   - Xóa unused imports/vars được ESLint báo nhưng chưa fix.
   - Chuẩn hóa `eslint-disable` — chỉ giữ khi có comment giải thích WHY.
   - `tsc --noEmit` sạch trên toàn workspace.

### Không bao gồm

- Thay đổi schema DB / migration.
- Đổi auth model, security boundary, role enforcement.
- Viết feature mới (thuộc Spec 3).
- Chuyển framework (Next.js → khác), chuyển state lib.
- Rewrite toàn bộ component thành mới (chỉ tách, không viết lại).

## Kiến trúc đích (không đổi shape)

```
packages/types   ← single source of truth (API req/resp, domain models)
packages/api-client ← typed SDK consume packages/types
app/api/v1/*    ← Zod-validated, typed response
app/ (pages)    ← dynamic import heavy libs; split components
__tests__/      ← unit cho logic thuần + API/component tests
```

## Trình tự triển khai

1. Baseline: chạy `next build` lưu bundle report; chạy coverage lưu số.
2. Type-safe: thêm types thiếu vào `packages/types`; mở rộng api-client; fix
   `any` ở route response. Tsc sạch.
3. Component splitting: tách page >300 lines thành leaf + container; test leaf.
4. Bundle: dynamic import heavy libs; re-measure build.
5. Coverage: viết unit cho utils chưa cover; nâng threshold từng bước.
6. Hygiene: ESLint fix + tsc sạch toàn workspace.
7. Chạy acceptance 2 lần liên tiếp.

## Test plan

```bash
pnpm lint
pnpm exec tsc --noEmit        # toàn workspace
pnpm test -- --coverage       # đo threshold mới
pnpm build                    # đo bundle
pnpm exec playwright test e2e/smoke.spec.ts
```

Unit mới: `utils/kinshipHelpers`, `utils/date`, `utils/csv`, `utils/gedcom`,
`lib/calendar/*`, `lib/ocr/extractGraveDetails`. Component test cho leaf tách ra.

## Acceptance criteria

- `pnpm lint` + `tsc --noEmit` sạch toàn workspace.
- Không còn `any` ở API response handler chính; client dùng type từ `packages/types`.
- Mỗi component tách ra <300 lines, có unit/component test riêng (nếu có logic).
- Heavy libs (D3/Leaflet/Recharts/fengshui/tuvi) dynamic import; bundle initial
  JS trang nặng giảm measurable vs baseline.
- Coverage: branch ≥60, func/line/statement ≥70 (sau khi có test thực tế).
- Không đổi schema, auth, security contract.
- Full Jest + smoke E2E pass ổn định (Spec 1 OOM đã fix).

## Files dự kiến

| Nhóm | Files |
|---|---|
| Types | `packages/types/src/*` (thêm API req/resp), `packages/api-client/src/*` |
| API routes | `app/api/v1/*/route.ts` (Zod + typed response) |
| Components | `components/*`, `app/dashboard/**/page.tsx` (tách leaf) |
| Bundle | `app/dashboard/**` (dynamic import), `next.config*` nếu cần |
| Tests | `__tests__/utils/*`, `__tests__/lib/*`, `__tests__/components/*` |
| Config | `jest.config.js` (threshold), `.eslintrc`/flat config, `package.json` |
