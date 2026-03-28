/* eslint-disable @typescript-eslint/no-explicit-any */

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
};

jest.mock("@/lib/db", () => ({
  getDb: () => mockDb,
}));

import { LocalAuthProvider } from "@/lib/auth/local-auth";
import bcrypt from "bcryptjs";

function setupDbFrom(handlers: Record<string, any>) {
  const tableCallCounts: Record<string, number> = {};

  mockDb.from.mockImplementation((table: string) => {
    if (!tableCallCounts[table]) tableCallCounts[table] = 0;
    const key = `${table}:${tableCallCounts[table]}`;
    tableCallCounts[table]++;

    if (handlers[key]) return handlers[key];
    if (handlers[table]) return handlers[table];

    // default no-op
    return {
      select: jest.fn().mockReturnValue({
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
        "auth_sessions": {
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
      expect(sessionArg.refresh_token_hash).toBeDefined();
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
        "auth_sessions": {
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
});
