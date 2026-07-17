/**
 * Tests for Events API endpoints
 *
 * Endpoints tested:
 * - GET /api/v1/events (list custom_events)
 */

import { makeRequest, makeMockDb } from '../../utils';

jest.mock('@/utils/api/auth', () => ({ verifyAuth: jest.fn() }));
jest.mock('@/lib/db', () => ({ getDb: jest.fn() }));
jest.mock('@/utils/api/cors', () => ({ getCorsHeaders: jest.fn(() => ({})) }));

import { verifyAuth } from '@/utils/api/auth';
import { getDb } from '@/lib/db';
import { GET } from '@/app/api/v1/events/route';

const mockVerifyAuth = verifyAuth as jest.MockedFunction<typeof verifyAuth>;
const mockGetDb = getDb as jest.MockedFunction<typeof getDb>;

describe("Events API Endpoints", () => {
  let mockDb: ReturnType<typeof makeMockDb>;

  beforeEach(() => {
    jest.clearAllMocks();
    mockDb = makeMockDb();
    mockGetDb.mockReturnValue(mockDb as any);
  });

  describe("GET /api/v1/events", () => {
    it("should return 401 when not authenticated", async () => {
      mockVerifyAuth.mockResolvedValue({ valid: false, error: 'Unauthorized' });
      const req = makeRequest('GET', 'http://localhost:3000/api/v1/events');
      const res = await GET(req as any);
      expect(res.status).toBe(401);
    });

    it("should return 200 with events list", async () => {
      mockVerifyAuth.mockResolvedValue({ valid: true, userId: 'u1', userRole: 'admin' });
      mockDb._chain.execute.mockResolvedValue({
        data: [{ id: '1', title: 'Giỗ Tổ', event_date: '2026-03-15' }],
        error: undefined,
      });

      const req = makeRequest('GET', 'http://localhost:3000/api/v1/events');
      const res = await GET(req as any);
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json.events).toHaveLength(1);
      expect(json.events[0].title).toBe('Giỗ Tổ');
    });

    it("should return 500 on DB error", async () => {
      mockVerifyAuth.mockResolvedValue({ valid: true, userId: 'u1', userRole: 'editor' });
      mockDb._chain.execute.mockResolvedValue({ data: [], error: 'DB down' });

      const req = makeRequest('GET', 'http://localhost:3000/api/v1/events');
      const res = await GET(req as any);
      expect(res.status).toBe(500);
    });
  });
});
