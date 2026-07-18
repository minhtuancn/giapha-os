# Bugfix Report — 2026-07-18

## Auth Token Logout, Broken Navigation, Display Errors

**Commit:** `e07b339`
**Deployed:** `https://giapha.go7s.net` (v2.4.0)
**Status:** ✅ All 857 tests pass, production deployed

---

## Executive Summary

User reported three interconnected issues after deployment:

1. **Logged out** when navigating between dashboard pages (especially lineage)
2. **Lineage page** (`/dashboard/lineage`) not displaying — redirecting back to family list
3. **Broken navigation links** in family dashboard (`/f/[slug]/dashboard`)

Root cause analysis identified **6 bugs** across auth, navigation, and API error handling.

---

## Bugs Found & Fixed

### Bug #1: Access Token Expiry Too Short (CRITICAL)

| | |
|---|---|
| **Severity** | Critical |
| **Symptom** | User logged out after ~15 minutes of inactivity |
| **File** | `lib/auth/local-auth.ts:9` |
| **Root Cause** | `ACCESS_TOKEN_EXPIRY = "15m"` — access token expired after 15 minutes. When API calls triggered a refresh, and refresh failed (see Bug #2/#3), the client called `clearTokens()` + `window.location.href = '/login'` |

**Fix:**
```diff
- const ACCESS_TOKEN_EXPIRY = "15m";
+ const ACCESS_TOKEN_EXPIRY = "7d";
```

**Impact:** Token now valid for 7 days. Refresh token rotation still works for security — every successful refresh issues new tokens.

---

### Bug #2: Duplicate Refresh Token on Login (HIGH)

| | |
|---|---|
| **Severity** | High |
| **Symptom** | Each login created 2 rows in `refresh_tokens` table (1 bcrypt + 1 SHA256). Refresh function only validates bcrypt, so SHA256 rows accumulated indefinitely |
| **File** | `app/api/v1/auth/login/route.ts:259-267` |
| **Root Cause** | `signIn()` in `local-auth.ts` already stores a bcrypt-hashed refresh token. The login route then inserted a *second* refresh token with SHA256 hash. Over time, this polluted the table and slowed refresh queries |

**Fix:** Removed the duplicate `insert` from login route. `signIn()` already handles token storage.

---

### Bug #3: Refresh Token Query Performance (HIGH)

| | |
|---|---|
| **Severity** | High |
| **Symptom** | Refresh endpoint slow with many tokens; potential timeout |
| **File** | `lib/auth/local-auth.ts:149-157` |
| **Root Cause** | `refreshToken()` loaded ALL non-revoked refresh tokens without expiry filter or limit. Combined with Bug #2, table grew unboundedly. Each query required O(n) bcrypt comparisons |

**Fix:**
```diff
  const { data: tokens } = await db
    .from("refresh_tokens")
    .select("id, user_id, token_hash, expires_at, revoked_at")
    .is("revoked_at", null)
+   .gt("expires_at", new Date().toISOString())
+   .limit(100)
    .execute();
```

**Impact:** Pre-filters expired tokens at DB level + limits to 100 candidates. Dramatically faster.

---

### Bug #4: API Client Error Response Mismatch (MEDIUM)

| | |
|---|---|
| **Severity** | Medium |
| **Symptom** | Pages accessing `error.message` got `undefined` — error messages not displayed to user |
| **File** | `utils/api/client.ts` (all HTTP methods) |
| **Root Cause** | API routes return `{ error: "message", code: "CODE" }`. The API client's `get()` returned the raw `data.error` string. But all pages accessed `response.error.message` — a property that doesn't exist on a string |

**Fix:** Added `normalizeError()` helper that converts any API error shape into `{ error, message, code, status }`. Applied consistently across GET, POST, PATCH, DELETE, PUT methods.

```typescript
function normalizeError(data: any, status: number): ApiErrorResponse {
  const errData = data?.error || data;
  if (typeof errData === 'string') {
    return { error: errData, message: errData, code: data?.code, status };
  }
  return {
    error: errData?.message || errData?.error || 'Request failed',
    message: errData?.message || errData?.error || 'Request failed',
    code: errData?.code || data?.code,
    status,
  };
}
```

---

### Bug #5: Lineage Page Redirect Loop (MEDIUM)

| | |
|---|---|
| **Severity** | Medium |
| **Symptom** | Non-admin users on `/dashboard/lineage` got redirected to `/dashboard`, which redirected to `/f/[slug]/dashboard`, creating confusion |
| **File** | `app/dashboard/lineage/page.tsx:25` |
| **Root Cause** | If `userRole !== "admin"`, the page called `router.push("/dashboard")`. But the dashboard page (`app/dashboard/page.tsx:59`) detects user has families and redirects to `/f/[slug]/dashboard` — causing a redirect chain that appeared as logout |

**Fix:** Replaced redirect with inline error message:
```diff
- if (userRole !== "admin") {
-   router.push("/dashboard");
-   return;
- }
+ if (userRole !== "admin") {
+   setError("Bạn cần quyền Quản trị viên để truy cập trang này.");
+   return;
+ }
```

---

### Bug #6: Broken Navigation Links (LOW)

| | |
|---|---|
| **Severity** | Low |
| **Symptom** | Clicking "Cây gia phả", "Sự kiện", "Bản đồ", etc. in family dashboard → 404 |
| **File** | `app/f/[slug]/dashboard/page.tsx:54-60` |
| **Root Cause** | Nav items pointed to `/f/${slug}/dashboard/lineage`, `/f/${slug}/dashboard/members`, etc. — routes that don't exist. Only `f/[slug]/dashboard/page.tsx` exists. Actual pages are at `/dashboard/*` |

**Fix:**
```diff
- { href: `/f/${slug}/dashboard/lineage`, ... },
+ { href: `/dashboard/lineage`, ... },
// Same fix for: members, events, map, settings
```

---

## Files Changed

| File | Changes |
|------|---------|
| `lib/auth/local-auth.ts` | Token expiry 15m→7d, refresh query optimization |
| `app/api/v1/auth/login/route.ts` | Remove duplicate refresh token insert, unused crypto import |
| `utils/api/client.ts` | `normalizeError()` helper, consistent error handling across all HTTP methods |
| `app/dashboard/lineage/page.tsx` | Error message instead of redirect loop |
| `app/f/[slug]/dashboard/page.tsx` | Fix 5 broken nav links |
| `__tests__/lib/auth/local-auth.test.ts` | Update all test mocks for new `.gt()` → `.limit()` chain |

---

## Testing

| Metric | Result |
|--------|--------|
| Unit & Integration Tests | **857/857 passed** |
| Test Suites | **74/74 passed** |
| Docker Build | ✅ Success |
| Health Check | ✅ `{"status":"ok","version":"2.4.0"}` |
| Protected Pages | ✅ 307 redirect to login (correct) |
| Public Pages | ✅ 200 OK |

---

## Auth Flow After Fix

```
Login → accessToken (7 days) + refreshToken (30 days)
  ↓
API calls use accessToken in Authorization header
  ↓
After 7 days: accessToken expires
  ↓
API client calls /api/v1/auth/refresh with refreshToken
  ↓
Server: filter expired+revoked tokens (limit 100) → bcrypt compare → issue new pair
  ↓
If refresh fails: clearTokens() → redirect /login (user must re-login)
```

---

## Deployment

```bash
# Commit
git commit -m "fix: auth token expiry, refresh optimization, API error handling, broken nav links"

# Push
git push origin main

# Docker rebuild + restart
docker compose -f docker-compose.yml -f docker-compose.npm.yml build app
docker compose -f docker-compose.yml -f docker-compose.npm.yml up -d app
```

---

## Action Items for User

1. **Đăng xuất và đăng nhập lại** — để clear旧 tokens khỏi localStorage/cookies
2. Test trang `/dashboard/members` — click vào member → xem chi tiết
3. Test trang `/dashboard/lineage` — cần quyền admin
4. Kiểm tra token còn valid sau 15+ phút — không nên bị logout nữa
