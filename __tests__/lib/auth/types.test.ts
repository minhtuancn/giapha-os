import type { AuthProvider, AuthUser, AuthResult } from "@/lib/auth/types";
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
  const originalEnv = process.env.AUTH_PROVIDER;

  afterEach(() => {
    resetAuth();
    if (originalEnv === undefined) {
      delete process.env.AUTH_PROVIDER;
    } else {
      process.env.AUTH_PROVIDER = originalEnv;
    }
  });

  test("returns SupabaseAuthProvider by default", () => {
    delete process.env.AUTH_PROVIDER;
    const auth = getAuth();
    expect(auth.constructor.name).toBe("SupabaseAuthProvider");
  });

  test("throws for unknown AUTH_PROVIDER", () => {
    process.env.AUTH_PROVIDER = "unknown";
    expect(() => getAuth()).toThrow("Unknown AUTH_PROVIDER: unknown");
  });
});
