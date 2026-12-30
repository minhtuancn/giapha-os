/** Identity must come from the signed token, never from headers a client can send. */
const mockJwtVerify = jest.fn();
const mockRedisGet = jest.fn();
let requestHeaders: Record<string, string> = {};
let requestCookies: Record<string, string> = {};

jest.mock("jose", () => ({ jwtVerify: mockJwtVerify }));
jest.mock("@/lib/redis/client", () => ({ getRedis: () => ({ mget: mockRedisGet }) }));
jest.mock("@/lib/db", () => ({ getDb: jest.fn() }));
jest.mock("react", () => ({ ...jest.requireActual("react"), cache: <T,>(fn: T) => fn }));
jest.mock("next/headers", () => ({
  headers: async () => ({ get: (name: string) => requestHeaders[name] ?? null }),
  cookies: async () => ({
    get: (name: string) => (requestCookies[name] ? { value: requestCookies[name] } : undefined),
  }),
}));

import { getUser } from "@/utils/auth/queries";

const claims = { sub: "u1", email: "a@example.com", role: "member", is_active: true, account_status: "active" };

describe("getUser", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    requestHeaders = {};
    requestCookies = {};
    mockRedisGet.mockResolvedValue([null, null]);
    mockJwtVerify.mockResolvedValue({ payload: claims });
  });

  it("ignores x-user-* headers sent without a token", async () => {
    requestHeaders = { "x-user-id": "victim", "x-user-email": "v@example.com", "x-user-role": "admin" };
    await expect(getUser()).resolves.toBeNull();
  });

  it("keeps the token's identity when x-user-* headers claim another", async () => {
    requestHeaders = { "x-user-id": "victim" };
    requestCookies = { access_token: "token" };
    await expect(getUser()).resolves.toEqual({ id: "u1", email: "a@example.com" });
  });

  it.each([{ is_active: false }, { account_status: "pending" }, { account_status: "blocked" }])(
    "rejects a disabled account %j",
    async (claim) => {
      requestCookies = { access_token: "token" };
      mockJwtVerify.mockResolvedValue({ payload: { ...claims, ...claim } });
      await expect(getUser()).resolves.toBeNull();
    },
  );

  it("rejects a token revoked on logout", async () => {
    requestCookies = { access_token: "token" };
    mockRedisGet.mockResolvedValue(["1", null]);
    await expect(getUser()).resolves.toBeNull();
  });
});
