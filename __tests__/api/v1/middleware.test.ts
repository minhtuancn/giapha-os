/**
 * Tests for JWT Route Middleware
 * Phase 3 - Route Guards & RBAC
 *
 * Tests:
 * - JWT token validation
 * - Token expiration checking
 * - Role-based access control (admin, editor, member)
 * - Route protection and redirects
 */

import { makeRequest, makeMockDb } from '../../utils';

jest.mock('@/lib/auth', () => ({
  getAuth: jest.fn(),
}));
jest.mock('@/lib/db', () => ({
  getDb: jest.fn(),
}));

import { verifyAuth } from '@/utils/api/auth';
import { getAuth } from '@/lib/auth';
import { getDb } from '@/lib/db';

const mockGetAuth = getAuth as jest.MockedFunction<typeof getAuth>;
const mockGetDb = getDb as jest.MockedFunction<typeof getDb>;

describe("JWT Route Middleware", () => {
  let mockDb: ReturnType<typeof makeMockDb>;

  beforeEach(() => {
    jest.clearAllMocks();
    mockDb = makeMockDb();
    mockGetDb.mockReturnValue(mockDb as any);
  });

  describe("Token Validation", () => {
    it("should return valid:false when Authorization header is missing", async () => {
      const req = makeRequest('GET', 'http://localhost:3000/api/test', undefined, {});
      (req.headers as Map<string, string>).delete('authorization');

      const result = await verifyAuth(req);

      expect(result.valid).toBe(false);
      expect(result.error).toContain('Authorization');
    });

    it("should return valid:false when token is empty", async () => {
      const req = makeRequest('GET', 'http://localhost:3000/api/test', undefined, { 'Authorization': 'Bearer ' });
      mockGetAuth.mockReturnValue({
        getUser: jest.fn().mockResolvedValue({ user: null, error: 'Empty token' }),
      } as any);

      const result = await verifyAuth(req);

      expect(result.valid).toBe(false);
      expect(result.error).toMatch(/empty|invalid/i);
    });

    it("should return valid:false when auth.getUser fails", async () => {
      mockGetAuth.mockReturnValue({
        getUser: jest.fn().mockResolvedValue({ user: null, error: 'Invalid token' }),
      } as any);

      const result = await verifyAuth(makeRequest('GET', 'http://localhost:3000/api/test'));

      expect(result.valid).toBe(false);
      expect(result.error).toMatch(/invalid|expired/i);
    });

    it("should return valid:false when profile not found", async () => {
      mockGetAuth.mockReturnValue({
        getUser: jest.fn().mockResolvedValue({ user: { id: 'user-1', email: 'a@b.com' }, error: undefined }),
      } as any);
      mockDb._chain.single.mockResolvedValue({ data: null, error: undefined });

      const result = await verifyAuth(makeRequest('GET', 'http://localhost:3000/api/test'));

      expect(result.valid).toBe(false);
      expect(result.error).toMatch(/not found|active/i);
    });

    it("should return valid:false when account_status is not active", async () => {
      mockGetAuth.mockReturnValue({
        getUser: jest.fn().mockResolvedValue({ user: { id: 'user-1', email: 'a@b.com' }, error: undefined }),
      } as any);
      mockDb._chain.single.mockResolvedValue({
        data: { id: 'user-1', role: 'member', account_status: 'suspended' },
        error: undefined,
      });

      const result = await verifyAuth(makeRequest('GET', 'http://localhost:3000/api/test'));

      expect(result.valid).toBe(false);
      expect(result.error).toMatch(/not found|active/i);
    });

    it("should return valid:true with userId and userRole when all checks pass", async () => {
      mockGetAuth.mockReturnValue({
        getUser: jest.fn().mockResolvedValue({ user: { id: 'user-1', email: 'a@b.com' }, error: undefined }),
      } as any);
      mockDb._chain.single.mockResolvedValue({
        data: { id: 'user-1', role: 'admin', account_status: 'active' },
        error: undefined,
      });

      const result = await verifyAuth(makeRequest('GET', 'http://localhost:3000/api/test'));

      expect(result.valid).toBe(true);
      expect(result.userId).toBe('user-1');
      expect(result.userRole).toBe('admin');
    });

    it("resolves the canonical family role and context from family_members", async () => {
      mockGetAuth.mockReturnValue({
        getUser: jest.fn().mockResolvedValue({ user: { id: 'user-1', email: 'a@b.com' }, error: undefined }),
      } as any);
      mockDb._chain.single.mockResolvedValueOnce({ data: { role: 'member', account_status: 'active' }, error: undefined });
      mockDb._chain.execute.mockResolvedValueOnce({ data: [{ family_id: 'family-1', role: 'editor' }], error: undefined });

      const result = await verifyAuth(makeRequest('GET', 'http://localhost:3000/api/test'));

      expect(mockDb.from).toHaveBeenNthCalledWith(1, 'profiles');
      expect(mockDb._chain.select).toHaveBeenNthCalledWith(1, 'role, account_status, is_active');
      expect(mockDb.from).toHaveBeenNthCalledWith(2, 'family_members');
      expect(mockDb._chain.select).toHaveBeenNthCalledWith(2, 'family_id, role');
      expect(mockDb._chain.execute).toHaveBeenCalledTimes(1);
      expect(result).toMatchObject({ valid: true, familyId: 'family-1', userRole: 'editor' });
    });

    it("uses the requested canonical membership when a user belongs to multiple families", async () => {
      mockGetAuth.mockReturnValue({
        getUser: jest.fn().mockResolvedValue({ user: { id: 'user-1', email: 'a@b.com' }, error: undefined }),
      } as any);
      mockDb._chain.single.mockResolvedValueOnce({ data: { role: 'member', account_status: 'active' }, error: undefined });
      mockDb._chain.execute.mockResolvedValueOnce({
        data: [
          { family_id: 'family-1', role: 'editor' },
          { family_id: 'family-2', role: 'admin' },
        ],
        error: undefined,
      });

      const result = await verifyAuth(makeRequest('GET', 'http://localhost:3000/api/test', undefined, { 'x-family-id': 'family-2' }));

      expect(result).toMatchObject({ valid: true, familyId: 'family-2', userRole: 'admin' });
    });

    it("keeps a valid account familyless when it has no canonical membership", async () => {
      mockGetAuth.mockReturnValue({
        getUser: jest.fn().mockResolvedValue({ user: { id: 'user-1', email: 'a@b.com' }, error: undefined }),
      } as any);
      mockDb._chain.single.mockResolvedValueOnce({ data: { role: 'admin', account_status: 'active' }, error: undefined });
      mockDb._chain.execute.mockResolvedValueOnce({ data: [], error: undefined });

      const result = await verifyAuth(makeRequest('GET', 'http://localhost:3000/api/test'));

      expect(result).toMatchObject({ valid: true, userRole: 'admin' });
      expect(result.familyId).toBeUndefined();
    });
  });

  describe("Role from profile", () => {
    it("should use the role field from profile (not user_role)", async () => {
      mockGetAuth.mockReturnValue({
        getUser: jest.fn().mockResolvedValue({ user: { id: 'u-1', email: 'a@b.com' }, error: undefined }),
      } as any);
      mockDb._chain.single.mockResolvedValue({
        data: { role: 'editor', account_status: 'active' },
        error: undefined,
      });

      const result = await verifyAuth(makeRequest('GET', 'http://localhost:3000/api/test'));

      expect(result.userRole).toBe('editor');
    });

    it("should default to 'member' when profile.role is undefined", async () => {
      mockGetAuth.mockReturnValue({
        getUser: jest.fn().mockResolvedValue({ user: { id: 'u-1', email: 'a@b.com' }, error: undefined }),
      } as any);
      mockDb._chain.single.mockResolvedValue({
        data: { account_status: 'active' },
        error: undefined,
      });

      const result = await verifyAuth(makeRequest('GET', 'http://localhost:3000/api/test'));

      expect(result.userRole).toBe('member');
    });
  });
});
