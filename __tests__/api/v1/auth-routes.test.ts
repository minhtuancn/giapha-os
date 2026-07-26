/**
 * Tests for new Auth API endpoints
 * v2.4.0 — /api/v1/auth/me, /forgot-password, /reset-password
 */

import { makeRequest, makeMockDb } from '../../utils';

jest.mock('@/utils/api/auth', () => ({
  verifyAuth: jest.fn(),
}));
jest.mock('@/lib/auth', () => ({
  getAuth: jest.fn(),
}));
jest.mock('@/lib/db', () => ({
  getDb: jest.fn(),
}));
jest.mock('@/utils/api/cors', () => ({
  getCorsHeaders: jest.fn(() => ({})),
}));

import { verifyAuth } from '@/utils/api/auth';
import { getAuth } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { GET as GET_ME } from '@/app/api/v1/auth/me/route';
import { POST as POST_FORGOT } from '@/app/api/v1/auth/forgot-password/route';
import { POST as POST_RESET } from '@/app/api/v1/auth/reset-password/route';

const mockVerifyAuth = verifyAuth as jest.MockedFunction<typeof verifyAuth>;
const mockGetAuth = getAuth as jest.MockedFunction<typeof getAuth>;
const mockGetDb = getDb as jest.MockedFunction<typeof getDb>;

describe('Auth Routes (new)', () => {
  let mockDb: ReturnType<typeof makeMockDb>;

  beforeEach(() => {
    jest.clearAllMocks();
    mockDb = makeMockDb();
    mockGetDb.mockReturnValue(mockDb as any);
  });

  describe('GET /api/v1/auth/me', () => {
    it('returns 401 when not authenticated', async () => {
      mockVerifyAuth.mockResolvedValue({ valid: false, error: 'No token', userId: undefined, userRole: undefined, familyId: undefined });
      const req = makeRequest('GET', 'http://localhost:3000/api/v1/auth/me');
      const res = await GET_ME(req as any);
      expect(res.status).toBe(401);
      const json = await res.json();
      expect(json.code).toBe('UNAUTHORIZED');
    });

    it('returns 404 when profile not found', async () => {
      mockVerifyAuth.mockResolvedValue({ valid: true, userId: 'u1', userRole: 'member', familyId: 'f1' });
      mockDb._chain.single.mockResolvedValue({ data: null, error: { message: 'not found' } });
      const req = makeRequest('GET', 'http://localhost:3000/api/v1/auth/me');
      const res = await GET_ME(req as any);
      expect(res.status).toBe(404);
    });

    it('returns user profile with family memberships', async () => {
      mockVerifyAuth.mockResolvedValue({ valid: true, userId: 'u1', userRole: 'member', familyId: 'f1' });
      mockDb._chain.single.mockResolvedValue({
        data: {
          id: 'u1', email: 'test@example.com', full_name: 'Test User',
          role: 'member', is_active: true, account_status: 'active',
          avatar_url: null, phone: null, created_at: '2024-01-01', updated_at: '2024-01-01',
        },
        error: undefined,
      });
      // Family memberships query
      mockDb._chain.execute.mockResolvedValue({
        data: [{ family_id: 'f1', role: 'member', joined_at: '2024-01-01' }],
        error: undefined,
      });
      const req = makeRequest('GET', 'http://localhost:3000/api/v1/auth/me');
      const res = await GET_ME(req as any);
      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.user.id).toBe('u1');
      expect(json.user.email).toBe('test@example.com');
      expect(json.families).toHaveLength(1);
    });
  });

  describe('POST /api/v1/auth/forgot-password', () => {
    it('returns 400 when email is invalid', async () => {
      const req = makeRequest('POST', 'http://localhost:3000/api/v1/auth/forgot-password', { email: 'not-an-email' });
      const res = await POST_FORGOT(req as any);
      expect(res.status).toBe(400);
      const json = await res.json();
      expect(json.code).toBe('INVALID_EMAIL');
    });

    it('returns 400 when JSON is invalid', async () => {
      const req = {
        method: 'POST',
        url: 'http://localhost:3000/api/v1/auth/forgot-password',
        headers: new Map(),
        json: async () => { throw new Error('invalid json'); },
        nextUrl: new URL('http://localhost:3000/api/v1/auth/forgot-password'),
      } as any;
      const res = await POST_FORGOT(req);
      expect(res.status).toBe(400);
      const json = await res.json();
      expect(json.code).toBe('INVALID_JSON');
    });

    it('always returns success to prevent user enumeration', async () => {
      const mockAuth = { resetPassword: jest.fn().mockResolvedValue({}) };
      mockGetAuth.mockReturnValue(mockAuth as any);
      const req = makeRequest('POST', 'http://localhost:3000/api/v1/auth/forgot-password', { email: 'nonexistent@example.com' });
      const res = await POST_FORGOT(req as any);
      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.message).toContain('password reset');
    });

    it('returns success even on error to prevent info leakage', async () => {
      const mockAuth = { resetPassword: jest.fn().mockRejectedValue(new Error('DB error')) };
      mockGetAuth.mockReturnValue(mockAuth as any);
      const req = makeRequest('POST', 'http://localhost:3000/api/v1/auth/forgot-password', { email: 'test@example.com' });
      const res = await POST_FORGOT(req as any);
      expect(res.status).toBe(200);
    });
  });

  describe('POST /api/v1/auth/reset-password', () => {
    it('returns 401 when not authenticated', async () => {
      mockVerifyAuth.mockResolvedValue({ valid: false, error: 'No token', userId: undefined, userRole: undefined, familyId: undefined });
      const req = makeRequest('POST', 'http://localhost:3000/api/v1/auth/reset-password', {
        current_password: 'old12345',
        new_password: 'new12345',
      });
      const res = await POST_RESET(req as any);
      expect(res.status).toBe(401);
    });

    it('returns 400 when new password is too short', async () => {
      mockVerifyAuth.mockResolvedValue({ valid: true, userId: 'u1', userRole: 'member', familyId: 'f1' });
      const req = makeRequest('POST', 'http://localhost:3000/api/v1/auth/reset-password', {
        new_password: 'short',
      });
      const res = await POST_RESET(req as any);
      expect(res.status).toBe(400);
      const json = await res.json();
      expect(json.code).toBe('INVALID_PASSWORD');
    });

    it('returns 400 when new_password is missing', async () => {
      mockVerifyAuth.mockResolvedValue({ valid: true, userId: 'u1', userRole: 'member', familyId: 'f1' });
      const req = makeRequest('POST', 'http://localhost:3000/api/v1/auth/reset-password', {});
      const res = await POST_RESET(req as any);
      expect(res.status).toBe(400);
    });
  });
});
