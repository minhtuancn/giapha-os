# Fix 4 Tree Bugs Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix 4 bugs in tree visualization: (1) MemberDetailModal 401, (2) Gen expansion rootId sync, (3) Family dashboard nav to wrong route, (4) Missing i18n keys.

**Architecture:** 4 independent bug fixes, each modifying 1-2 files. Reuse existing components (DashboardProvider, DashboardViews, DashboardContext). No new components, no data model changes.

**Tech Stack:** Next.js 16, React 19, TypeScript, Supabase/Prisma, next-intl i18n, pnpm

---

## Global Constraints

- `pnpm lint` — 0 warnings allowed (ESLint strict)
- `npx tsc --noEmit` — 0 errors (TypeScript strict)
- `pnpm test` — no new regressions (baseline: 7 pre-existing failures in wizardHelpers + header-accessibility)
- All user-facing copy in `messages/{vi,en,zh}.json`
- Variables, functions, files, comments in English
- Prefer Server Components; `'use client'` only for browser state/effects/handlers
- Path aliases: `@/*`, `@giapha-os/types`, `@giapha-os/api-client`
- Conventional Commits: `fix: ...`, `feat: ...`, `chore: ...`
- Test files: `*.test.ts`/`*.test.tsx` under `__tests__/`

---

## File Map

| Bug | Files to Modify | Type |
|-----|----------------|------|
| 1 | `app/api/v1/persons/[id]/relationships/route.ts` | Modify |
| 2 | `components/DashboardContext.tsx` | Modify |
| 3 | `app/f/[slug]/tree/page.tsx` (new), `app/f/[slug]/dashboard/page.tsx` | Create + Modify |
| 4 | `messages/vi.json`, `messages/en.json`, `messages/zh.json` | Modify |

---

## Task Breakdown

### Task 1: Fix Bug 1 — Auth fallback + spouse type in relationships route

**Files:**
- Modify: `app/api/v1/persons/[id]/relationships/route.ts:21-24, 116`
- Test: `__tests__/api/v1/persons/[id]/relationships.test.ts` (new)

**Interfaces:**
- Consumes: `validateApiKey(request)` from `utils/validateApiKey`, `verifyAuth(request)` from `utils/api/auth`
- Produces: Authenticated GET `/api/v1/persons/[id]/relationships` returning formatted relationships

- [ ] **Step 1.1: Write failing test**

```typescript
// __tests__/api/v1/persons/[id]/relationships.test.ts
import { GET } from "@/app/api/v1/persons/[id]/relationships/route";
import { createMockRequest } from "@/__tests__/utils";

describe("GET /api/v1/persons/[id]/relationships", () => {
  it("returns 401 when no auth header and no api key", async () => {
    const req = createMockRequest("GET", "/api/v1/persons/test-id/relationships");
    const response = await GET(req, { params: Promise.resolve({ id: "test-id" }) });
    expect(response.status).toBe(401);
  });

  it("returns 200 with valid JWT token", async () => {
    // Mock verifyAuth to return valid user
    // Mock DB to return sample relationships
    const req = createMockRequest("GET", "/api/v1/persons/test-id/relationships", {
      headers: { Authorization: "Bearer valid-jwt-token" }
    });
    const response = await GET(req, { params: Promise.resolve({ id: "test-id" }) });
    expect(response.status).toBe(200);
  });

  it("uses spouse type for in-law query (not marriage)", async () => {
    // Verify DB query uses "spouse" not "marriage"
  });
});
```

- [ ] **Step 1.2: Run test to verify it fails**

```bash
pnpm test __tests__/api/v1/persons/[id]/relationships.test.ts -v
# Expected: FAIL - route uses validateApiKey only
```

- [ ] **Step 1.3: Implement fix**

```typescript
// app/api/v1/persons/[id]/relationships/route.ts
import { validateApiKey } from "@/utils/validateApiKey";
import { verifyAuth } from "@/utils/api/auth";  // ADD

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  // REPLACE lines 21-24:
  const apiKeyAuth = await validateApiKey(request);
  if (!apiKeyAuth.valid) {
    const auth = await verifyAuth(request);
    if (!auth.valid) {
      return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
    }
  }

  // ... rest of function

  // FIX line 116: .eq("type", "marriage") → .eq("type", "spouse")
  .eq("type", "spouse")
  // ...
}
```

- [ ] **Step 1.4: Run test to verify it passes**

```bash
pnpm test __tests__/api/v1/persons/[id]/relationships.test.ts -v
# Expected: PASS
pnpm lint && npx tsc --noEmit
# Expected: 0 warnings, 0 errors
```

- [ ] **Step 1.5: Manual verify on local Docker**

```bash
TOKEN=$(curl -s -X POST http://localhost:3000/api/v1/auth/login -H 'Content-Type: application/json' -d '{"email":"vietkeynet@gmail.com","password":"<mật khẩu lưu ngoài repo>"}' | python3 -c "import sys,json;print(json.load(sys.stdin)['access_token'])")
curl -s -H "Authorization: Bearer $TOKEN" "http://localhost:3000/api/v1/persons/d0000020-0000-0000-0000-000000000001/relationships" | python3 -c "import sys,json;d=json.load(sys.stdin);print(f'Status: OK, rels: {len(d)}')"
# Expected: Status: OK, rels: N
```

- [ ] **Step 1.6: Commit**

```bash
git add app/api/v1/persons/[id]/relationships/route.ts __tests__/api/v1/persons/[id]/relationships.test.ts
git commit -m "fix: add JWT auth fallback to persons/[id]/relationships route; use spouse type for in-law query"
```

---

### Task 2: Fix Bug 2 — DashboardProvider sync rootId from initialRootId prop

**Files:**
- Modify: `components/DashboardContext.tsx:33, 37-62`
- Test: `__tests__/components/DashboardContext.test.tsx` (new)

**Interfaces:**
- Consumes: `initialRootId` prop (string | null), `useSearchParams` from next/navigation
- Produces: `rootId` state in context synced from `initialRootId` when it changes

- [ ] **Step 2.1: Write failing test**

```tsx
// __tests__/components/DashboardContext.test.tsx
import { render, screen, waitFor } from "@testing-library/react";
import { DashboardProvider, useDashboard } from "@/components/DashboardContext";
import { act } from "react";

describe("DashboardProvider rootId sync", () => {
  it("initializes rootId from initialRootId prop", async () => {
    function TestComponent() {
      const { rootId } = useDashboard();
      return <div data-testid="root-id">{rootId ?? "null"}</div>;
    }

    render(
      <DashboardProvider initialRootId="root-123">
        <TestComponent />
      </DashboardProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId("root-id").textContent).toBe("root-123");
    });
  });

  it("does not override rootId when initialRootId changes after user sets root", async () => {
    function TestComponent() {
      const { rootId, setRootId } = useDashboard();
      return (
        <div>
          <span data-testid="root-id">{rootId ?? "null"}</span>
          <button onClick={() => setRootId("user-choice")}>Set</button>
        </div>
      );
    }

    const { rerender } = render(
      <DashboardProvider initialRootId="initial-root">
        <TestComponent />
      </DashboardProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId("root-id").textContent).toBe("initial-root");
    });

    // User sets rootId
    act(() => {
      screen.getByText("Set").click();
    });

    await waitFor(() => {
      expect(screen.getByTestId("root-id").textContent).toBe("user-choice");
    });

    // Re-render with different initialRootId
    rerender(
      <DashboardProvider initialRootId="new-initial-root">
        <TestComponent />
      </DashboardProvider>
    );

    // Should NOT override user choice
    await waitFor(() => {
      expect(screen.getByTestId("root-id").textContent).toBe("user-choice");
    });
  });
});
```

- [ ] **Step 2.2: Run test to verify it fails**

```bash
pnpm test __tests__/components/DashboardContext.test.tsx -v
# Expected: FAIL - rootId not synced from initialRootId
```

- [ ] **Step 2.3: Implement fix**

```tsx
// components/DashboardContext.tsx
export function DashboardProvider({ children, initialRootId }: { children: React.ReactNode; initialRootId?: string | null }) {
  const searchParams = useSearchParams();
  // ... existing state declarations ...

  // CHANGE: init rootId directly from initialRootId prop
  const [rootId, setRootIdState] = useState<string | null>(initialRootId ?? null);

  // Effect 1: init URL params (avatar, view, memberModalId) — runs once on mount
  useEffect(() => {
    const avatarParam = searchParams.get("avatar");
    setShowAvatar(avatarParam !== "hide");

    const viewParam = searchParams.get("view") as ViewMode;
    if (viewParam) setViewState(viewParam);

    if (typeof window !== "undefined") {
      const sp = new URLSearchParams(window.location.search);
      const modalId = sp.get("memberModalId");
      if (modalId && !memberModalId) {
        setMemberModalId(modalId);
      }
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ADD: Effect 2: sync rootId from initialRootId prop when it changes
  // Only set if we don't already have a rootId (don't override user choice)
  useEffect(() => {
    if (initialRootId && !rootId) {
      setRootIdState(initialRootId);
    }
  }, [initialRootId, rootId]);

  // ... rest unchanged
}
```

- [ ] **Step 2.4: Run test to verify it passes**

```bash
pnpm test __tests__/components/DashboardContext.test.tsx -v
# Expected: PASS
pnpm lint && npx tsc --noEmit
# Expected: 0 warnings, 0 errors
```

- [ ] **Step 2.5: Manual verify on local Docker**

```bash
# Check /dashboard/members loads with correct root (gen=1)
open http://localhost:3000/dashboard/members
# Verify tree shows Đoàn Văn Dung (gen=1) as root, expand to see gen=2/3
# Verify RootSelector can change root and it persists
```

- [ ] **Step 2.6: Commit**

```bash
git add components/DashboardContext.tsx __tests__/components/DashboardContext.test.tsx
git commit -m "fix: sync rootId from initialRootId prop in DashboardProvider"
```

---

### Task 3: Fix Bug 4 — Add missing i18n keys (tree.toolbar.collapse/expand)

**Files:**
- Modify: `messages/vi.json`, `messages/en.json`, `messages/zh.json`

**Interfaces:**
- Consumes: existing `tree.toolbar` namespace in all 3 locale files
- Produces: `tree.toolbar.collapse` and `tree.toolbar.expand` keys

- [ ] **Step 3.1: Write failing test (verification script)**

```bash
# Script to verify keys exist
cat > /tmp/verify-i18n.sh << 'EOF'
#!/bin/bash
for lang in vi en zh; do
  if ! grep -q '"collapse":' "messages/${lang}.json"; then
    echo "FAIL: messages/${lang}.json missing tree.toolbar.collapse"
    exit 1
  fi
  if ! grep -q '"expand":' "messages/${lang}.json"; then
    echo "FAIL: messages/${lang}.json missing tree.toolbar.expand"
    exit 1
  fi
done
echo "PASS: All locale files have collapse/expand keys"
EOF
chmod +x /tmp/verify-i18n.sh
```

- [ ] **Step 3.2: Run test to verify it fails**

```bash
/tmp/verify-i18n.sh
# Expected: FAIL (vi missing collapse/expand keys)
```

- [ ] **Step 3.3: Implement fix — add keys to all 3 files**

```json
// messages/vi.json (insert after "expandAll": "Mở rộng tất cả" line ~1413)
"toolbar": {
  ...,
  "collapse": "Thu gọn",
  "expand": "Mở rộng",
  ...
}
```

```json
// messages/en.json (insert after "expandAll": "Expand all" line ~1281)
"toolbar": {
  ...,
  "collapse": "Collapse",
  "expand": "Expand",
  ...
}
```

```json
// messages/zh.json (insert after "expandAll": "全部展开" line ~1846)
"toolbar": {
  ...,
  "collapse": "收起",
  "expand": "展开",
  ...
}
```

- [ ] **Step 3.4: Run test to verify it passes**

```bash
/tmp/verify-i18n.sh
# Expected: PASS

pnpm lint && npx tsc --noEmit
# Expected: 0 warnings, 0 errors
```

- [ ] **Step 3.5: Manual verify on local Docker**

```bash
# Open http://localhost:3000/dashboard/members?view=mindmap
# Check console: no MISSING_MESSAGE for tree.toolbar.collapse/expand
# Check MindmapToolbar buttons show "Thu gọn" / "Mở rộng"
```

- [ ] **Step 3.6: Commit**

```bash
git add messages/vi.json messages/en.json messages/zh.json
git commit -m "i18n: add tree.toolbar.collapse and tree.toolbar.expand keys for MindmapToolbar"
```

---

### Task 4: Fix Bug 3 — Create /f/[slug]/tree route for family tree visualization

**Files:**
- Create: `app/f/[slug]/tree/page.tsx`
- Modify: `app/f/[slug]/dashboard/page.tsx:56`

**Interfaces:**
- Consumes: `getUser()`, `getFamilyBySlug()`, `getFamilyMembership()` from `utils/auth/queries` + `utils/familyAuth`
- Produces: Server-rendered page at `/f/[slug]/tree` with tree visualization (DashboardViews) in family context

- [ ] **Step 4.1: Write failing test (verification script)**

```bash
cat > /tmp/verify-tree-route.sh << 'EOF'
#!/bin/bash
# Verify file exists and has correct structure
if [ ! -f "app/f/[slug]/tree/page.tsx" ]; then
  echo "FAIL: app/f/[slug]/tree/page.tsx not found"
  exit 1
fi

# Check it imports required auth functions
if ! grep -q "getFamilyBySlug" "app/f/[slug]/tree/page.tsx"; then
  echo "FAIL: missing getFamilyBySlug import"
  exit 1
fi

# Check it fetches persons + relationships for the family
if ! grep -q "persons" "app/f/[slug]/tree/page.tsx" || ! grep -q "relationships" "app/f/[slug]/tree/page.tsx"; then
  echo "FAIL: missing persons/relationships fetch"
  exit 1
fi

# Check dashboard page nav updated
if ! grep -q '/tree' "app/f/[slug]/dashboard/page.tsx"; then
  echo "FAIL: dashboard nav not updated to /tree"
  exit 1
fi

echo "PASS: Tree route structure correct"
EOF
chmod +x /tmp/verify-tree-route.sh
```

- [ ] **Step 4.2: Run test to verify it fails**

```bash
/tmp/verify-tree-route.sh
# Expected: FAIL (file doesn't exist yet)
```

- [ ] **Step 4.3: Implement fix — create new route page**

```tsx
// app/f/[slug]/tree/page.tsx
import { getDb } from "@/lib/db";
import { getFamilyBySlug, getFamilyMembership } from "@/utils/familyAuth";
import { getUser } from "@/utils/auth/queries";
import { redirect } from "next/navigation";
import { DashboardProvider } from "@/components/DashboardContext";
import DashboardViews from "@/components/DashboardViews";

interface Props {
  params: Promise<{ slug: string }>;
}

export default async function FamilyTreePage({ params }: Props) {
  const { slug } = await params;
  const user = await getUser();
  if (!user) redirect("/login");

  const family = await getFamilyBySlug(slug);
  if (!family) redirect("/families");

  const membership = await getFamilyMembership(user.id, family.id);
  if (!membership) redirect("/families");

  const canEdit = membership.role === "owner" || membership.role === "admin" || membership.role === "editor";

  const db = getDb();

  // Fetch persons for this family
  const { data: persons, error: personsErr } = await db
    .from("persons")
    .select("*")
    .eq("family_id", family.id)
    .order("birth_year", { ascending: true })
    .execute();

  if (personsErr) throw personsErr;

  // Fetch relationships for this family
  const { data: relationships, error: relsErr } = await db
    .from("relationships")
    .select("*")
    .eq("family_id", family.id)
    .execute();

  if (relsErr) throw relsErr;

  // Calculate default root: person with no parent (not person_b in any parent_child relationship)
  const childIds = new Set(
    (relationships ?? [])
      .filter((r) => r.type === "parent_child")
      .map((r) => r.person_b)
  );
  const roots = persons?.filter((p) => !childIds.has(p.id)) ?? [];
  const defaultRootId = roots[0]?.id ?? persons?.[0]?.id ?? null;

  return (
    <DashboardProvider initialRootId={defaultRootId}>
      <main className="min-h-screen bg-stone-50 dark:bg-stone-900">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {/* Family header with back link */}
          <div className="mb-6">
            <a
              href={`/f/${slug}/dashboard`}
              className="text-sm text-stone-500 hover:text-amber-600 transition-colors flex items-center gap-1"
            >
              ← {family.name}
            </a>
            <h1 className="text-2xl font-serif font-bold text-stone-800 dark:text-stone-100 mt-2">
              Cây gia phả
            </h1>
          </div>
          {/* Tree visualization — view defaults to "mindmap" via URL ?view=mindmap */}
          <DashboardViews
            persons={persons ?? []}
            relationships={relationships ?? []}
            canEdit={canEdit}
          />
        </div>
      </main>
    </DashboardProvider>
  );
}
```

- [ ] **Step 4.4: Implement fix — update dashboard nav**

```tsx
// app/f/[slug]/dashboard/page.tsx line 56
const navItems = [
  { href: `/dashboard/members`, icon: Users, label: 'Thành viên', desc: 'Quản lý nhân vật trong gia phả' },
  { href: `/f/${slug}/tree`, icon: GitMerge, label: 'Cây gia phả', desc: 'Xem cây phả hệ đa thế hệ' },  // CHANGED
  { href: `/dashboard/events`, icon: CalendarDays, label: 'Sự kiện', desc: 'Sinh nhật, ngày giỗ, lễ kỷ niệm' },
  { href: `/dashboard/map`, icon: Map, label: 'Bản đồ mộ phần', desc: 'Vị trí GPS các ngôi mộ' },
  { href: `/dashboard/settings`, icon: Settings, label: 'Cài đặt', desc: 'Bot, thông báo, quyền truy cập' },
];
```

- [ ] **Step 4.5: Run test to verify it passes**

```bash
/tmp/verify-tree-route.sh
# Expected: PASS

pnpm lint && npx tsc --noEmit
# Expected: 0 warnings, 0 errors
```

- [ ] **Step 4.6: Manual verify on local Docker**

```bash
# 1. Go to family dashboard
open http://localhost:3000/f/ho-doan-minh-tuan/dashboard
# Click "Cây gia phả" → should navigate to /f/ho-doan-minh-tuan/tree

# 2. Verify tree page loads
open http://localhost:3000/f/ho-doan-minh-tuan/tree
# Should show tree visualization (MindmapTree by default due to ?view=mindmap from context)
# Shows correct family members, root is gen=1 ancestor

# 3. Verify back link works
# Click "← Hồ Đoàn Minh Tuấn" → back to dashboard
```

- [ ] **Step 4.7: Commit**

```bash
git add app/f/[slug]/tree/page.tsx app/f/[slug]/dashboard/page.tsx
git commit -m "feat: add /f/[slug]/tree route for family tree visualization; update dashboard nav"
```

---

## Final Verification

After all 4 tasks complete:

```bash
# Full test suite
pnpm test
# Expected: No new failures (7 pre-existing OK)

# Lint + typecheck
pnpm lint && npx tsc --noEmit
# Expected: 0 warnings, 0 errors

# Manual E2E on local Docker (port 3000)
# 1. MemberDetailModal opens without error
# 2. /dashboard/members shows correct root (gen=1), expand works
# 3. /f/[slug]/dashboard → click "Cây gia phả" → /f/[slug]/tree shows tree
# 4. Console clean (no MISSING_MESSAGE)

# Build Docker
DB_PORT=5434 docker compose up -d --build app
# Verify container healthy

# Deploy to Coolify (manual via UI)
```

---

## Execution Options

**Plan complete and saved to `docs/superpowers/plans/2026-07-19-fix-tree-bugs.md`. Two execution options:**

**1. Subagent-Driven (recommended)** - I dispatch a fresh subagent per task, review between tasks, fast iteration

**2. Inline Execution** - Execute tasks in this session using executing-plans, batch execution with checkpoints

**Which approach?**