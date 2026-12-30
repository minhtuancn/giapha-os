/**
 * Tests for root proxy.ts (Next.js request interception)
 * Phase 2C - A6: Test Coverage
 *
 * Tests:
 * - roleRedirect logic (admin/editor route guards)
 * - verifyLocalToken (valid/invalid/blacklisted)
 * - proxy function (public/api routes, auth flow, inactive accounts)
 */

import { NextRequest, NextResponse } from "next/server";

// Mock jose for token verification
const mockJwtVerify = jest.fn();

jest.mock("jose", () => ({
  jwtVerify: (...args: any[]) => mockJwtVerify(...args),
}));

// Mock db for profile lookups
const mockDbFrom = jest.fn();

jest.mock("@/lib/db", () => ({
  getDb: () => ({ from: mockDbFrom }),
}));

// Mock Redis for blacklist checks
const mockRedisGet = jest.fn().mockResolvedValue([null, null]);

jest.mock("@/lib/redis/client", () => ({
  getRedis: () => ({ mget: mockRedisGet }),
  closeRedis: jest.fn(),
}));

import { proxy, roleRedirect, verifyLocalToken } from "@/proxy";
import type { UserRole } from "@/types";

function makeRequest(
  pathname: string,
  token?: string,
): NextRequest {
  const headers = new Headers();
  if (token) headers.set("authorization", `Bearer ${token}`);
  const url = new URL(`http://localhost:3000${pathname}`);
  return new NextRequest(url, { headers });
}

function makeRequestWithCookie(pathname: string, cookieValue: string): NextRequest {
  const headers = new Headers();
  const url = new URL(`http://localhost:3000${pathname}`);
  const req = new NextRequest(url, { headers });
  // Simulate cookie
  Object.defineProperty(req, "cookies", {
    value: { get: (name: string) => (name === "access_token" ? { value: cookieValue } : undefined) },
    configurable: true,
  });
  return req;
}

describe("proxy.ts", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockJwtVerify.mockReset();
    mockRedisGet.mockResolvedValue([null, null]);
  });

  describe("roleRedirect", () => {
    test("redirects non-admin from admin route", () => {
      const result = roleRedirect("/dashboard/users", "member", "http://localhost:3000");
      expect(result).not.toBeNull();
      expect(result!.status).toBe(307);
    });

    test("allows admin to admin route", () => {
      const result = roleRedirect("/dashboard/users", "admin", "http://localhost:3000");
      expect(result).toBeNull();
    });

    test("leaves family-role checks to the page, since the token only has the platform role", () => {
      const result = roleRedirect("/dashboard/settings", "member", "http://localhost:3000");
      expect(result).toBeNull();
    });

    test("only a super admin reaches /admin", () => {
      expect(roleRedirect("/admin/users", "admin", "http://localhost:3000")).not.toBeNull();
      expect(roleRedirect("/admin/users", "super_admin", "http://localhost:3000")).toBeNull();
    });

    test("allows editor to editor route", () => {
      const result = roleRedirect("/dashboard/settings", "editor", "http://localhost:3000");
      expect(result).toBeNull();
    });

    test("allows member to non-restricted dashboard route", () => {
      const result = roleRedirect("/dashboard/tree", "member", "http://localhost:3000");
      expect(result).toBeNull();
    });
  });

  describe("verifyLocalToken", () => {
    test("returns user for valid token", async () => {
      mockJwtVerify.mockResolvedValue({
        payload: { sub: "u1", email: "a@b.com" },
      });

      const user = await verifyLocalToken("valid-token");
      expect(user).toEqual({ id: "u1", email: "a@b.com" });
    });

    test("returns null for token without sub/email", async () => {
      mockJwtVerify.mockResolvedValue({
        payload: { foo: "bar" },
      });

      const user = await verifyLocalToken("weird-token");
      expect(user).toBeNull();
    });

    test("returns null for invalid token", async () => {
      mockJwtVerify.mockRejectedValue(new Error("Invalid"));

      const user = await verifyLocalToken("invalid-token");
      expect(user).toBeNull();
    });

    test("returns null for blacklisted token", async () => {
      mockJwtVerify.mockResolvedValue({
        payload: { sub: "u1", email: "a@b.com" },
      });
      mockRedisGet.mockResolvedValue(["1", null]);

      const user = await verifyLocalToken("blacklisted-token");
      expect(user).toBeNull();
      expect(mockRedisGet).toHaveBeenCalledWith(expect.stringMatching(/^bl:u1:/), "bl:before:u1");
    });

    test("returns null for a token from before the password was changed", async () => {
      mockRedisGet.mockResolvedValue([null, "2000000"]); // milliseconds
      mockJwtVerify.mockResolvedValue({ payload: { sub: "u1", email: "a@b.com", iat: 1999 } });
      expect(await verifyLocalToken("old-token")).toBeNull();
      mockJwtVerify.mockResolvedValue({ payload: { sub: "u1", email: "a@b.com", iat: 2000, at: 2_000_001 } });
      expect(await verifyLocalToken("new-token")).toEqual({ id: "u1", email: "a@b.com" });
    });

    test("returns user when Redis is unavailable", async () => {
      mockJwtVerify.mockResolvedValue({
        payload: { sub: "u1", email: "a@b.com" },
      });
      mockRedisGet.mockRejectedValue(new Error("Redis offline"));

      const user = await verifyLocalToken("valid-token");
      expect(user).toEqual({ id: "u1", email: "a@b.com" });
    });
  });

  describe("proxy", () => {
    test("allows public routes", async () => {
      const req = makeRequest("/login");
      const res = await proxy(req);
      expect(res.status).toBe(200);
    });

    test("allows memorial public route", async () => {
      const req = makeRequest("/memorial/abc");
      const res = await proxy(req);
      expect(res.status).toBe(200);
    });

    test("allows API routes without token", async () => {
      const req = makeRequest("/api/v1/persons");
      const res = await proxy(req);
      expect(res.status).toBe(200);
    });

    test("allows static assets", async () => {
      const req = makeRequest("/logo.png");
      const res = await proxy(req);
      expect(res.status).toBe(200);
    });

    test("redirects to login when no token", async () => {
      const req = makeRequest("/dashboard");
      const res = await proxy(req);
      expect(res.status).toBe(307);
      expect(res.headers.get("location")).toContain("/login");
    });

    test("redirects to login when token invalid", async () => {
      mockJwtVerify.mockRejectedValue(new Error("Invalid"));
      const req = makeRequest("/dashboard", "invalid-token");
      const res = await proxy(req);
      expect(res.status).toBe(307);
      expect(res.headers.get("location")).toContain("/login");
    });

    test("redirects to login when account inactive", async () => {
      mockJwtVerify.mockResolvedValue({
        payload: { sub: "u1", email: "a@b.com", is_active: false },
      });
      mockDbFrom.mockReturnValue({
        select: jest.fn().mockReturnValue({
          eq: jest.fn().mockReturnValue({
            single: jest.fn().mockResolvedValue({
              data: { role: "member", is_active: false, account_status: "active" },
              error: undefined,
            }),
          }),
        }),
      });

      const req = makeRequest("/dashboard", "valid-token");
      const res = await proxy(req);
      expect(res.status).toBe(307);
      expect(res.headers.get("location")).toContain("/login");
    });

    test("redirects to login when account suspended", async () => {
      mockJwtVerify.mockResolvedValue({
        payload: { sub: "u1", email: "a@b.com", account_status: "suspended" },
      });
      mockDbFrom.mockReturnValue({
        select: jest.fn().mockReturnValue({
          eq: jest.fn().mockReturnValue({
            single: jest.fn().mockResolvedValue({
              data: { role: "member", is_active: true, account_status: "suspended" },
              error: undefined,
            }),
          }),
        }),
      });

      const req = makeRequest("/dashboard", "valid-token");
      const res = await proxy(req);
      expect(res.status).toBe(307);
      expect(res.headers.get("location")).toContain("/login");
    });

    test("redirects non-admin from admin route", async () => {
      mockJwtVerify.mockResolvedValue({
        payload: { sub: "u1", email: "a@b.com" },
      });
      mockDbFrom.mockReturnValue({
        select: jest.fn().mockReturnValue({
          eq: jest.fn().mockReturnValue({
            single: jest.fn().mockResolvedValue({
              data: { role: "member", is_active: true, account_status: "active" },
              error: undefined,
            }),
          }),
        }),
      });

      const req = makeRequest("/dashboard/users", "valid-token");
      const res = await proxy(req);
      expect(res.status).toBe(307);
      expect(res.headers.get("location")).toContain("/dashboard");
    });

    test("allows valid member to dashboard with headers set", async () => {
      mockJwtVerify.mockResolvedValue({
        payload: { sub: "u1", email: "a@b.com" },
      });
      mockDbFrom.mockReturnValue({
        select: jest.fn().mockReturnValue({
          eq: jest.fn().mockReturnValue({
            single: jest.fn().mockResolvedValue({
              data: { role: "member", is_active: true, account_status: "active" },
              error: undefined,
            }),
          }),
        }),
      });

      const req = makeRequest("/dashboard", "valid-token");
      const res = await proxy(req);
      expect(res.status).toBe(200);
    });

    test("supports cookie-based auth", async () => {
      mockJwtVerify.mockResolvedValue({
        payload: { sub: "u1", email: "a@b.com" },
      });
      mockDbFrom.mockReturnValue({
        select: jest.fn().mockReturnValue({
          eq: jest.fn().mockReturnValue({
            single: jest.fn().mockResolvedValue({
              data: { role: "member", is_active: true, account_status: "active" },
              error: undefined,
            }),
          }),
        }),
      });

      const req = makeRequestWithCookie("/dashboard", "valid-token");
      const res = await proxy(req);
      expect(res.status).toBe(200);
    });

    test("defaults role to member when profile missing", async () => {
      mockJwtVerify.mockResolvedValue({
        payload: { sub: "u1", email: "a@b.com" },
      });
      mockDbFrom.mockReturnValue({
        select: jest.fn().mockReturnValue({
          eq: jest.fn().mockReturnValue({
            single: jest.fn().mockResolvedValue({ data: null, error: undefined }),
          }),
        }),
      });

      // member role default → /dashboard/tree should pass
      const req = makeRequest("/dashboard/tree", "valid-token");
      const res = await proxy(req);
      expect(res.status).toBe(200);
    });
  });
});
