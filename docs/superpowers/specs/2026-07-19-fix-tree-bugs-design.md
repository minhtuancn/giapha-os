# Fix 4 Bugs Gia Phả OS — Spec

**Date**: 2026-07-19
**Author**: dev
**Status**: Approved (design)

---

## Context

Sau khi deploy bản mới (relationship types `spouse`/`parent_child`), user báo cáo 4 lỗi trên production `https://giapha.go7s.net`:

1. **MemberDetailModal 401** — Bấm vào thành viên hiện lỗi "Đã xảy ra lỗi. Vui lòng thử lại."
2. **Gen expansion** — Từ cây gia phả, bấm vào đời 1 (Đoàn Văn Dung, Đoàn Minh Tuấn) không hiển thị các đời sau.
3. **Nav "Cây gia phả" sai** — Từ `/f/[slug]/dashboard`, bấm "Cây gia phả" hiển thị công cụ "Tính toán gia phả" (LineageManager) thay vì cây phả hệ.
4. **i18n thiếu key** — Console báo `MISSING_MESSAGE: tree.toolbar.collapse (vi)` và `tree.toolbar.expand (vi)`.

Tất cả 4 bug độc lập, không liên quan đến nhau ngoài việc cùng nằm trên luồng tree visualization.

---

## Bug 1 — MemberDetailModal 401

### Root Cause
`app/api/v1/persons/[id]/relationships/route.ts` line 17-24 chỉ dùng `validateApiKey(request)` để auth. Hàm này check bảng `family_settings.api_key_enabled` — nếu user chưa bật API key, trả về `{ valid: false, error: "API access is disabled" }` **bất chấp** request có JWT Bearer token hợp lệ hay không.

`MemberDetailModal` gọi endpoint này qua `apiClient.get(...)` với JWT Bearer → bị 401.

Contrast: `app/api/v1/persons/[id]/route.ts` dùng dual-auth (API key trước, fallback JWT qua `verifyAuth`), nên activity đó hoạt động.

### Fix
File: `app/api/v1/persons/[id]/relationships/route.ts`

```ts
import { verifyAuth } from "@/utils/api/auth";

// Thay thế dòng 21-24:
const apiKeyAuth = await validateApiKey(request);
if (!apiKeyAuth.valid) {
  const auth = await verifyAuth(request);
  if (!auth.valid) {
    return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  }
}
```

**Bonus fix** (cùng file, line 116): `.eq("type", "marriage")` → `.eq("type", "spouse")` — DB lưu `spouse` không phải `marriage`, nếu không in-law query trả rỗng.

### Verify
- `curl /api/v1/persons/{id}/relationships` với Bearer token → 200 (không còn 401)
- MemberDetailModal mở được, hiển thị relationships

---

## Bug 2 — Gen expansion không hoạt động

### Root Cause
`components/DashboardContext.tsx` init `rootId` state qua `useEffect(() => {...}, [])` (empty deps) — chỉ chạy 1 lần lúc mount.

Flow hiện tại:
1. `members/page.tsx` render lúc đầu với `finalRootId = undefined` → `<DashboardProvider initialRootId={undefined}>`
2. Provider mount: `useState(null)` + `useEffect([])` set `rootId = null`
3. Fetch xong → `setFinalRootId(id)` → re-render Provider với `initialRootId` mới
4. **Nhưng `useEffect([])` không chạy lại** → `rootId` vẫn `null`
5. `DashboardViews` nhận `rootId = null` → fallback dùng `persons[0]` (Đoàn Trí Tuệ, gen=2) thay vì tổ tiên gen=1
6. → Cây hiển thị từ sai root, "bấm vào đời 1" không ra đời sau vì root bị sai

Data relationships hoàn toàn đúng hướng (`person_a=parent → person_b=child`), đã verify qua API.

### Fix
File: `components/DashboardContext.tsx`

Thêm 1 effect riêng lắng nghe `initialRootId`:
```ts
// Giữ nguyên effect init URL params (empty deps)
useEffect(() => {
  const avatarParam = searchParams.get("avatar");
  setShowAvatar(avatarParam !== "hide");
  // ... view, memberModalId ...
}, []);

// Thêm effect này:
useEffect(() => {
  if (initialRootId && !rootId) {
    setRootIdState(initialRootId);
  }
}, [initialRootId, rootId]);
```

Logic: chỉ set khi `initialRootId` có giá trị VÀ `rootId` chưa có (không ghi đè lựa chọn của user qua RootSelector).

### Verify
- `/dashboard/members` tự chọn tổ tiên gen=1 (Đoàn Văn Dung) thay vì người gen=2
- Bấm node cha → hiển thị node con đầy đủ (Đoàn Tiến Dũng, Đoàn Minh Tuấn...)
- Đổi root qua RootSelector → vẫn hoạt động

---

## Bug 3 — Nav "Cây gia phả" trỏ sai route

### Root Cause
`app/f/[slug]/dashboard/page.tsx` line 54-60 định nghĩa `navItems`:
- Line 55: `"Thành viên"` → `/dashboard/members` (đây mới là cây gia phả thực sự, render qua `DashboardViews` với MindmapTree/FamilyTree)
- Line 56: `"Cây gia phả"` → `/dashboard/lineage` (LineageManager — công cụ tính toán generation/birth order, **không phải** tree visualization)

User bấm "Cây gia phả" kỳ vọng thấy cây phả hệ nhưng nhận được công cụ tính toán.

### Fix (Approach 2 — route riêng, approved)
Tạo route mới `/f/[slug]/tree` render thẳng tree trong family context (Option 1 từ design).

**File 1 (mới)**: `app/f/[slug]/tree/page.tsx`
- Server component: `getUser()`, `getFamilyBySlug(slug)`, `getFamilyMembership()` — reuse logic từ `dashboard/page.tsx`
- Fetch `persons` + `relationships` cho family
- Render `<DashboardProvider initialRootId={rootId}>` → `<DashboardViews persons={...} relationships={...} canEdit={...} />`
- Set default view = "tree" bằng cách truyền `?view=tree` vào URL — `DashboardContext` đã đọc `searchParams.get("view")` trong init effect (line 41-42)
- Cần tính `rootId`: lấy từ family's default root person hoặc first person không có parent

**File 2**: `app/f/[slug]/dashboard/page.tsx`
- Sửa line 56: `"Cây gia phả"` → `href: /f/${slug}/tree`
- Giữ "Thành viên" → `/dashboard/members` (hoặc có thể đỏi label thành "Quản lý thành viên" để rõ nghĩa)

### Verify
- Từ `/f/[slug]/dashboard`, bấm "Cây gia phả" → `/f/[slug]/tree` hiển thị cây phả hệ (mindmap/tree view)
- URL nằm trong namespace `/f/[slug]` (nhất quán với sự kiện, bản đồ mộ)
- Không redirect ra `/dashboard/members`

---

## Bug 4 — i18n thiếu key

### Root Cause
`components/MindmapToolbar.tsx` gọi `t("toolbar.collapse")` và `t("toolbar.expand")` nhưng `messages/vi.json` (và en/zh) chỉ định nghĩa `toolbar.collapseAll` / `toolbar.expandAll` (dùng bởi `BaseToolbar.tsx`).

→ Runtime báo `MISSING_MESSAGE: tree.toolbar.collapse (vi)` và `tree.toolbar.expand (vi)`.

### Fix
Thêm 2 key vào `tree.toolbar` trong cả 3 files:

```json
// messages/vi.json
"toolbar": { ..., "collapse": "Thu gọn", "expand": "Mở rộng", ... }

// messages/en.json
"toolbar": { ..., "collapse": "Collapse", "expand": "Expand", ... }

// messages/zh.json
"toolbar": { ..., "collapse": "收起", "expand": "展开", ... }
```

### Verify
- Console không còn `MISSING_MESSAGE`
- Nút Expand/Collapse trên MindmapToolbar hiển thị đúng text tiếng Việt

---

## Implementation Order

1. **Bug 1** — `app/api/v1/persons/[id]/relationships/route.ts` (auth + spouse fix)
2. **Bug 2** — `components/DashboardContext.tsx` (useEffect sync)
3. **Bug 4** — `messages/{vi,en,zh}.json` (thêm key)
4. **Bug 3** — `app/f/[slug]/tree/page.tsx` (mới) + `app/f/[slug]/dashboard/page.tsx` (nav update)

Bug 3 route mới reuse `DashboardProvider` + `DashboardViews` đã fix ở Bug 2.

---

## Testing

- `pnpm lint` — 0 warnings
- `npx tsc --noEmit` — 0 errors
- `pnpm test` — không regression (baseline: 7 pre-existing failures)
- Manual verify trên local Docker (port 3000):
  - MemberDetailModal mở được
  - Cây chọn đúng root gen=1, expand được đời sau
  - `/f/[slug]/tree` render cây
  - Console sạch (không MISSING_MESSAGE)
- Deploy qua Docker rebuild → verify production `giapha.go7s.net`

---

## Out of Scope

- Không đổi UI component structure (MindmapTree, FamilyTree, DashboardViews giữ nguyên)
- Không đổi data model hay relationship types
- Không fix LineageManager logic (chỉ đổi nav link)
- Không setup Coolify deploy (user làm thủ công qua UI)
