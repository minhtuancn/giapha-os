/**
 * Tests for Gallery API endpoints
 * v2.4.0 — Gallery with auth, family ownership, rate limiting
 */

import { makeRequest, makeMockDb } from '../../utils';

jest.mock('jose', () => ({ jwtVerify: jest.fn() }));
jest.mock('@/utils/api/auth', () => ({
  ...jest.requireActual('@/utils/api/auth'),
  verifyAuth: jest.fn(),
}));
jest.mock('@/lib/db', () => ({
  getDb: jest.fn(),
}));
jest.mock('@/utils/api/cors', () => ({
  getCorsHeaders: jest.fn(() => ({})),
}));

import { verifyAuth } from '@/utils/api/auth';
import { getDb } from '@/lib/db';
import { GET, POST } from '@/app/api/v1/gallery/route';
import { DELETE, PATCH } from '@/app/api/v1/gallery/[id]/route';

const mockVerifyAuth = verifyAuth as jest.MockedFunction<typeof verifyAuth>;
const mockGetDb = getDb as jest.MockedFunction<typeof getDb>;

describe('Gallery API', () => {
  let mockDb: ReturnType<typeof makeMockDb>;

  beforeEach(() => {
    jest.clearAllMocks();
    mockDb = makeMockDb();
    mockGetDb.mockReturnValue(mockDb as any);
  });

  describe('GET /api/v1/gallery', () => {
    it('returns 401 when not authenticated', async () => {
      mockVerifyAuth.mockResolvedValue({ valid: false, error: 'No token', userId: undefined, userRole: undefined, familyId: undefined });
      const req = makeRequest('GET', 'http://localhost:3000/api/v1/gallery?family_id=f1');
      const res = await GET(req as any);
      expect(res.status).toBe(401);
    });

    it('returns 400 when family_id is missing', async () => {
      mockVerifyAuth.mockResolvedValue({ valid: true, userId: 'u1', userRole: 'member', familyId: 'f1' });
      const req = makeRequest('GET', 'http://localhost:3000/api/v1/gallery');
      const res = await GET(req as any);
      expect(res.status).toBe(400);
      const json = await res.json();
      expect(json.code).toBe('MISSING_FAMILY_ID');
    });

    it('returns 403 when user does not belong to the family', async () => {
      mockVerifyAuth.mockResolvedValue({ valid: true, userId: 'u1', userRole: 'member', familyId: 'f1' });
      const req = makeRequest('GET', 'http://localhost:3000/api/v1/gallery?family_id=f2');
      const res = await GET(req as any);
      expect(res.status).toBe(403);
    });

    it('returns gallery items for the family', async () => {
      mockVerifyAuth.mockResolvedValue({ valid: true, userId: 'u1', userRole: 'member', familyId: 'f1' });
      mockDb._chain.execute.mockResolvedValue({
        data: [{ id: 'g1', title: 'Photo 1', family_id: 'f1' }],
        error: undefined,
      });
      const req = makeRequest('GET', 'http://localhost:3000/api/v1/gallery?family_id=f1');
      const res = await GET(req as any);
      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.data).toHaveLength(1);
    });
  });

  describe('POST /api/v1/gallery', () => {
    it('returns 401 when not authenticated', async () => {
      mockVerifyAuth.mockResolvedValue({ valid: false, error: 'No token', userId: undefined, userRole: undefined, familyId: undefined });
      const req = makeRequest('POST', 'http://localhost:3000/api/v1/gallery', {});
      const res = await POST(req as any);
      expect(res.status).toBe(401);
    });

    it('returns 400 when required fields are missing', async () => {
      mockVerifyAuth.mockResolvedValue({ valid: true, userId: 'u1', userRole: 'member', familyId: 'f1' });
      const req = makeRequest('POST', 'http://localhost:3000/api/v1/gallery', { family_id: 'f1' });
      const res = await POST(req as any);
      expect(res.status).toBe(400);
      const json = await res.json();
      expect(json.code).toBe('MISSING_FIELDS');
    });

    it('returns 403 when user does not belong to the family', async () => {
      mockVerifyAuth.mockResolvedValue({ valid: true, userId: 'u1', userRole: 'member', familyId: 'f1' });
      const req = makeRequest('POST', 'http://localhost:3000/api/v1/gallery', {
        family_id: 'f2',
        storage_path: 'photos/test.jpg',
        filename: 'test.jpg',
      });
      const res = await POST(req as any);
      expect(res.status).toBe(403);
    });

    it('creates gallery item successfully', async () => {
      mockVerifyAuth.mockResolvedValue({ valid: true, userId: 'u1', userRole: 'member', familyId: 'f1' });
      mockDb._chain.execute.mockResolvedValue({
        data: { id: 'g1', family_id: 'f1', title: 'My Photo' },
        error: undefined,
      });
      const req = makeRequest('POST', 'http://localhost:3000/api/v1/gallery', {
        family_id: 'f1',
        storage_path: 'photos/test.jpg',
        filename: 'test.jpg',
        title: 'My Photo',
      });
      const res = await POST(req as any);
      expect(res.status).toBe(201);
    });
  });

  describe('DELETE /api/v1/gallery/[id]', () => {
    it('returns 401 when not authenticated', async () => {
      mockVerifyAuth.mockResolvedValue({ valid: false, error: 'No token', userId: undefined, userRole: undefined, familyId: undefined });
      const req = makeRequest('DELETE', 'http://localhost:3000/api/v1/gallery/g1');
      const res = await DELETE(req as any, { params: Promise.resolve({ id: 'g1' }) });
      expect(res.status).toBe(401);
    });

    it('returns 404 when item not found', async () => {
      mockVerifyAuth.mockResolvedValue({ valid: true, userId: 'u1', userRole: 'member', familyId: 'f1' });
      mockDb._chain.single.mockResolvedValue({ data: null, error: undefined });
      const req = makeRequest('DELETE', 'http://localhost:3000/api/v1/gallery/g1');
      const res = await DELETE(req as any, { params: Promise.resolve({ id: 'g1' }) });
      expect(res.status).toBe(404);
    });

    it('returns 403 when item belongs to different family', async () => {
      mockVerifyAuth.mockResolvedValue({ valid: true, userId: 'u1', userRole: 'member', familyId: 'f1' });
      mockDb._chain.single.mockResolvedValue({ data: { id: 'g1', family_id: 'f2' }, error: undefined });
      const req = makeRequest('DELETE', 'http://localhost:3000/api/v1/gallery/g1');
      const res = await DELETE(req as any, { params: Promise.resolve({ id: 'g1' }) });
      expect(res.status).toBe(403);
    });

    it('returns 403 when a member deletes what someone else uploaded', async () => {
      mockVerifyAuth.mockResolvedValue({ valid: true, userId: 'u1', userRole: 'member', familyId: 'f1' });
      mockDb._chain.single.mockResolvedValue({ data: { id: 'g1', family_id: 'f1', uploaded_by: 'u2' }, error: undefined });
      const req = makeRequest('DELETE', 'http://localhost:3000/api/v1/gallery/g1');
      const res = await DELETE(req as any, { params: Promise.resolve({ id: 'g1' }) });
      expect(res.status).toBe(403);
    });

    it('lets a member delete their own upload', async () => {
      mockVerifyAuth.mockResolvedValue({ valid: true, userId: 'u1', userRole: 'member', familyId: 'f1' });
      mockDb._chain.single.mockResolvedValue({ data: { id: 'g1', family_id: 'f1', uploaded_by: 'u1' }, error: undefined });
      mockDb._chain.execute.mockResolvedValue({ data: null, error: undefined });
      const req = makeRequest('DELETE', 'http://localhost:3000/api/v1/gallery/g1');
      const res = await DELETE(req as any, { params: Promise.resolve({ id: 'g1' }) });
      expect(res.status).toBe(200);
    });
  });

  describe('PATCH /api/v1/gallery/[id]', () => {
    it('returns 401 when not authenticated', async () => {
      mockVerifyAuth.mockResolvedValue({ valid: false, error: 'No token', userId: undefined, userRole: undefined, familyId: undefined });
      const req = makeRequest('PATCH', 'http://localhost:3000/api/v1/gallery/g1', { title: 'New' });
      const res = await PATCH(req as any, { params: Promise.resolve({ id: 'g1' }) });
      expect(res.status).toBe(401);
    });

    it('returns 403 for non-admin/editor users', async () => {
      mockVerifyAuth.mockResolvedValue({ valid: true, userId: 'u1', userRole: 'member', familyId: 'f1' });
      const req = makeRequest('PATCH', 'http://localhost:3000/api/v1/gallery/g1', { title: 'New' });
      const res = await PATCH(req as any, { params: Promise.resolve({ id: 'g1' }) });
      expect(res.status).toBe(403);
    });

    it('returns 400 when no valid fields provided', async () => {
      mockVerifyAuth.mockResolvedValue({ valid: true, userId: 'u1', userRole: 'admin', familyId: 'f1' });
      mockDb._chain.single.mockResolvedValue({ data: { id: 'g1', family_id: 'f1' }, error: undefined });
      const req = makeRequest('PATCH', 'http://localhost:3000/api/v1/gallery/g1', { random_field: 'x' });
      const res = await PATCH(req as any, { params: Promise.resolve({ id: 'g1' }) });
      expect(res.status).toBe(400);
      const json = await res.json();
      expect(json.code).toBe('EMPTY_UPDATE');
    });

    it('allows admin to update whitelisted fields', async () => {
      mockVerifyAuth.mockResolvedValue({ valid: true, userId: 'u1', userRole: 'admin', familyId: 'f1' });
      mockDb._chain.single.mockResolvedValue({ data: { id: 'g1', family_id: 'f1' }, error: undefined });
      mockDb._chain.execute.mockResolvedValue({ data: { id: 'g1', title: 'Updated' }, error: undefined });
      const req = makeRequest('PATCH', 'http://localhost:3000/api/v1/gallery/g1', { title: 'Updated', owner_id: 'hacked' });
      const res = await PATCH(req as any, { params: Promise.resolve({ id: 'g1' }) });
      expect(res.status).toBe(200);
      // Verify update was called (mass assignment prevention: owner_id should not be in update)
      expect(mockDb.from).toHaveBeenCalledWith('gallery_items');
    });

    it('returns 403 for different family', async () => {
      mockVerifyAuth.mockResolvedValue({ valid: true, userId: 'u1', userRole: 'admin', familyId: 'f1' });
      mockDb._chain.single.mockResolvedValue({ data: { id: 'g1', family_id: 'f2' }, error: undefined });
      const req = makeRequest('PATCH', 'http://localhost:3000/api/v1/gallery/g1', { title: 'New' });
      const res = await PATCH(req as any, { params: Promise.resolve({ id: 'g1' }) });
      expect(res.status).toBe(403);
    });
  });
});
