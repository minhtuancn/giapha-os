 

// Mock jose before any imports
const mockSign = jest.fn().mockResolvedValue("mock-access-token");
const mockSignJWT = jest.fn().mockImplementation(() => ({
  setProtectedHeader: jest.fn().mockReturnThis(),
  setIssuedAt: jest.fn().mockReturnThis(),
  setExpirationTime: jest.fn().mockReturnThis(),
  sign: mockSign,
}));

const mockJwtVerify = jest.fn();

jest.mock("jose", () => ({
  SignJWT: mockSignJWT,
  jwtVerify: mockJwtVerify,
}));

// Mock getDb
const mockDb = {
  from: jest.fn(),
  transaction: jest.fn(),
};

jest.mock("@/lib/db", () => ({
  getDb: () => mockDb,
}));

// Mock Redis client (dynamic import in signOut)
const mockRedisSet = jest.fn().mockResolvedValue("OK");
jest.mock("@/lib/redis/client", () => ({
  getRedis: () => ({
    set: mockRedisSet,
    get: jest.fn().mockResolvedValue(null),
  }),
  closeRedis: jest.fn(),
}));

import { LocalAuthProvider } from "@/lib/auth/local-auth";
import bcrypt from "bcryptjs";

function setupDbFrom(handlers: Record<string, any>) {
  const tableCallCounts: Record<string, number> = {};
  mockDb.transaction.mockImplementation(async (callback: (tx: typeof mockDb) => Promise<unknown>) => callback(mockDb));

  mockDb.from.mockImplementation((table: string) => {
    if (!tableCallCounts[table]) tableCallCounts[table] = 0;
    const key = `${table}:${tableCallCounts[table]}`;
    tableCallCounts[table]++;

    if (handlers[key]) return handlers[key];
    if (handlers[table]) return handlers[table];

    // default no-op
    return {
      select: jest.fn().mockReturnValue({
        is: jest.fn().mockReturnValue({
          gt: jest.fn().mockReturnValue({
            limit: jest.fn().mockReturnValue({
              single: jest.fn().mockResolvedValue({ data: null, error: undefined }),
              execute: jest.fn().mockResolvedValue({ data: [], error: undefined }),
            }),
            single: jest.fn().mockResolvedValue({ data: null, error: undefined }),
            execute: jest.fn().mockResolvedValue({ data: [], error: undefined }),
          }),
          eq: jest.fn().mockReturnValue({
            single: jest.fn().mockResolvedValue({ data: null, error: undefined }),
            execute: jest.fn().mockResolvedValue({ data: [], error: undefined }),
          }),
          execute: jest.fn().mockResolvedValue({ data: [], error: undefined }),
        }),
        eq: jest.fn().mockReturnValue({
          single: jest.fn().mockResolvedValue({ data: null, error: undefined }),
          execute: jest.fn().mockResolvedValue({ data: [], error: undefined }),
        }),
        execute: jest.fn().mockResolvedValue({ data: [], error: undefined }),
        single: jest.fn().mockResolvedValue({ data: null, error: undefined }),
      }),
      insert: jest.fn().mockReturnValue({
        select: jest.fn().mockReturnValue({
          single: jest.fn().mockResolvedValue({ data: null, error: undefined }),
        }),
        execute: jest.fn().mockResolvedValue({ data: [], error: undefined }),
      }),
      update: jest.fn().mockReturnValue({
        eq: jest.fn().mockReturnValue({
          execute: jest.fn().mockResolvedValue({ data: [], error: undefined }),
        }),
      }),
      delete: jest.fn().mockReturnValue({
        eq: jest.fn().mockReturnValue({
          execute: jest.fn().mockResolvedValue({ data: [], error: undefined }),
        }),
      }),
    };
  });
}

describe("LocalAuthProvider", () => {
  let auth: LocalAuthProvider;

  beforeEach(() => {
    jest.clearAllMocks();
    mockSign.mockResolvedValue("mock-access-token");
    auth = new LocalAuthProvider();
  });

  describe("signUp", () => {
    test("creates user with hashed password and returns tokens", async () => {
      const insertMock = jest.fn();
      const sessionInsertMock = jest.fn();

      setupDbFrom({
        "auth_users": {
          insert: insertMock.mockReturnValue({
            select: jest.fn().mockReturnValue({
              single: jest.fn().mockResolvedValue({
                data: { id: "u1", email: "test@example.com" },
                error: undefined,
              }),
            }),
          }),
        },
        "refresh_tokens": {
          insert: sessionInsertMock.mockReturnValue({
            execute: jest.fn().mockResolvedValue({ data: [], error: undefined }),
          }),
        },
      });

      const result = await auth.signUp("Test@Example.com", "password123");

      expect(result.user).toEqual({ id: "u1", email: "test@example.com" });
      expect(result.accessToken).toBe("mock-access-token");
      expect(result.refreshToken).toBeDefined();
      expect(result.error).toBeUndefined();

      // Verify email was lowercased/trimmed
      const insertArg = insertMock.mock.calls[0][0];
      expect(insertArg.email).toBe("test@example.com");

      // Verify password was hashed (not stored as plaintext)
      expect(insertArg.password_hash).toBeDefined();
      expect(insertArg.password_hash).not.toBe("password123");
      const isHashed = await bcrypt.compare("password123", insertArg.password_hash);
      expect(isHashed).toBe(true);

      // Verify session was created
      expect(sessionInsertMock).toHaveBeenCalled();
      const sessionArg = sessionInsertMock.mock.calls[0][0];
      expect(sessionArg.user_id).toBe("u1");
      expect(sessionArg.token_hash).toBeDefined();
      expect(sessionArg.expires_at).toBeDefined();
    });

    test("returns error when email is already registered", async () => {
      setupDbFrom({
        "auth_users": {
          insert: jest.fn().mockReturnValue({
            select: jest.fn().mockReturnValue({
              single: jest.fn().mockResolvedValue({
                data: null,
                error: "unique constraint violation",
              }),
            }),
          }),
        },
      });

      const result = await auth.signUp("existing@example.com", "password123");
      expect(result.error).toBe("Email already registered");
      expect(result.user).toBeUndefined();
    });
  });

  describe("signIn", () => {
    test("verifies password and returns tokens", async () => {
      const hash = await bcrypt.hash("correct-password", 4);

      setupDbFrom({
        "auth_users": {
          select: jest.fn().mockReturnValue({
            eq: jest.fn().mockReturnValue({
              single: jest.fn().mockResolvedValue({
                data: { id: "u1", email: "user@test.com", password_hash: hash },
                error: undefined,
              }),
            }),
          }),
        },
        "refresh_tokens": {
          insert: jest.fn().mockReturnValue({
            execute: jest.fn().mockResolvedValue({ data: [], error: undefined }),
          }),
        },
      });

      const result = await auth.signIn("user@test.com", "correct-password");

      expect(result.user).toEqual({ id: "u1", email: "user@test.com" });
      expect(result.accessToken).toBe("mock-access-token");
      expect(result.refreshToken).toBeDefined();
    });

    test("returns error when user not found", async () => {
      setupDbFrom({
        "auth_users": {
          select: jest.fn().mockReturnValue({
            eq: jest.fn().mockReturnValue({
              single: jest.fn().mockResolvedValue({
                data: null,
                error: "not found",
              }),
            }),
          }),
        },
      });

      const result = await auth.signIn("nobody@test.com", "wrong");
      expect(result.error).toBe("Invalid credentials");
    });

    test("returns error for wrong password", async () => {
      const hash = await bcrypt.hash("correct-password", 4);

      setupDbFrom({
        "auth_users": {
          select: jest.fn().mockReturnValue({
            eq: jest.fn().mockReturnValue({
              single: jest.fn().mockResolvedValue({
                data: { id: "u1", email: "user@test.com", password_hash: hash },
                error: undefined,
              }),
            }),
          }),
        },
      });

      const result = await auth.signIn("user@test.com", "wrong-password");
      expect(result.error).toBe("Invalid credentials");
    });
  });

  describe("getUser", () => {
    test("verifies JWT and returns user", async () => {
      mockJwtVerify.mockResolvedValue({
        payload: { sub: "u1", email: "a@b.com" },
      });

      const result = await auth.getUser("valid-jwt-token");
      expect(result.user).toEqual({ id: "u1", email: "a@b.com" });
      expect(result.error).toBeUndefined();
    });

    test("rejects invalid token", async () => {
      mockJwtVerify.mockRejectedValue(new Error("Invalid token"));

      const result = await auth.getUser("not-a-valid-jwt");
      expect(result.user).toBeNull();
      expect(result.error).toBe("Invalid or expired token");
    });

    test("rejects expired token", async () => {
      mockJwtVerify.mockRejectedValue(new Error("Token expired"));

      const result = await auth.getUser("expired-token");
      expect(result.user).toBeNull();
      expect(result.error).toBe("Invalid or expired token");
    });

    test("rejects token without sub or email", async () => {
      mockJwtVerify.mockResolvedValue({
        payload: { foo: "bar" },
      });

      const result = await auth.getUser("token-without-claims");
      expect(result.user).toBeNull();
      expect(result.error).toBe("Invalid token");
    });
  });

  describe("deleteUser", () => {
    test("calls delete on auth_users", async () => {
      const deleteMock = jest.fn();
      const eqMock = jest.fn();
      const executeMock = jest.fn().mockResolvedValue({ data: [], error: undefined });

      eqMock.mockReturnValue({ execute: executeMock });
      deleteMock.mockReturnValue({ eq: eqMock });

      setupDbFrom({
        "auth_users": {
          delete: deleteMock,
        },
      });

      const result = await auth.deleteUser("u1");

      expect(mockDb.from).toHaveBeenCalledWith("auth_users");
      expect(deleteMock).toHaveBeenCalled();
      expect(eqMock).toHaveBeenCalledWith("id", "u1");
      expect(result.error).toBeUndefined();
    });
  });

  describe("signOut", () => {
    test("blacklists valid token in Redis", async () => {
      mockJwtVerify.mockResolvedValue({
        payload: { sub: "u1", exp: Math.floor(Date.now() / 1000) + 3600 },
      });

      await auth.signOut("valid-token");

      expect(mockRedisSet).toHaveBeenCalled();
      const [key, value, mode, ttl] = mockRedisSet.mock.calls[0];
      expect(key).toMatch(/^bl:u1:/);
      expect(value).toBe("1");
      expect(mode).toBe("EX");
      expect(ttl).toBeGreaterThan(0);
    });

    test("does nothing for invalid token", async () => {
      mockJwtVerify.mockRejectedValue(new Error("Invalid token"));

      await expect(auth.signOut("invalid-token")).resolves.toBeUndefined();
      expect(mockRedisSet).not.toHaveBeenCalled();
    });

    test("handles missing Redis gracefully", async () => {
      mockJwtVerify.mockResolvedValue({
        payload: { sub: "u1", exp: Math.floor(Date.now() / 1000) + 3600 },
      });

      // Force redis to throw by temporarily replacing the mock
      const originalGetRedis = jest.fn().mockImplementation(() => ({
        set: mockRedisSet,
        get: jest.fn().mockResolvedValue(null),
      }));

      // Create a fresh module mock
      jest.resetModules();
      jest.doMock("@/lib/redis/client", () => ({
        getRedis: () => { throw new Error("Redis offline"); },
        closeRedis: jest.fn(),
      }));

      const { LocalAuthProvider: FreshAuth } = await import("@/lib/auth/local-auth");
      const freshAuth = new FreshAuth();

      await expect(freshAuth.signOut("some-token")).resolves.toBeUndefined();

      // Restore normal mock
      jest.resetModules();
    });
  });

  describe("refreshToken", () => {
    const setupRefreshDb = (overrides: Record<string, any> = {}) => {
      const defaults = {
        "refresh_tokens": {
          select: jest.fn().mockReturnValue({
            is: jest.fn().mockReturnValue({
              execute: jest.fn().mockResolvedValue({ data: [], error: undefined }),
            }),
          }),
        },
        "auth_users": {
          select: jest.fn().mockReturnValue({
            eq: jest.fn().mockReturnValue({
              single: jest.fn().mockResolvedValue({ data: null, error: undefined }),
            }),
          }),
        },
      };
      setupDbFrom({ ...defaults, ...overrides });
    };

    test("returns new tokens when refresh token is valid", async () => {
      const refreshToken = "valid-refresh-token";
      const refreshHash = await bcrypt.hash(refreshToken, 10);
      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + 15);

      const selectMock = jest.fn().mockReturnValue({
        is: jest.fn().mockReturnValue({
          gt: jest.fn().mockReturnValue({
            limit: jest.fn().mockReturnValue({
              execute: jest.fn().mockResolvedValue({
                data: [{
                  id: "rt1",
                  user_id: "u1",
                  token_hash: refreshHash,
                  expires_at: futureDate.toISOString(),
                  revoked_at: null,
                }],
                error: undefined,
              }),
            }),
          }),
        }),
      });

      const userSelectMock = jest.fn().mockReturnValue({
        eq: jest.fn().mockReturnValue({
          single: jest.fn().mockResolvedValue({
            data: { id: "u1", email: "user@test.com" },
            error: undefined,
          }),
        }),
      });

      const revokeUpdateMock = jest.fn().mockReturnValue({
        eq: jest.fn().mockReturnValue({
          execute: jest.fn().mockResolvedValue({ data: [], error: undefined }),
        }),
      });

      const insertMock = jest.fn().mockReturnValue({
        execute: jest.fn().mockResolvedValue({ data: [], error: undefined }),
      });

      setupDbFrom({
        "refresh_tokens": {
          select: selectMock,
          update: revokeUpdateMock,
          insert: insertMock,
        },
        "auth_users": {
          select: userSelectMock,
        },
      });

      const result = await auth.refreshToken(refreshToken);

      expect(result.user).toEqual({ id: "u1", email: "user@test.com" });
      expect(result.accessToken).toBe("mock-access-token");
      expect(result.refreshToken).toBeDefined();
      expect(result.error).toBeUndefined();

      // Old token revoked
      expect(revokeUpdateMock).toHaveBeenCalled();
      // New token inserted
      expect(insertMock).toHaveBeenCalled();
    });

    test("returns an error without issuing tokens when revocation fails", async () => {
      const refreshToken = "valid-refresh-token";
      const refreshHash = await bcrypt.hash(refreshToken, 10);
      const futureDate = new Date(Date.now() + 24 * 60 * 60 * 1000);
      const revokeUpdateMock = jest.fn().mockReturnValue({
        eq: jest.fn().mockReturnValue({
          execute: jest.fn().mockResolvedValue({ data: [], error: "database unavailable" }),
        }),
      });
      const insertMock = jest.fn();

      setupDbFrom({
        "refresh_tokens": {
          select: jest.fn().mockReturnValue({
            is: jest.fn().mockReturnValue({
              gt: jest.fn().mockReturnValue({
                limit: jest.fn().mockReturnValue({
                  execute: jest.fn().mockResolvedValue({
                    data: [{
                      id: "rt1",
                      user_id: "u1",
                      token_hash: refreshHash,
                      expires_at: futureDate.toISOString(),
                      revoked_at: null,
                    }],
                    error: undefined,
                  }),
                }),
              }),
            }),
          }),
          update: revokeUpdateMock,
          insert: insertMock,
        },
        "auth_users": {
          select: jest.fn().mockReturnValue({
            eq: jest.fn().mockReturnValue({
              single: jest.fn().mockResolvedValue({
                data: { id: "u1", email: "user@test.com" },
                error: undefined,
              }),
            }),
          }),
        },
      });

      const result = await auth.refreshToken(refreshToken);

      expect(result.error).toBe("Unable to refresh token");
      expect(result.accessToken).toBeUndefined();
      expect(insertMock).not.toHaveBeenCalled();
    });

    test("returns an error without issuing tokens when replacement token storage fails", async () => {
      const refreshToken = "valid-refresh-token";
      const refreshHash = await bcrypt.hash(refreshToken, 10);
      const futureDate = new Date(Date.now() + 24 * 60 * 60 * 1000);
      const insertMock = jest.fn().mockReturnValue({
        execute: jest.fn().mockResolvedValue({ data: [], error: "database unavailable" }),
      });

      setupDbFrom({
        "refresh_tokens": {
          select: jest.fn().mockReturnValue({
            is: jest.fn().mockReturnValue({
              gt: jest.fn().mockReturnValue({
                limit: jest.fn().mockReturnValue({
                  execute: jest.fn().mockResolvedValue({
                    data: [{
                      id: "rt1",
                      user_id: "u1",
                      token_hash: refreshHash,
                      expires_at: futureDate.toISOString(),
                      revoked_at: null,
                    }],
                    error: undefined,
                  }),
                }),
              }),
            }),
          }),
          update: jest.fn().mockReturnValue({
            eq: jest.fn().mockReturnValue({
              execute: jest.fn().mockResolvedValue({ data: [], error: undefined }),
            }),
          }),
          insert: insertMock,
        },
        "auth_users": {
          select: jest.fn().mockReturnValue({
            eq: jest.fn().mockReturnValue({
              single: jest.fn().mockResolvedValue({
                data: { id: "u1", email: "user@test.com" },
                error: undefined,
              }),
            }),
          }),
        },
      });

      const result = await auth.refreshToken(refreshToken);

      expect(result.error).toBe("Unable to refresh token");
      expect(result.accessToken).toBeUndefined();
      expect(insertMock).toHaveBeenCalled();
    });

    test("returns error when no matching token found", async () => {
      setupDbFrom({
        "refresh_tokens": {
          select: jest.fn().mockReturnValue({
            is: jest.fn().mockReturnValue({
              gt: jest.fn().mockReturnValue({
                limit: jest.fn().mockReturnValue({
                  execute: jest.fn().mockResolvedValue({ data: [], error: undefined }),
                }),
              }),
            }),
          }),
        },
      });

      const result = await auth.refreshToken("nonexistent-token");
      expect(result.error).toBe("Invalid refresh token");
    });

    test("skips expired tokens", async () => {
      const refreshToken = "expired-refresh-token";
      const refreshHash = await bcrypt.hash(refreshToken, 10);
      const pastDate = new Date();
      pastDate.setDate(pastDate.getDate() - 1);

      setupDbFrom({
        "refresh_tokens": {
          select: jest.fn().mockReturnValue({
            is: jest.fn().mockReturnValue({
              gt: jest.fn().mockReturnValue({
                limit: jest.fn().mockReturnValue({
                  execute: jest.fn().mockResolvedValue({
                    data: [{
                      id: "rt1",
                      user_id: "u1",
                      token_hash: refreshHash,
                      expires_at: pastDate.toISOString(),
                      revoked_at: null,
                    }],
                    error: undefined,
                  }),
                }),
              }),
            }),
          }),
        },
      });

      const result = await auth.refreshToken(refreshToken);
      expect(result.error).toBe("Invalid refresh token");
    });

    test("skips revoked tokens via SQL filter (is revoked_at null)", async () => {
      // Revoked tokens are excluded by the .is("revoked_at", null) SQL filter,
      // so the query returns no rows even if a revoked token hash matches.
      const limitMock = jest.fn().mockReturnValue({
        execute: jest.fn().mockResolvedValue({ data: [], error: undefined }),
      });
      const gtMock = jest.fn().mockReturnValue({ limit: limitMock });
      const isMock = jest.fn().mockReturnValue({ gt: gtMock });
      const selectMock = jest.fn().mockReturnValue({ is: isMock });

      setupDbFrom({
        "refresh_tokens": {
          select: selectMock,
        },
      });

      const result = await auth.refreshToken("some-token");

      // Verify the SQL filter for non-revoked tokens is applied
      expect(isMock).toHaveBeenCalledWith("revoked_at", null);
      expect(result.error).toBe("Invalid refresh token");
    });

    test("returns error for wrong password/hash", async () => {
      const refreshToken = "valid-refresh-token";
      const refreshHash = await bcrypt.hash("different-token", 10);
      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + 15);

      setupDbFrom({
        "refresh_tokens": {
          select: jest.fn().mockReturnValue({
            is: jest.fn().mockReturnValue({
              gt: jest.fn().mockReturnValue({
                limit: jest.fn().mockReturnValue({
                  execute: jest.fn().mockResolvedValue({
                    data: [{
                      id: "rt1",
                      user_id: "u1",
                      token_hash: refreshHash,
                      expires_at: futureDate.toISOString(),
                      revoked_at: null,
                    }],
                    error: undefined,
                  }),
                }),
              }),
            }),
          }),
        },
        "auth_users": {
          select: jest.fn().mockReturnValue({
            eq: jest.fn().mockReturnValue({
              single: jest.fn().mockResolvedValue({
                data: { id: "u1", email: "user@test.com" },
                error: undefined,
              }),
            }),
          }),
        },
      });

      const result = await auth.refreshToken(refreshToken);
      expect(result.error).toBe("Invalid refresh token");
    });
  });

  describe("resetPassword", () => {
    test("returns generic success for unknown email", async () => {
      setupDbFrom({
        auth_users: {
          select: jest.fn().mockReturnValue({
            eq: jest.fn().mockReturnValue({
              single: jest.fn().mockResolvedValue({ data: null, error: "not found" }),
            }),
          }),
        },
      });

      await expect(auth.resetPassword("unknown@example.com")).resolves.toEqual({});
    });

    test("stores only hashed token and sends reset email", async () => {
      const insertMock = jest.fn().mockReturnValue({
        execute: jest.fn().mockResolvedValue({ data: [], error: undefined }),
      });
      const updateMock = jest.fn().mockReturnValue({
        eq: jest.fn().mockReturnValue({
          eq: jest.fn().mockReturnValue({
            execute: jest.fn().mockResolvedValue({ data: [], error: undefined }),
          }),
        }),
      });
      const fetchMock = jest.spyOn(global, "fetch").mockResolvedValue({ ok: true, status: 200 } as Response);

      setupDbFrom({
        auth_users: {
          select: jest.fn().mockReturnValue({
            eq: jest.fn().mockReturnValue({
              single: jest.fn().mockResolvedValue({ data: { id: "u1", email: "user@example.com" }, error: undefined }),
            }),
          }),
        },
        password_reset_tokens: { update: updateMock, insert: insertMock },
        family_settings: {
          select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null }) }) }),
        },
      });
      process.env.RESEND_API_KEY = "test-key";

      await expect(auth.resetPassword(" USER@EXAMPLE.COM ")).resolves.toEqual({});

      const tokenData = insertMock.mock.calls[0][0];
      expect(tokenData.user_id).toBe("u1");
      expect(tokenData.token_hash).toMatch(/^[a-f0-9]{64}$/);
      expect(tokenData.token_hash).not.toContain("user@example.com");
      expect(fetchMock).toHaveBeenCalledWith("https://api.resend.com/emails", expect.objectContaining({
        body: expect.stringContaining("user@example.com"),
      }));

      delete process.env.RESEND_API_KEY;
      fetchMock.mockRestore();
    });
  });

  describe("resetPasswordWithToken", () => {
    test("consumes token, hashes password, and revokes sessions", async () => {
      const rawToken = "reset-token";
      const passwordUpdateMock = jest.fn().mockReturnValue({
        eq: jest.fn().mockReturnValue({ execute: jest.fn().mockResolvedValue({ error: undefined }) }),
      });
      const tokenSelectMock = jest.fn().mockReturnValue({
        eq: jest.fn().mockReturnThis(),
        gt: jest.fn().mockReturnThis(),
        single: jest.fn().mockResolvedValue({ data: { id: "prt1", user_id: "u1" }, error: undefined }),
      });
      const tokenConsumeMock = jest.fn().mockReturnValue({
        eq: jest.fn().mockReturnThis(),
        gt: jest.fn().mockReturnThis(),
        execute: jest.fn().mockResolvedValue({ count: 1, error: undefined }),
      });
      const sessionDeleteMock = jest.fn().mockReturnValue({
        eq: jest.fn().mockReturnValue({ execute: jest.fn().mockResolvedValue({ error: undefined }) }),
      });
      const revokeMock = jest.fn().mockReturnValue({
        eq: jest.fn().mockReturnValue({ execute: jest.fn().mockResolvedValue({ error: undefined }) }),
      });

      setupDbFrom({
        password_reset_tokens: { select: tokenSelectMock, update: tokenConsumeMock },
        auth_users: { update: passwordUpdateMock },
        auth_sessions: { delete: sessionDeleteMock },
        refresh_tokens: { update: revokeMock },
      });

      await expect(auth.resetPasswordWithToken(rawToken, "NewPassword1!")).resolves.toEqual({});
      const passwordHash = passwordUpdateMock.mock.calls[0][0].password_hash;
      expect(passwordHash).not.toBe("NewPassword1!");
      expect(await bcrypt.compare("NewPassword1!", passwordHash)).toBe(true);
      expect(sessionDeleteMock).toHaveBeenCalledWith();
      expect(revokeMock).toHaveBeenCalledWith({ revoked_at: expect.any(String) });
    });

    test("rejects replayed token", async () => {
      setupDbFrom({
        password_reset_tokens: {
          select: jest.fn().mockReturnValue({
            eq: jest.fn().mockReturnThis(),
            gt: jest.fn().mockReturnThis(),
            single: jest.fn().mockResolvedValue({ data: null, error: undefined }),
          }),
        },
      });

      await expect(auth.resetPasswordWithToken("used-token", "NewPassword1!")).resolves.toEqual({
        error: "Invalid or expired password reset token",
      });
    });
  });

  describe("updatePassword", () => {
    test("updates password for valid user", async () => {
      mockJwtVerify.mockResolvedValue({
        payload: { sub: "u1", email: "a@b.com" },
      });

      const updateMock = jest.fn().mockReturnValue({
        eq: jest.fn().mockReturnValue({
          execute: jest.fn().mockResolvedValue({ data: [], error: undefined }),
        }),
      });

      // Need auth_users table available for updatePassword
      mockDb.from.mockImplementation((table: string) => {
        if (table === "auth_users") {
          return { update: updateMock };
        }
        // For getUser called by updatePassword - it doesn't need DB (uses JWT)
        return {
          select: jest.fn().mockReturnValue({
            eq: jest.fn().mockReturnValue({
              single: jest.fn().mockResolvedValue({ data: null, error: undefined }),
            }),
          }),
        };
      });

      const result = await auth.updatePassword("valid-jwt", "newpassword");

      expect(result.error).toBeUndefined();
      expect(updateMock).toHaveBeenCalled();
    });

    test("returns error for invalid token", async () => {
      mockJwtVerify.mockRejectedValue(new Error("Invalid"));

      const result = await auth.updatePassword("invalid-jwt", "newpassword");
      expect(result.error).toBe("Invalid or expired token");
    });
  });

  describe("getClientIp / getUserAgent", () => {
    test("getClientIp reads from env vars", () => {
      process.env["X-Forwarded-For"] = "  1.2.3.4, 5.6.7.8 ";
      process.env["X-Real-IP"] = "9.10.11.12";

      // Access private method via prototype
      const ip = (auth as any).getClientIp();
      expect(ip).toBe("1.2.3.4");

      delete process.env["X-Forwarded-For"];
      delete process.env["X-Real-IP"];
    });

    test("getClientIp falls back to X-Real-IP", () => {
      process.env["X-Real-IP"] = "9.10.11.12";
      const ip = (auth as any).getClientIp();
      expect(ip).toBe("9.10.11.12");
      delete process.env["X-Real-IP"];
    });

    test("getClientIp returns unknown if no env", () => {
      const ip = (auth as any).getClientIp();
      expect(ip).toBe("unknown");
    });

    test("getUserAgent reads from env", () => {
      process.env["User-Agent"] = "Mozilla/5.0 Test";
      const ua = (auth as any).getUserAgent();
      expect(ua).toBe("Mozilla/5.0 Test");
      delete process.env["User-Agent"];
    });

    test("getUserAgent returns unknown if no env", () => {
      const ua = (auth as any).getUserAgent();
      expect(ua).toBe("unknown");
    });
  });
});
