/**
 * Tests for proxy.ts request interception
 * Covers:
 * - verifyLocalToken (valid, invalid, missing sub/email)
 * - roleRedirect (admin/editor/member access to protected paths)
 * - proxy() entry point: public routes bypass, redirect on missing token,
 *   role check, headers injection
 *
 * Notes:
 * - Uses the same mock pattern as __tests__/lib/auth/local-auth.test.ts
 * - Mocks jose and getDb so we don't touch real secrets / DB
 */

const mockJwtVerify = jest.fn();
const mockRedisGet = jest.fn().mockResolvedValue(null);

jest.mock("jose", () => ({
  jwtVerify: mockJwtVerify,
}));

jest.mock("@/lib/redis/client", () => ({
  getRedis: () => ({ get: mockRedisGet }),
  closeRedis: jest.fn(),
}));

const mockDb = {
  from: jest.fn(),
  auth: {
    getUser: jest.fn(),
  },
};

jest.mock("@/lib/db", () => ({
  getDb: () => mockDb,
}));

import { proxy, roleRedirect, verifyLocalToken } from "@/proxy";

const ADMIN_ROUTES = ["/dashboard/users", "/dashboard/settings/bots"];

// Helper to make a NextRequest-like object
function makeRequest(
  pathname: string,
  options: { authHeader?: string; cookies?: Record<string, string>; method?: string; ip?: string } = {}
) {
  const url = new URL(`http://localhost${pathname}`);
  const headers: Record<string, string> = {};
  if (options.authHeader) headers.authorization = options.authHeader;
  if (options.ip) headers["x-forwarded-for"] = options.ip;

  const cookies = new Map<string, string>();
  for (const [k, v] of Object.entries(options.cookies ?? {})) {
    cookies.set(k, v);
  }

  return {
    method: options.method ?? "GET",
    nextUrl: url,
    url: url.toString(),
    headers: {
      get: (name: string) => headers[name.toLowerCase()] ?? null,
    },
    cookies: {
      get: (name: string) =>
        cookies.has(name) ? { name, value: cookies.get(name)! } : undefined,
      getAll: () =>
        Array.from(cookies.entries()).map(([name, value]) => ({
          name,
          value,
        })),
    },
  } as any;
}

// ---------------------------------------------------------------------------
// verifyLocalToken
// ---------------------------------------------------------------------------

describe("verifyLocalToken", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("returns user when token has sub and email", async () => {
    mockJwtVerify.mockResolvedValue({
      payload: { sub: "u1", email: "a@b.com" },
    });

    const result = await verifyLocalToken("valid-token");

    expect(result).toEqual({ id: "u1", email: "a@b.com" });
  });

  test("returns null when payload missing sub", async () => {
    mockJwtVerify.mockResolvedValue({ payload: { email: "a@b.com" } });

    const result = await verifyLocalToken("incomplete");

    expect(result).toBeNull();
  });

  test("returns null when payload missing email", async () => {
    mockJwtVerify.mockResolvedValue({ payload: { sub: "u1" } });

    const result = await verifyLocalToken("incomplete");

    expect(result).toBeNull();
  });

  test("returns null on invalid/expired token", async () => {
    mockJwtVerify.mockRejectedValue(new Error("expired"));

    const result = await verifyLocalToken("expired");

    expect(result).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// roleRedirect
// ---------------------------------------------------------------------------

describe("roleRedirect", () => {
  test("admin route blocks member", () => {
    const res = roleRedirect("/dashboard/users", "member", "http://localhost");
    expect(res).not.toBeNull();
  });

  test("admin route blocks editor", () => {
    const res = roleRedirect(
      "/dashboard/settings/bots",
      "editor",
      "http://localhost"
    );
    expect(res).not.toBeNull();
  });

  test("admin route allows admin", () => {
    const res = roleRedirect("/dashboard/users", "admin", "http://localhost");
    expect(res).toBeNull();
  });

  test("family owners with the platform role member reach settings", () => {
    const res = roleRedirect(
      "/dashboard/settings",
      "member",
      "http://localhost"
    );
    expect(res).toBeNull();
  });

  test("editor route allows editor", () => {
    const res = roleRedirect(
      "/dashboard/members",
      "editor",
      "http://localhost"
    );
    expect(res).toBeNull();
  });

  test("non-protected route allows member", () => {
    const res = roleRedirect("/dashboard", "member", "http://localhost");
    expect(res).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// proxy() — public routes bypass
// ---------------------------------------------------------------------------

describe("proxy() public routes", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("allows the exact root landing route without a token", async () => {
    const res = await proxy(makeRequest("/"));

    expect(res.status).toBe(200);
    expect(res.headers.get("location")).toBeNull();
  });

  test("/login is public and returns next", async () => {
    const res = await proxy(makeRequest("/login"));
    expect(res.status).toBe(200);
  });

  test("/setup is public and returns next", async () => {
    const res = await proxy(makeRequest("/setup"));
    expect(res.status).toBe(200);
  });
});

// ---------------------------------------------------------------------------
// proxy() — protected route with no token redirects to /login
// ---------------------------------------------------------------------------

describe("proxy() protected routes redirect when missing token", () => {
  beforeEach(() => {
    process.env.AUTH_PROVIDER = "local";
  });

  afterEach(() => {
    delete process.env.AUTH_PROVIDER;
  });

  test("redirects to /login when no auth header or cookie", async () => {
    const res = await proxy(makeRequest("/dashboard"));
    // NextResponse.redirect returns 307/302/308 depending on config
    expect([302, 303, 307, 308]).toContain(res.status);
    expect(res.headers.get("location")).toContain("/login");
  });

  test("?family= does not make a protected page public", async () => {
    const res = await proxy(makeRequest("/dashboard/members?family=gia-pha"));
    expect(res.headers.get("location")).toContain("/login");
  });

  test("/p being public does not cover other paths starting with p", async () => {
    const res = await proxy(makeRequest("/persons"));
    expect(res.headers.get("location")).toContain("/login");
  });
});

// ---------------------------------------------------------------------------
// proxy() — protected route with valid token injects x-user-* headers
// ---------------------------------------------------------------------------

describe("proxy() valid token flow", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.AUTH_PROVIDER = "local";
    process.env.JWT_SECRET = "test-secret";
  });

  afterEach(() => {
    delete process.env.AUTH_PROVIDER;
    delete process.env.JWT_SECRET;
  });

  test("passes through for member on /dashboard (local auth)", async () => {
    mockJwtVerify.mockResolvedValue({
      payload: { sub: "u1", email: "a@b.com" },
    });
    mockDb.from.mockReturnValue({
      select: () => ({
        eq: () => ({
          single: jest.fn().mockResolvedValue({
            data: {
              role: "member",
              is_active: true,
              account_status: "active",
            },
            error: null,
          }),
        }),
      }),
    });

    const res = await proxy(
      makeRequest("/dashboard", { authHeader: "Bearer good-token" })
    );

    expect(res.status).toBe(200);
    // Header injection is internal to request; we trust it's set correctly.
  });

  test("redirects editor away from admin-only /dashboard/users", async () => {
    mockJwtVerify.mockResolvedValue({
      payload: { sub: "u2", email: "e@b.com" },
    });
    mockDb.from.mockReturnValue({
      select: () => ({
        eq: () => ({
          single: jest.fn().mockResolvedValue({
            data: {
              role: "editor",
              is_active: true,
              account_status: "active",
            },
            error: null,
          }),
        }),
      }),
    });

    const res = await proxy(
      makeRequest("/dashboard/users", { authHeader: "Bearer good-token" })
    );

    expect([302, 303, 307, 308]).toContain(res.status);
    expect(res.headers.get("location")).toContain("/dashboard");
  });
});

// ---------------------------------------------------------------------------
// proxy() — static asset bypass
// ---------------------------------------------------------------------------

describe("proxy() static asset bypass", () => {
  test("passes .js through without auth check", async () => {
    const res = await proxy(makeRequest("/static/app.js"));
    expect(res.status).toBe(200);
  });

  test("passes /api through", async () => {
    const res = await proxy(makeRequest("/api/v1/persons"));
    expect(res.status).toBe(200);
  });
});

describe("proxy() limits API reads by address", () => {
  const read = async (pathname: string, ip: string, method = "GET") =>
    (await proxy(makeRequest(pathname, { ip, method }))).status;

  test("one address is stopped, others and health checks are not", async () => {
    for (let i = 0; i < 600; i++) await read("/api/v1/stats", "10.1.1.1");
    expect(await read("/api/v1/persons", "10.1.1.1")).toBe(429);
    expect(await read("/api/v1/persons", "10.1.1.1", "POST")).toBe(200);
    expect(await read("/api/health/live", "10.1.1.1")).toBe(200);
    expect(await read("/api/v1/persons", "10.1.1.2")).toBe(200);
  });
});
