# Task 4 Report: Social link/unlink API routes

## Files Created/Modified

| File | Action | Description |
|------|--------|-------------|
| `lib/db/prisma-adapter.ts` | Modified | Added the `accounts: "account"` mapping to `TABLE_TO_MODEL` |
| `app/api/v1/auth/social/link/route.ts` | Created | Handles listing linked accounts for the authenticated user |
| `app/api/v1/auth/social/link/[provider]/route.ts` | Created | POST initiates linking flow; DELETE unlinks a provider |
| `app/api/v1/auth/social/link/[provider]/callback/route.ts` | Created | Handles the OAuth callback and links the provider to the user account |
| `__tests__/api/v1/auth/social-link.test.ts` | Created | Automated tests covering all operations and safety boundaries |

## Implementation Details

1. **Prisma Adapter Configuration**: Added `accounts: "account"` to map the raw SQL table `"accounts"` to Prisma's `"account"` accessor name, allowing DB adapter calls such as `db.from("accounts")` to execute correctly.
2. **GET /api/v1/auth/social/link**: Retrieves the list of social accounts linked to the currently authenticated user (`provider, email, avatar_url, created_at`).
3. **POST /api/v1/auth/social/link/[provider]**: Validates request via `verifyAuth(request)`, generates a secure random 32-byte hexadecimal CSRF state, sets state and user cookies, and redirects the client to the OAuth provider's auth URL.
4. **DELETE /api/v1/auth/social/link/[provider]**: Unlinks the requested provider. Enforces security guardrail: if the provider is the only login method (no other social links) and the user has no local password hash, it returns a 400 error to prevent locking users out of their accounts.
5. **GET /api/v1/auth/social/link/[provider]/callback**: Receives the authentication code and CSRF state from the provider.
   - Verifies the state against the cookie.
   - Exchanges code for an access token.
   - Resolves provider user info (adapting fields like `sub`/`id` and avatar URL properties for Google and Facebook).
   - If the social account is already linked to another user, returns a 400/redirect error.
   - Saves the social link by calling `.upsert()` on the `accounts` table.
   - Clears temporary link cookies and redirects back to the dashboard settings page with success/error params.

## Verification

- **Automated Tests**: Created `__tests__/api/v1/auth/social-link.test.ts` which covers:
  - Authorization guards for listing, initiating, deleting, and callback processing.
  - Correct OAuth redirect URL construction and state cookie setup.
  - Safe DELETE logic enforcing that the user cannot remove their last authentication method.
  - Callback flow validating CSRF, token exchange, user identification, and upserting the connection record.
- **Test execution status**: **10/10 tests passed successfully** under Jest:
  ```
  PASS __tests__/api/v1/auth/social-link.test.ts
    Social Link API Routes
      GET /api/v1/auth/social/link
        ✓ returns 401 when unauthorized (8 ms)
        ✓ returns linked accounts list on success (5 ms)
      POST /api/v1/auth/social/link/[provider]
        ✓ returns 401 when unauthorized (2 ms)
        ✓ returns 400 when provider is not configured/enabled (15 ms)
        ✓ redirects to oauth provider with state cookies set (5 ms)
      DELETE /api/v1/auth/social/link/[provider]
        ✓ returns 401 when unauthorized (2 ms)
        ✓ prevents unlinking if it is the only login method and no password is set (9 ms)
        ✓ successfully deletes the link if user has other options (2 ms)
      GET /api/v1/auth/social/link/[provider]/callback
        ✓ redirects with error if CSRF state or user ID is invalid/missing (2 ms)
        ✓ successfully links the social account on valid callback (3 ms)
  ```
- **Lint status**: Zero linting or typechecking errors introduced in the modified/created files.
