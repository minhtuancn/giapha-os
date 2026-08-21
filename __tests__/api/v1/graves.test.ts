/**
 * Tests for Graves API endpoints
 *
 * Endpoints tested:
 * - GET /api/v1/graves (list)
 */

import { makeRequest, makeMockDb } from '../../utils';

jest.mock('@/utils/api/auth', () => ({ verifyAuth: jest.fn() }));
jest.mock('@/lib/db', () => ({ getDb: jest.fn() }));
jest.mock('@/utils/api/cors', () => ({ getCorsHeaders: jest.fn(() => ({})) }));

import { verifyAuth } from '@/utils/api/auth';
import { getDb } from '@/lib/db';
import { GET } from '@/app/api/v1/graves/route';

const mockVerifyAuth = verifyAuth as jest.MockedFunction<typeof verifyAuth>;
const mockGetDb = getDb as jest.MockedFunction<typeof getDb>;

describe("Graves API Endpoints", () => {
  let mockDb: ReturnType<typeof makeMockDb>;

  beforeEach(() => {
    jest.clearAllMocks();
    mockDb = makeMockDb();
    mockGetDb.mockReturnValue(mockDb as any);
  });

  describe("GET /api/v1/graves", () => {
    it("should return 401 when not authenticated", async () => {
      mockVerifyAuth.mockResolvedValue({ valid: false, error: 'Unauthorized' });
      const req = makeRequest('GET', 'http://localhost:3000/api/v1/graves');
      const res = await GET(req as any);
      expect(res.status).toBe(401);
    });

    it("should return 200 with graves list", async () => {
      mockVerifyAuth.mockResolvedValue({ valid: true, userId: 'u1', userRole: 'editor', familyId: 'family-1', familyIds: ['family-1'] });

      // First execute() call: grave_records query
      // Second execute() call: persons join query (same mock chain, second call)
      mockDb._chain.execute
        .mockResolvedValueOnce({
          data: [{ id: 'g1', person_name: 'Nguyen Van A', cemetery: 'Nghĩa trang Đồng Nai', person_id: 'p1' }],
          error: undefined,
        })
        .mockResolvedValueOnce({
          data: [{ id: 'p1', full_name: 'Nguyen Van A', is_deceased: false, death_year: null }],
          error: undefined,
        });

      const req = makeRequest('GET', 'http://localhost:3000/api/v1/graves');
      const res = await GET(req as any);
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json.graves).toHaveLength(1);
    });

    it("should return 500 on DB error", async () => {
      mockVerifyAuth.mockResolvedValue({ valid: true, userId: 'u1', userRole: 'editor', familyId: 'family-1', familyIds: ['family-1'] });
      mockDb._chain.execute.mockResolvedValue({ data: [], error: 'DB down' });

      const req = makeRequest('GET', 'http://localhost:3000/api/v1/graves');
      const res = await GET(req as any);
      expect(res.status).toBe(500);
    });
  });
});
