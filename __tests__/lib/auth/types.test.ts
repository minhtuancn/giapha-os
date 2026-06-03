jest.mock("jose", () => ({
  SignJWT: jest.fn().mockImplementation(() => ({
    setProtectedHeader: jest.fn().mockReturnThis(),
    setIssuedAt: jest.fn().mockReturnThis(),
    setExpirationTime: jest.fn().mockReturnThis(),
    sign: jest.fn().mockResolvedValue("mock-token"),
  })),
  jwtVerify: jest.fn(),
}));

jest.mock("@/lib/db", () => ({
  getDb: jest.fn(),
}));

import type { AuthResult } from "@/lib/auth/types";
import { getAuth, resetAuth } from "@/lib/auth";

describe("AuthProvider types", () => {
  test("AuthResult has optional user, tokens, and error", () => {
    const success: AuthResult = {
      user: { id: "1", email: "a@b.com" },
      accessToken: "jwt",
      refreshToken: "rt",
    };
    expect(success.user?.id).toBe("1");
    expect(success.error).toBeUndefined();

    const fail: AuthResult = { error: "Invalid password" };
    expect(fail.user).toBeUndefined();
  });
});

describe("getAuth factory", () => {
  afterEach(() => {
    resetAuth();
  });

  test("returns LocalAuthProvider", () => {
    const auth = getAuth();
    expect(auth.constructor.name).toBe("LocalAuthProvider");
  });

  test("getAuth is idempotent (returns same instance)", () => {
    const a = getAuth();
    const b = getAuth();
    expect(a).toBe(b);
  });

  test("resetAuth clears cached instance", () => {
    const a = getAuth();
    resetAuth();
    const b = getAuth();
    expect(a).not.toBe(b);
  });
});
