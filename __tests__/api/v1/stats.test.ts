/**
 * Tests for Stats API endpoints
 *
 * Endpoints tested:
 * - GET /api/v1/stats (aggregated statistics)
 */

import { makeRequest, makeMockDb } from '../../utils';

jest.mock('@/utils/api/auth', () => ({ verifyAuth: jest.fn() }));
jest.mock('@/utils/validateApiKey', () => ({ validateApiKey: jest.fn() }));
jest.mock('@/lib/db', () => ({ getDb: jest.fn() }));
jest.mock('@/utils/api/cors', () => ({ getCorsHeaders: jest.fn(() => ({})) }));

import { verifyAuth } from '@/utils/api/auth';
import { validateApiKey } from '@/utils/validateApiKey';
import { getDb } from '@/lib/db';
import { GET } from '@/app/api/v1/stats/route';

const mockVerifyAuth = verifyAuth as jest.MockedFunction<typeof verifyAuth>;
const mockValidateApiKey = validateApiKey as jest.MockedFunction<typeof validateApiKey>;
const mockGetDb = getDb as jest.MockedFunction<typeof getDb>;

describe("Stats API Endpoints", () => {
  let mockDb: ReturnType<typeof makeMockDb>;

  beforeEach(() => {
    jest.clearAllMocks();
    mockDb = makeMockDb();
    mockGetDb.mockReturnValue(mockDb as any);
    mockValidateApiKey.mockResolvedValue({ valid: false, error: 'No API key' });
  });

  describe("GET /api/v1/stats", () => {
    it("should return 401 when not authenticated (no JWT, no API key)", async () => {
      mockVerifyAuth.mockResolvedValue({ valid: false, error: 'Unauthorized' });
      mockValidateApiKey.mockResolvedValue({ valid: false, error: 'No API key' });

      const req = makeRequest('GET', 'http://localhost:3000/api/v1/stats');
      const res = await GET(req as any);
      expect(res.status).toBe(401);
    });

    it("should return 200 with aggregated stats", async () => {
      mockVerifyAuth.mockResolvedValue({ valid: true, userId: 'u1', userRole: 'admin', familyId: 'family-1', familyIds: ['family-1'] });
      mockDb._chain.execute.mockResolvedValue({
        data: [
          { id: '1', gender: 'male', generation: 1, is_deceased: false },
          { id: '2', gender: 'female', generation: 1, is_deceased: true },
          { id: '3', gender: 'male', generation: 2, is_deceased: false },
        ],
        error: undefined,
      });

      const req = makeRequest('GET', 'http://localhost:3000/api/v1/stats');
      const res = await GET(req as any);
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json.total).toBe(3);
      expect(json.by_gender).toEqual({ male: 2, female: 1 });
      expect(json.by_generation).toEqual({ '1': 2, '2': 1 });
      expect(json.alive).toBe(2);
      expect(json.deceased).toBe(1);
    });

    it("should return 500 on DB error", async () => {
      mockVerifyAuth.mockResolvedValue({ valid: true, userId: 'u1', userRole: 'admin', familyId: 'family-1', familyIds: ['family-1'] });
      mockDb._chain.execute.mockResolvedValue({ data: [], error: 'DB down' });

      const req = makeRequest('GET', 'http://localhost:3000/api/v1/stats');
      const res = await GET(req as any);
      expect(res.status).toBe(500);
    });
  });
});
