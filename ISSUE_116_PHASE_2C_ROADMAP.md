# Issue #116 Phase 2C-4 Implementation Roadmap

**Status:** Phase 2B Complete (91% of components migrated)  
**Date:** March 8, 2026  
**Project:** Giapha OS - Vietnamese Family Genealogy Platform  

---

## 📊 Phase 2 Completion Status

### What's Done (20/22 components = 91%)
- ✅ **Phase 2A (4 components):** LogoutButton, BranchManager, GlobalSearch, CustomEventModal
- ✅ **Phase 2B (15 components):** 6 dashboard pages, 3 visualization pages, 2 utility pages, 2 photo galleries, 2 settings pages
- ✅ **Phase 2C Batch 5 (1 component):** DataImportExport
- ✅ **Build Status:** 0 TypeScript errors, 48 pages, avg 41.4s compile time

### What's Remaining (2/22 components = 9%)
1. **RelationshipManager.tsx** (1257 lines, VERY COMPLEX)
   - 13+ Supabase operations
   - Bidirectional relationship logic
   - Bulk add features
   - ~6-8 hours estimated

2. **LineageManager.tsx** (465 lines, MEDIUM)
   - Batch update operation
   - Generation calculation (BFS algorithm)
   - ~3-4 hours estimated

---

## 🔧 Phase 2C: Migration Detailed Plan

### Step 1: Create Backend API Endpoints (2-3 hours)

These endpoints are required to complete the remaining component migrations:

#### Endpoint 1: POST /api/v1/relationships
**Purpose:** Create a new relationship  
**Request Body:**
```json
{
  "person_a": "uuid",
  "person_b": "uuid",
  "type": "biological_child|marriage|sibling|godparent|etc",
  "note": "optional note",
  "marriage_order": 1
}
```
**Response:** 201 Created with relationship object

#### Endpoint 2: DELETE /api/v1/relationships/:id
**Purpose:** Delete a relationship  
**Response:** 204 No Content

#### Endpoint 3: PATCH /api/v1/persons/batch-update
**Purpose:** Batch update person fields (generation, birth_order)  
**Request Body:**
```json
{
  "updates": [
    { "id": "uuid", "generation": 1, "birth_order": 1 },
    { "id": "uuid", "generation": 2, "birth_order": 3 }
  ]
}
```
**Response:** 200 OK with count of updated records

#### Endpoint 4: GET /api/v1/persons/search
**Purpose:** Full-text search across persons  
**Query Parameters:** `q=search_term&limit=100`  
**Response:** Array of matching persons

**Note:** GET /api/v1/persons/:id/relationships already exists and returns enriched relationship data.

---

### Step 2: Migrate RelationshipManager.tsx (4-5 hours)

**Current Implementation:** 100% Supabase, 13+ operations  
**Target Implementation:** 100% apiClient with JWT

**Supabase Operations to Migrate:**
```typescript
// CURRENT (Supabase)
await supabase.from("relationships").insert({...});
await supabase.from("relationships").delete().eq('id', id);
await supabase.from("relationships").select(...).or(...);
await supabase.from("persons").select().ilike(...);

// TARGET (apiClient)
await apiClient.post("/api/v1/relationships", {...});
await apiClient.delete(`/api/v1/relationships/${id}`);
await apiClient.get(`/api/v1/persons/${personId}/relationships`);
await apiClient.get(`/api/v1/persons/search?q=${term}`);
```

**Key Challenges:**
1. **Bidirectional Logic:** Current code checks both person_a and person_b
   - Solution: Backend endpoint returns aggregated data with direction flag
   
2. **Bulk Operations:** Quick-add spouse + children
   - Solution: Multiple API calls in Promise.all()

3. **Search Integration:** Full-text search across persons
   - Solution: Use new search endpoint

**Implementation Timeline:**
- Hour 0-1: Analyze fetchRelationships() function
- Hour 1-2: Migrate read operations
- Hour 2-3: Migrate write operations (insert, delete)
- Hour 3-4: Test all relationship types
- Hour 4-5: Final validation and commit

---

### Step 3: Migrate LineageManager.tsx (2-3 hours)

**Current Implementation:** Supabase batch update in chunks of 20  
**Target Implementation:** apiClient batch update endpoint

**Supabase Operation to Migrate:**
```typescript
// CURRENT (Supabase)
for (let i = 0; i < updates.length; i += 20) {
  const chunk = updates.slice(i, i + 20);
  await Promise.all(
    chunk.map(u =>
      supabase
        .from("persons")
        .update({ generation: u.new_generation, birth_order: u.new_birth_order })
        .eq("id", u.id)
    )
  );
}

// TARGET (apiClient)
for (let i = 0; i < updates.length; i += 20) {
  const chunk = updates.slice(i, i + 20);
  const response = await apiClient.patch('/api/v1/persons/batch-update', {
    updates: chunk.map(u => ({
      id: u.id,
      generation: u.new_generation,
      birth_order: u.new_birth_order,
    }))
  });
}
```

**Implementation Timeline:**
- Hour 0-0.5: Understand generation algorithm
- Hour 0.5-1: Modify handleApply() to use new endpoint
- Hour 1-2: Test generation calculation
- Hour 2-3: Final validation and commit

---

## 📋 Phase 3: Route Guards & Middleware (4-6 hours)

### Objective: Protect Routes with JWT Validation

**Files to Create/Modify:**
1. **app/middleware.ts** - JWT validation for all requests
2. **Route Guards** - Protect /dashboard/* and /admin/* routes
3. **RBAC System** - Role-based access control

**Implementation:**
```typescript
// app/middleware.ts
export function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  
  // Public routes
  if (pathname.startsWith('/login') || pathname.startsWith('/public')) {
    return NextResponse.next();
  }
  
  // Protected routes - require JWT
  if (pathname.startsWith('/dashboard') || pathname.startsWith('/admin')) {
    const token = request.cookies.get('access_token')?.value;
    
    if (!token || isTokenExpired(token)) {
      return NextResponse.redirect(new URL('/login', request.url));
    }
    
    // Admin routes - require admin role
    if (pathname.startsWith('/admin')) {
      const user = parseToken(token);
      if (user.role !== 'admin' && user.role !== 'editor') {
        return NextResponse.redirect(new URL('/dashboard', request.url));
      }
    }
  }
  
  return NextResponse.next();
}

export const config = {
  matcher: [
    '/dashboard/:path*',
    '/admin/:path*',
  ],
};
```

**Testing Checklist:**
- [ ] Unauthenticated users redirected to /login
- [ ] Expired tokens trigger refresh
- [ ] Non-admin users blocked from /admin/*
- [ ] 401/403 errors handled gracefully
- [ ] Token refresh transparent to user

---

## 📋 Phase 4: Testing & Cleanup (5-8 hours)

### Objective: Comprehensive Testing & Remove Supabase Auth Dependencies

**Testing (3-4 hours):**
```typescript
// utils/auth/__tests__/jwt.test.ts
- Test parseToken() with valid/invalid tokens
- Test isTokenExpired() with edge cases
- Test getCurrentUser() extraction

// utils/api/__tests__/client.test.ts
- Test 401 auto-refresh
- Test request queuing during refresh
- Test error handling
- Test token injection in headers

// __tests__/e2e/auth.test.ts
- Test login flow
- Test dashboard access after login
- Test logout flow
- Test expired token recovery
```

**Cleanup (1-2 hours):**
- Remove Supabase auth imports from components
- Remove `createClient()` calls (except in UserProvider)
- Update README with JWT migration notes
- Document which components still use Supabase Storage (acceptable)

**Deliverables:**
- Full test suite for JWT/apiClient
- E2E tests for auth flows
- Updated documentation
- Clean git history

---

## 📊 Remaining Work Summary

| Phase | Effort | Status | Dependency |
|-------|--------|--------|------------|
| **Phase 2C Batch 1-2: RelationshipManager** | 6-8h | Blocked | Backend endpoints needed |
| **Phase 2C Batch 3: LineageManager** | 3-4h | Ready | Batch update endpoint needed |
| **Phase 3: Route Guards** | 4-6h | Ready | After Phase 2C complete |
| **Phase 4: Testing** | 5-8h | Ready | After Phase 3 complete |
| **TOTAL** | 18-26h | 2-4 days | Sequential dependency |

---

## 🎯 Next Immediate Actions

1. **This Session (Backend):** Create 3-4 API endpoints
2. **Session 2 (Frontend):** Migrate RelationshipManager
3. **Session 3 (Frontend):** Migrate LineageManager  
4. **Session 4 (Infrastructure):** Implement middleware + testing
5. **Session 5 (Deployment):** Deploy and monitor

---

## 📈 Success Metrics

- [ ] All 22 components migrated (100% Phase 2)
- [ ] 0 TypeScript errors
- [ ] Build time < 70 seconds
- [ ] 0 regressions
- [ ] Middleware protecting all sensitive routes
- [ ] Full test coverage for JWT/auth
- [ ] All tests passing
- [ ] Deployment to production successful

---

## 📝 Git Commit Strategy

Each phase should have a clean, descriptive commit:

```bash
# Phase 2C
git commit -m "feat: Issue #116 Phase 2C - Migrate RelationshipManager to JWT API

- Created POST /api/v1/relationships endpoint
- Created DELETE /api/v1/relationships/:id endpoint
- Migrated RelationshipManager component to use apiClient
- All relationship types tested
- Build: 0 errors

Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>"
```

---

**Document Version:** 1.0  
**Last Updated:** March 8, 2026  
**Author:** GitHub Copilot + Development Team
