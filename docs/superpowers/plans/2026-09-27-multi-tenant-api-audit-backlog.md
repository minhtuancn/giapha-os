# Multi-Tenant Family Scope API Security Audit & Backlog Plan

> **Trạng thái 2026-12-26: đã xong.** Kết quả ở `docs/reports/2026-12-26-project-audit.md`; phần còn lại ở `docs/ROADMAP.md`.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Thoroughly audit and classify multi-tenant isolation, role authorization, and database scoping (`getDb(familyId)` and `requireFamilyContext`) across all relevant REST API routes and endpoints in GiaPha-OS; establish regression tests for any confirmed defect and document backlogs for broader workflows.

**Architecture:** Enforce defense-in-depth isolation:
1. `requireFamilyContext(request)` or `verifyAuth(request)` + `hasFamilyAccess(auth, familyId)` at the route boundary.
2. Tenant-scoped database queries via `getDb(familyId)` which appends `family_id` to queries and mutations across all `TENANT_TABLES`.
3. Strict role and permission checks separating `owner`/`admin`/`editor` mutations from `member` read-only access.
4. Independent verification and tracking without commingling broader audit findings into existing PRs (#2, #3).

**Tech Stack:** Next.js App Router, TypeScript, PostgreSQL, Prisma adapter, Jest.

**Spec:** `docs/superpowers/specs/2026-09-27-family-scope-pr-audit-design.md`

## Global Constraints

- Preserve uncommitted edits in `apps/api/node_modules/fastify`, `apps/api/package.json`, `package.json`, and `pnpm-lock.yaml`.
- Do not modify production data, push to `main`, or deploy.
- Do not repeat or use the exposed `origin` credential; rotate it before remote authenticated actions.
- Keep any finding outside PR #2 / PR #3 isolated in this audit backlog plan or as a separate new PR.
- Add regression tests before implementing code fixes.

## Review Focus

- API routes taking `x-family-id` header vs resolving family from token membership → verify token membership check exists.
- Routes performing write operations (`POST`, `PATCH`, `DELETE`) with `getDb()` lacking explicit `familyId` → evaluate if tenant isolation is breached or handled at record level.
- Routes allowing member caller to mutate family data (relationships, branches, graves, events) → ensure 403 Forbidden.
- Routes querying across multiple families for single-family user → ensure tenant query filters apply.
- Endpoints exporting/importing family records → ensure caller cannot export another family's GEDCOM/JSON/CSV.

---

### Task 1: Audit Core Person & Relationship Routes

**Files:**
- Read: `app/api/v1/persons/route.ts`
- Read: `app/api/v1/persons/[id]/route.ts`
- Read: `app/api/v1/persons/[id]/birth-order/route.ts`
- Read: `app/api/v1/relationships/route.ts`
- Read: `app/api/v1/relationships/[id]/route.ts`
- Test: `__tests__/api/v1/persons.test.ts`, `__tests__/api/v1/relationships.test.ts`

**Interfaces:**
- Consumes: `verifyAuth(request)`, `requireFamilyContext(request)`, `getDb(familyId)`.
- Produces: Audit matrix recording whether membership and familyId scoping are enforced.

- [ ] **Step 1: Audit `persons` and `relationships` route handlers**

Inspect each method (`GET`, `POST`, `PATCH`, `DELETE`):
- Is auth verified via `verifyAuth` or `requireFamilyContext`?
- Is caller checked against family membership via `hasFamilyAccess`?
- Does DB call use `getDb(familyId)`?
- Is role checked (`owner`/`admin`/`editor` for writes)?

- [ ] **Step 2: Add regression tests for any confirmed vulnerability**

If any person or relationship endpoint allows cross-tenant read or write, write a failing Jest test demonstrating foreign family access returning 403/404.

- [ ] **Step 3: Document findings in Audit Evidence**

Record status of each endpoint: `SECURE`, `DEFECT_CONFIRMED`, or `NEEDS_INVESTIGATION`.

---

### Task 2: Audit Branches, Graves, and Family Events Routes

**Files:**
- Read: `app/api/v1/branches/route.ts`
- Read: `app/api/v1/branches/[id]/route.ts`
- Read: `app/api/v1/graves/route.ts`
- Read: `app/api/v1/graves/[id]/route.ts`
- Read: `app/api/v1/family-events/route.ts`
- Read: `app/api/v1/family-events/[id]/route.ts`
- Test: `__tests__/api/v1/branches.test.ts`, `__tests__/api/v1/graves.test.ts`

**Interfaces:**
- Consumes: `getDb(familyId)`, `TENANT_TABLES` in `prisma-adapter.ts`.
- Produces: Verification of tenant isolation for branch, grave, and event records.

- [ ] **Step 1: Trace branch, grave, and event access control**

Verify that:
1. `branches` are filtered by `family_id`.
2. `grave_records` are isolated by `family_id` via adapter or query condition.
3. `family_events` are constrained to caller's active family.

- [ ] **Step 2: Add regression test if unscoped queries are found**

If `getDb()` without `familyId` is used on a tenant table without record-level validation, add a test proving cross-tenant data leak.

- [ ] **Step 3: Document findings in Audit Evidence**

---

### Task 3: Audit Import, Export & Media Upload Routes

**Files:**
- Read: `app/api/v1/export/route.ts`
- Read: `app/api/v1/import/route.ts`
- Read: `app/api/v1/upload/avatar/route.ts`
- Read: `app/api/v1/graves/[graveId]/photos/route.ts`
- Read: `app/api/v1/persons/[id]/photos/route.ts`
- Test: `__tests__/api/v1/export.test.ts`, `__tests__/api/v1/import.test.ts`

**Interfaces:**
- Consumes: `getDb(familyId)`, Storage providers (`getStorage()`).
- Produces: Verification that export files and media uploads do not allow cross-family access or IDOR.

- [ ] **Step 1: Check export and import authorization**

Verify:
1. Export only packages records where `family_id == auth.familyId`.
2. Import only inserts records into caller's authorized `familyId`.
3. Photo upload endpoints verify that target person/grave belongs to caller's family before persisting file and DB record.

- [ ] **Step 2: Document findings in Audit Evidence**

---

### Task 4: Synthesize Backlog & Action Items

- [ ] **Step 1: Compile Backlog Matrix**

Create an audit summary categorizing all findings by severity:
- **P0**: Tenant isolation bypass, unauthorized cross-family data mutation.
- **P1**: Missing server-side role check, unvalidated client parameters.
- **P2**: Inconsistent error response format, missing audit logging.

- [ ] **Step 2: Keep cleanly separated from PR #2 and PR #3**

Ensure no code changes for unrelated audit items are bundled into PR #2 or PR #3 branches.
