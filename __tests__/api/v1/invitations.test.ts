/**
 * Tests for Invitations API endpoints
 *
 * Endpoints tested:
 * - GET /api/v1/invitations (list — admin only)
 */

import { makeRequest, makeMockDb } from '../../utils';

jest.mock('@/utils/api/auth', () => ({ verifyAuth: jest.fn() }));
jest.mock('@/lib/db', () => ({ getDb: jest.fn() }));
jest.mock('@/utils/api/cors', () => ({ getCorsHeaders: jest.fn(() => ({})) }));

import { verifyAuth } from '@/utils/api/auth';
import { getDb } from '@/lib/db';
import { GET } from '@/app/api/v1/invitations/route';

const mockVerifyAuth = verifyAuth as jest.MockedFunction<typeof verifyAuth>;
const mockGetDb = getDb as jest.MockedFunction<typeof getDb>;

describe("Invitations API Endpoints", () => {
  let mockDb: ReturnType<typeof makeMockDb>;

  beforeEach(() => {
    jest.clearAllMocks();
    mockDb = makeMockDb();
    mockGetDb.mockReturnValue(mockDb as any);
  });

  describe("GET /api/v1/invitations", () => {
    it("should return 403 for non-admin", async () => {
      mockVerifyAuth.mockResolvedValue({ valid: true, userId: 'u1', userRole: 'editor' });
      const req = makeRequest('GET', 'http://localhost:3000/api/v1/invitations');
      const res = await GET(req as any);
      expect(res.status).toBe(403);
    });

    it("should return 200 with invitations for admin", async () => {
      mockVerifyAuth.mockResolvedValue({ valid: true, userId: 'u1', userRole: 'admin' });
      mockDb._chain.execute.mockResolvedValue({
        data: [{ id: 'inv-1', email: 'test@example.com', status: 'pending' }],
        error: undefined,
      });

      const req = makeRequest('GET', 'http://localhost:3000/api/v1/invitations');
      const res = await GET(req as any);
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json.invitations).toHaveLength(1);
    });

    it("should return 500 on DB error", async () => {
      mockVerifyAuth.mockResolvedValue({ valid: true, userId: 'u1', userRole: 'admin' });
      mockDb._chain.execute.mockResolvedValue({ data: [], error: 'DB down' });

      const req = makeRequest('GET', 'http://localhost:3000/api/v1/invitations');
      const res = await GET(req as any);
      expect(res.status).toBe(500);
    });
  });
});
