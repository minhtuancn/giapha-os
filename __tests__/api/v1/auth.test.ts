/**
 * Tests for Auth API endpoints
 * Phase 2C - JWT API Migration
 *
 * Endpoints tested:
 * - POST /api/v1/auth/register (create new user)
 * - POST /api/v1/auth/login (authenticate user)
 * - POST /api/v1/auth/logout (revoke token)
 * - POST /api/v1/auth/refresh (renew access token)
 */

import { makeRequest, makeMockDb } from '../../utils';

jest.mock('@/lib/auth', () => ({
  getAuth: jest.fn(),
}));
jest.mock('@/lib/auth/local-auth', () => ({
  generateAccessToken: jest.fn().mockResolvedValue('access-123'),
}));
jest.mock('@/lib/db', () => ({
  getDb: jest.fn(),
}));
jest.mock('@/utils/api/cors', () => ({
  getCorsHeaders: jest.fn(() => ({})),
}));

import { getAuth } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { POST as LOGIN } from '@/app/api/v1/auth/login/route';
import { POST as REGISTER } from '@/app/api/v1/auth/register/route';
import { POST as LOGOUT } from '@/app/api/v1/auth/logout/route';
import { POST as REFRESH } from '@/app/api/v1/auth/refresh/route';

const mockGetAuth = getAuth as jest.MockedFunction<typeof getAuth>;
const mockGetDb = getDb as jest.MockedFunction<typeof getDb>;

describe("Auth API Endpoints", () => {
  let mockDb: ReturnType<typeof makeMockDb>;

  beforeEach(() => {
    jest.clearAllMocks();
    mockDb = makeMockDb();
    mockGetDb.mockReturnValue(mockDb as any);
  });

  describe("POST /api/v1/auth/register", () => {
    it("should return 400 when email is missing", async () => {
      const req = makeRequest('POST', 'http://localhost:3000/api/v1/auth/register', {
        password: 'password123',
      });
      const response = await REGISTER(req as any);
      const json = await response.json();

      expect(response.status).toBe(400);
      expect(json.code).toBe('VALIDATION_ERROR');
    });

    it("should return 400 when password is too short", async () => {
      const req = makeRequest('POST', 'http://localhost:3000/api/v1/auth/register', {
        email: 'test@example.com',
        password: '123',
      });
      const response = await REGISTER(req as any);
      const json = await response.json();

      expect(response.status).toBe(400);
    });

    it("should return 201 for first user as super admin", async () => {
      mockGetAuth.mockReturnValue({
        signUp: jest.fn().mockResolvedValue({
          user: { id: 'user-admin' },
          accessToken: 'token-admin',
          refreshToken: 'refresh-admin',
          error: undefined,
        }),
      } as any);

      // first user check: count = 0
      mockDb._chain.execute.mockResolvedValueOnce({ count: 0, data: [], error: undefined });
      // upsert: success
      mockDb._chain.execute.mockResolvedValueOnce({ data: [], error: undefined });

      const req = makeRequest('POST', 'http://localhost:3000/api/v1/auth/register', {
        email: 'admin@example.com',
        password: 'password123',
      });
      const response = await REGISTER(req as any);
      const json = await response.json();

      if (response.status !== 201) {
        console.error('Unexpected register response:', json);
      }

      expect(response.status).toBe(201);
      expect(json.user_role).toBe('super_admin');
      expect(json.message).toContain('Admin');
    });

    it("should return 201 for subsequent user as member (pending)", async () => {
      mockGetAuth.mockReturnValue({
        signUp: jest.fn().mockResolvedValue({
          user: { id: 'user-member' },
          error: undefined,
        }),
      } as any);

      // first user check: count = 1
      mockDb._chain.execute.mockResolvedValueOnce({ count: 1, data: [], error: undefined });
      // upsert: success
      mockDb._chain.execute.mockResolvedValueOnce({ data: [], error: undefined });

      const req = makeRequest('POST', 'http://localhost:3000/api/v1/auth/register', {
        email: 'member@example.com',
        password: 'password123',
      });
      const response = await REGISTER(req as any);
      const json = await response.json();

      expect(response.status).toBe(201);
      expect(json.account_status).toBe('pending');
      expect(json.message).toContain('approval');
    });
  });

  describe("POST /api/v1/auth/login", () => {
    it("should return 401 when credentials are invalid", async () => {
      mockGetAuth.mockReturnValue({
        signIn: jest.fn().mockResolvedValue({ user: null, error: 'Invalid' }),
      } as any);

      // rate limit check pass (count 0)
      mockDb._chain.execute.mockResolvedValue({ count: 0, data: [], error: undefined });

      const req = makeRequest('POST', 'http://localhost:3000/api/v1/auth/login', {
        email: 'test@example.com',
        password: 'wrongpassword',
      });
      const response = await LOGIN(req as any);
      const json = await response.json();

      expect(response.status).toBe(401);
      expect(json.code).toBe('AUTH_FAILED');
    });

    it("should return 200 with tokens on success", async () => {
      mockGetAuth.mockReturnValue({
        signIn: jest.fn().mockResolvedValue({
          user: { id: 'user-1' },
          accessToken: 'access-123',
          refreshToken: 'refresh-123',
          error: undefined,
        }),
      } as any);

      // rate limit check (count 0)
      mockDb._chain.execute.mockResolvedValueOnce({ count: 0, data: [], error: undefined });
      // log attempt
      mockDb._chain.execute.mockResolvedValueOnce({ data: [], error: undefined });
      // profile fetch
      mockDb._chain.single.mockResolvedValue({
        data: { id: 'user-1', role: 'admin', is_active: true, account_status: 'active' },
        error: undefined,
      });
      // refresh token store
      mockDb._chain.execute.mockResolvedValueOnce({ data: [], error: undefined });

      const req = makeRequest('POST', 'http://localhost:3000/api/v1/auth/login', {
        email: 'test@example.com',
        password: 'password123',
      });
      const response = await LOGIN(req as any);
      const json = await response.json();

      expect(response.status).toBe(200);
      expect(json.access_token).toBe('access-123');
      expect(json.user_role).toBe('admin');
    });

    it("should return 429 when rate limited", async () => {
      // rate limit check (count 30)
      mockDb._chain.execute.mockResolvedValue({ count: 30, data: [], error: undefined });

      const req = makeRequest('POST', 'http://localhost:3000/api/v1/auth/login', {
        email: 'test@example.com',
        password: 'password123',
      });
      const response = await LOGIN(req as any);
      const json = await response.json();

      expect(response.status).toBe(429);
      expect(json.code).toBe('RATE_LIMITED');
    });
  });

  describe("POST /api/v1/auth/logout", () => {
    it("should return 200 even if token missing", async () => {
      const req = makeRequest('POST', 'http://localhost:3000/api/v1/auth/logout', {});
      const response = await LOGOUT(req as any);
      const json = await response.json();

      expect(response.status).toBe(200);
    });

    it("should return 200 and revoke token if refresh_token provided", async () => {
      mockDb._chain.execute.mockResolvedValue({ data: [], error: undefined });

      const req = makeRequest('POST', 'http://localhost:3000/api/v1/auth/logout', {
        refresh_token: 'token-to-delete',
      });
      const response = await LOGOUT(req as any);

      expect(response.status).toBe(200);
    });

    it("revokes a matching refresh token without a valid access token", async () => {
      const bcrypt = await import("bcryptjs");
      const refreshToken = "refresh-token-to-revoke";
      const tokenHash = await bcrypt.default.hash(refreshToken, 4);
      const auth = { signOut: jest.fn(), getUser: jest.fn() };
      mockGetAuth.mockReturnValue(auth as any);
      (mockDb._chain as any).is = jest.fn().mockReturnValue(mockDb._chain);
      mockDb._chain.execute
        .mockResolvedValueOnce({
          data: [{ id: "token-1", token_hash: tokenHash }],
          error: undefined,
        })
        .mockResolvedValueOnce({ data: [], error: undefined });

      const req = makeRequest(
        "POST",
        "http://localhost:3000/api/v1/auth/logout",
        { refresh_token: refreshToken },
        { authorization: "Bearer expired-access-token" }
      );
      const response = await LOGOUT(req as any);

      expect(response.status).toBe(200);
      expect(auth.getUser).not.toHaveBeenCalled();
      expect(mockDb._chain.update).toHaveBeenCalledWith(
        expect.objectContaining({ revoked_at: expect.any(String) })
      );
      expect(mockDb._chain.eq).toHaveBeenCalledWith("id", "token-1");
    });
  });

  describe("POST /api/v1/auth/refresh", () => {
    it("should return 400 when refresh_token missing", async () => {
      const req = makeRequest('POST', 'http://localhost:3000/api/v1/auth/refresh', {});
      const response = await REFRESH(req as any);
      const json = await response.json();

      expect(response.status).toBe(400);
    });

    it("should return 200 with new tokens on success", async () => {
      mockGetAuth.mockReturnValue({
        refreshToken: jest.fn().mockResolvedValue({
          accessToken: 'new-access',
          refreshToken: 'new-refresh',
          error: undefined,
        }),
      } as any);

      const req = makeRequest('POST', 'http://localhost:3000/api/v1/auth/refresh', {
        refresh_token: 'valid-refresh',
      });
      const response = await REFRESH(req as any);
      const json = await response.json();

      expect(response.status).toBe(200);
      expect(json.access_token).toBe('new-access');
    });
  });
});
