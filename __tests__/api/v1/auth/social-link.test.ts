import { makeRequest, makeMockDb } from '../../../utils';

jest.mock('@/utils/api/auth', () => ({
  verifyAuth: jest.fn(),
}));
jest.mock('@/lib/auth/social', () => ({
  getSocialConfig: jest.fn(),
}));
jest.mock('@/lib/db', () => ({
  getDb: jest.fn(),
}));
jest.mock('@/utils/api/cors', () => ({
  getCorsHeaders: jest.fn(() => ({})),
}));

import { verifyAuth } from '@/utils/api/auth';
import { getSocialConfig } from '@/lib/auth/social';
import { getDb } from '@/lib/db';
import { GET as LIST_LINKED } from '@/app/api/v1/auth/social/link/route';
import { POST as INITIATE_LINK, DELETE as UNLINK } from '@/app/api/v1/auth/social/link/[provider]/route';
import { GET as CALLBACK } from '@/app/api/v1/auth/social/link/[provider]/callback/route';

const mockVerifyAuth = verifyAuth as jest.MockedFunction<typeof verifyAuth>;
const mockGetSocialConfig = getSocialConfig as jest.MockedFunction<typeof getSocialConfig>;
const mockGetDb = getDb as jest.MockedFunction<typeof getDb>;

describe("Social Link API Routes", () => {
  let mockDb: ReturnType<typeof makeMockDb>;

  beforeEach(() => {
    jest.clearAllMocks();
    mockDb = makeMockDb();
    mockGetDb.mockReturnValue(mockDb as any);
  });

  describe("GET /api/v1/auth/social/link", () => {
    it("returns 401 when unauthorized", async () => {
      mockVerifyAuth.mockResolvedValueOnce({ valid: false });
      const req = makeRequest("GET", "http://localhost:3000/api/v1/auth/social/link");
      const res = await LIST_LINKED(req as any);
      expect(res.status).toBe(401);
    });

    it("returns linked accounts list on success", async () => {
      mockVerifyAuth.mockResolvedValueOnce({ valid: true, userId: "user-123" });
      const mockAccounts = [
        { provider: "google", email: "test@gmail.com", avatar_url: "http://avatar.com", created_at: "2026-07-29T00:00:00Z" }
      ];
      mockDb._chain.execute.mockResolvedValueOnce({ data: mockAccounts, error: undefined });

      const req = makeRequest("GET", "http://localhost:3000/api/v1/auth/social/link");
      const res = await LIST_LINKED(req as any);
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json.linked).toEqual(mockAccounts);
      expect(mockDb.from).toHaveBeenCalledWith("accounts");
    });
  });

  describe("POST /api/v1/auth/social/link/[provider]", () => {
    it("returns 401 when unauthorized", async () => {
      mockVerifyAuth.mockResolvedValueOnce({ valid: false });
      const req = makeRequest("POST", "http://localhost:3000/api/v1/auth/social/link/google");
      const res = await INITIATE_LINK(req as any, { params: Promise.resolve({ provider: "google" }) });
      expect(res.status).toBe(401);
    });

    it("returns 400 when provider is not configured/enabled", async () => {
      mockVerifyAuth.mockResolvedValueOnce({ valid: true, userId: "user-123" });
      mockGetSocialConfig.mockResolvedValueOnce(undefined);

      const req = makeRequest("POST", "http://localhost:3000/api/v1/auth/social/link/google");
      const res = await INITIATE_LINK(req as any, { params: Promise.resolve({ provider: "google" }) });
      expect(res.status).toBe(400);
    });

    it("redirects to oauth provider with state cookies set", async () => {
      mockVerifyAuth.mockResolvedValueOnce({ valid: true, userId: "user-123" });
      const mockConfig = {
        id: "google" as const,
        name: "Google",
        enabled: true,
        clientId: "client-id",
        clientSecret: "client-secret",
        authorizationUrl: "https://google.com/auth",
        tokenUrl: "https://google.com/token",
        userInfoUrl: "https://google.com/userinfo",
        scopes: ["openid", "email"],
        callbackUrl: "/api/v1/auth/social/link/google/callback"
      };
      mockGetSocialConfig.mockResolvedValueOnce(mockConfig);

      const req = makeRequest("POST", "http://localhost:3000/api/v1/auth/social/link/google");
      const res = await INITIATE_LINK(req as any, { params: Promise.resolve({ provider: "google" }) });

      expect(res.status).toBe(307);
      const redirectUrl = res.headers.get("location");
      expect(redirectUrl).toContain("https://google.com/auth");
      expect(redirectUrl).toContain("client_id=client-id");
      expect(redirectUrl).toContain("state=");
      expect(redirectUrl).toContain("redirect_uri=http%3A%2F%2Flocalhost%3A3000%2Fapi%2Fv1%2Fauth%2Fsocial%2Flink%2Fgoogle%2Fcallback");
    });
  });

  describe("DELETE /api/v1/auth/social/link/[provider]", () => {
    it("returns 401 when unauthorized", async () => {
      mockVerifyAuth.mockResolvedValueOnce({ valid: false });
      const req = makeRequest("DELETE", "http://localhost:3000/api/v1/auth/social/link/google");
      const res = await UNLINK(req as any, { params: Promise.resolve({ provider: "google" }) });
      expect(res.status).toBe(401);
    });

    it("prevents unlinking if it is the only login method and no password is set", async () => {
      mockVerifyAuth.mockResolvedValueOnce({ valid: true, userId: "user-123" });
      
      // accounts count = 1
      mockDb._chain.execute.mockResolvedValueOnce({ data: [{ id: "acc-1" }], error: undefined });
      // authUser password_hash = null
      mockDb._chain.execute.mockResolvedValueOnce({ data: { password_hash: null }, error: undefined });

      const req = makeRequest("DELETE", "http://localhost:3000/api/v1/auth/social/link/google");
      const res = await UNLINK(req as any, { params: Promise.resolve({ provider: "google" }) });
      
      expect(res.status).toBe(400);
      const json = await res.json();
      expect(json.error).toContain("Cannot remove last login method");
    });

    it("successfully deletes the link if user has other options", async () => {
      mockVerifyAuth.mockResolvedValueOnce({ valid: true, userId: "user-123" });
      
      // accounts count = 2
      mockDb._chain.execute.mockResolvedValueOnce({ data: [{ id: "acc-1" }, { id: "acc-2" }], error: undefined });
      // authUser password_hash = null
      mockDb._chain.execute.mockResolvedValueOnce({ data: { password_hash: null }, error: undefined });
      // delete execution
      mockDb._chain.execute.mockResolvedValueOnce({ data: [], error: undefined });

      const req = makeRequest("DELETE", "http://localhost:3000/api/v1/auth/social/link/google");
      const res = await UNLINK(req as any, { params: Promise.resolve({ provider: "google" }) });
      
      expect(res.status).toBe(200);
      expect(mockDb.from).toHaveBeenLastCalledWith("accounts");
    });
  });

  describe("GET /api/v1/auth/social/link/[provider]/callback", () => {
    it("redirects with error if CSRF state or user ID is invalid/missing", async () => {
      const req = makeRequest("GET", "http://localhost:3000/api/v1/auth/social/link/google/callback?state=wrong&code=123");
      req.cookies = {
        get: jest.fn().mockImplementation((name) => {
          if (name === "social_link_state") return { value: "correct-state" };
          if (name === "social_link_user_id") return { value: "user-123" };
          return null;
        })
      };

      const res = await CALLBACK(req as any, { params: Promise.resolve({ provider: "google" }) });
      expect(res.status).toBe(307);
      expect(res.headers.get("location")).toContain("error=invalid_state");
    });

    it("successfully links the social account on valid callback", async () => {
      const req = makeRequest("GET", "http://localhost:3000/api/v1/auth/social/link/google/callback?state=correct-state&code=oauthcode");
      req.cookies = {
        get: jest.fn().mockImplementation((name) => {
          if (name === "social_link_state") return { value: "correct-state" };
          if (name === "social_link_user_id") return { value: "user-123" };
          return null;
        })
      };

      const mockConfig = {
        id: "google" as const,
        name: "Google",
        enabled: true,
        clientId: "client-id",
        clientSecret: "client-secret",
        authorizationUrl: "https://google.com/auth",
        tokenUrl: "https://google.com/token",
        userInfoUrl: "https://google.com/userinfo",
        scopes: ["openid", "email"],
        callbackUrl: "/api/v1/auth/social/link/google/callback"
      };
      mockGetSocialConfig.mockResolvedValueOnce(mockConfig);

      // Mock fetch calls for code exchange and user info
      const mockFetch = jest.fn()
        .mockResolvedValueOnce({
          json: async () => ({ access_token: "access-token-123" })
        })
        .mockResolvedValueOnce({
          json: async () => ({ sub: "google-id-999", email: "new@gmail.com", picture: "http://photo" })
        });
      global.fetch = mockFetch as any;

      // Mock DB: existing link query (returns null)
      mockDb._chain.execute.mockResolvedValueOnce({ data: null, error: undefined });
      // upsert query
      mockDb._chain.execute.mockResolvedValueOnce({ data: [], error: undefined });

      const res = await CALLBACK(req as any, { params: Promise.resolve({ provider: "google" }) });

      expect(res.status).toBe(307);
      expect(res.headers.get("location")).toContain("success=linked");
      expect(mockDb.from).toHaveBeenLastCalledWith("accounts");
    });
  });
});
