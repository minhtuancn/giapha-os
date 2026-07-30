/**
 * Tests for Branches API endpoints
 *
 * Endpoints tested:
 * - GET /api/v1/branches (list)
 * - POST /api/v1/branches (create)
 * - PATCH /api/v1/branches/[id] (update)
 * - DELETE /api/v1/branches/[id] (delete, admin only)
 */

import { makeRequest, makeMockDb } from '../../utils';

jest.mock('@/utils/api/auth', () => ({ verifyAuth: jest.fn() }));
jest.mock('@/lib/db', () => ({ getDb: jest.fn() }));
jest.mock('@/utils/api/cors', () => ({ getCorsHeaders: jest.fn(() => ({})) }));

import { verifyAuth } from '@/utils/api/auth';
import { getDb } from '@/lib/db';
import { GET, POST } from '@/app/api/v1/branches/route';
import { PATCH, DELETE } from '@/app/api/v1/branches/[id]/route';

const mockVerifyAuth = verifyAuth as jest.MockedFunction<typeof verifyAuth>;
const mockGetDb = getDb as jest.MockedFunction<typeof getDb>;

describe("Branches API Endpoints", () => {
  let mockDb: ReturnType<typeof makeMockDb>;

  beforeEach(() => {
    jest.clearAllMocks();
    mockDb = makeMockDb();
    mockGetDb.mockReturnValue(mockDb as any);
  });

  describe("GET /api/v1/branches", () => {
    it("should return 401 when not authenticated", async () => {
      mockVerifyAuth.mockResolvedValue({ valid: false, error: 'Unauthorized' });
      const req = makeRequest('GET', 'http://localhost:3000/api/v1/branches');
      const res = await GET(req as any);
      expect(res.status).toBe(401);
    });

    it("should return 200 with branches list", async () => {
      mockVerifyAuth.mockResolvedValue({ valid: true, userId: 'u1', userRole: 'member' });
      mockDb._chain.execute.mockResolvedValue({
        data: [{ id: 'b1', name: 'Chi phả Nguyễn', display_order: 1 }],
        error: undefined,
      });

      const req = makeRequest('GET', 'http://localhost:3000/api/v1/branches');
      const res = await GET(req as any);
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json.branches).toHaveLength(1);
    });

    it("should return 500 on DB error", async () => {
      mockVerifyAuth.mockResolvedValue({ valid: true, userId: 'u1', userRole: 'member' });
      mockDb._chain.execute.mockResolvedValue({ data: [], error: 'DB down' });

      const req = makeRequest('GET', 'http://localhost:3000/api/v1/branches');
      const res = await GET(req as any);
      expect(res.status).toBe(500);
    });
  });

  describe("POST /api/v1/branches", () => {
    it("should return 401 when not authenticated", async () => {
      mockVerifyAuth.mockResolvedValue({ valid: false, error: 'Unauthorized' });
      const req = makeRequest('POST', 'http://localhost:3000/api/v1/branches', {});
      const res = await POST(req as any);
      expect(res.status).toBe(401);
    });

    it("should return 403 for member role", async () => {
      mockVerifyAuth.mockResolvedValue({ valid: true, userId: 'u1', userRole: 'member' });
      const req = makeRequest('POST', 'http://localhost:3000/api/v1/branches', { name: 'New Branch' });
      const res = await POST(req as any);
      expect(res.status).toBe(403);
    });

    it("should return 400 when name is missing", async () => {
      mockVerifyAuth.mockResolvedValue({ valid: true, userId: 'u1', userRole: 'editor' });
      const req = makeRequest('POST', 'http://localhost:3000/api/v1/branches', {});
      const res = await POST(req as any);
      const json = await res.json();
      expect(res.status).toBe(400);
      expect(json.error).toContain('Branch name required');
    });

    it("should return 201 with created branch", async () => {
      mockVerifyAuth.mockResolvedValue({ valid: true, userId: 'u1', userRole: 'admin' });
      mockDb._chain.single.mockResolvedValue({
        data: { id: 'b2', name: 'New Branch', display_order: 0 },
        error: undefined,
      });

      const req = makeRequest('POST', 'http://localhost:3000/api/v1/branches', { name: 'New Branch' });
      const res = await POST(req as any);
      const json = await res.json();

      expect(res.status).toBe(201);
      expect(json.branch.name).toBe('New Branch');
    });

    it("should return 500 on DB error", async () => {
      mockVerifyAuth.mockResolvedValue({ valid: true, userId: 'u1', userRole: 'editor' });
      mockDb._chain.single.mockResolvedValue({ data: null, error: 'DB error' });

      const req = makeRequest('POST', 'http://localhost:3000/api/v1/branches', { name: 'New Branch' });
      const res = await POST(req as any);
      expect(res.status).toBe(500);
    });
  });

  describe("PATCH /api/v1/branches/[id]", () => {
    it("should return 401 when not authenticated", async () => {
      mockVerifyAuth.mockResolvedValue({ valid: false, error: 'Unauthorized' });
      const req = makeRequest('PATCH', 'http://localhost:3000/api/v1/branches/b1', { name: 'Updated' });
      const res = await PATCH(req as any, { params: Promise.resolve({ id: 'b1' }) });
      expect(res.status).toBe(401);
    });

    it("should return 403 for member role", async () => {
      mockVerifyAuth.mockResolvedValue({ valid: true, userId: 'u1', userRole: 'member' });
      const req = makeRequest('PATCH', 'http://localhost:3000/api/v1/branches/b1', { name: 'Updated' });
      const res = await PATCH(req as any, { params: Promise.resolve({ id: 'b1' }) });
      expect(res.status).toBe(403);
    });

    it("should return 200 with updated branch", async () => {
      mockVerifyAuth.mockResolvedValue({ valid: true, userId: 'u1', userRole: 'editor' });
      mockDb._chain.single.mockResolvedValue({
        data: { id: 'b1', name: 'Updated Branch', display_order: 2 },
        error: undefined,
      });

      const req = makeRequest('PATCH', 'http://localhost:3000/api/v1/branches/b1', { name: 'Updated Branch' });
      const res = await PATCH(req as any, { params: Promise.resolve({ id: 'b1' }) });
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json.branch.name).toBe('Updated Branch');
    });
  });

  describe("DELETE /api/v1/branches/[id]", () => {
    it("should return 401 when not authenticated", async () => {
      mockVerifyAuth.mockResolvedValue({ valid: false, error: 'Unauthorized' });
      const req = makeRequest('DELETE', 'http://localhost:3000/api/v1/branches/b1');
      const res = await DELETE(req as any, { params: Promise.resolve({ id: 'b1' }) });
      expect(res.status).toBe(401);
    });

    it("should return 403 for non-admin role", async () => {
      mockVerifyAuth.mockResolvedValue({ valid: true, userId: 'u1', userRole: 'member' });
      const req = makeRequest('DELETE', 'http://localhost:3000/api/v1/branches/b1');
      const res = await DELETE(req as any, { params: Promise.resolve({ id: 'b1' }) });
      expect(res.status).toBe(403);
    });

    it("should return 204 on successful delete by admin", async () => {
      mockVerifyAuth.mockResolvedValue({ valid: true, userId: 'u1', userRole: 'admin' });
      mockDb._chain.execute.mockResolvedValue({ data: null, error: undefined });

      const req = makeRequest('DELETE', 'http://localhost:3000/api/v1/branches/b1');
      const res = await DELETE(req as any, { params: Promise.resolve({ id: 'b1' }) });

      expect(res.status).toBe(204);
    });

    it("should return 500 on DB error", async () => {
      mockVerifyAuth.mockResolvedValue({ valid: true, userId: 'u1', userRole: 'admin' });
      mockDb._chain.execute.mockResolvedValue({ data: null, error: 'DB error' });

      const req = makeRequest('DELETE', 'http://localhost:3000/api/v1/branches/b1');
      const res = await DELETE(req as any, { params: Promise.resolve({ id: 'b1' }) });
      expect(res.status).toBe(500);
    });
  });
});
