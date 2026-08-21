/**
 * Tests for Person CRUD API endpoints
 * Phase 2C - JWT API Migration
 *
 * Endpoints tested:
 * - POST /api/v1/persons (create person)
 * - PATCH /api/v1/persons/batch-update (batch update generation/birth_order)
 * - GET /api/v1/persons/search (full-text search)
 * - GET /api/v1/persons/check-duplicate (find duplicate persons)
 * - GET /api/v1/persons/[id]/details (get private person details)
 * - PATCH /api/v1/persons/[id]/details (update private person details)
 */

import { makeRequest, makeMockDb } from '../../utils';

// Mock all dependencies — use factories to avoid loading ESM deps (jose)
jest.mock('@/utils/api/auth', () => ({
  verifyAuth: jest.fn(),
  hasFamilyAccess: jest.fn((auth: unknown, familyId: string | null | undefined) => {
    const a = auth as { familyId?: string; familyIds?: string[] };
    if (!familyId) return false;
    if (a.familyId) return a.familyId === familyId;
    return a.familyIds?.includes(familyId) ?? false;
  }),
  requireFamilyContext: jest.fn(),
}));
jest.mock('@/utils/validateApiKey', () => ({
  validateApiKey: jest.fn(async () => ({ valid: false, error: 'no key' })),
}));
jest.mock('@/lib/db', () => ({
  getDb: jest.fn(),
}));
jest.mock('@/lib/plan', () => ({
  checkMemberLimit: jest.fn(),
  checkGenerationLimit: jest.fn(),
}));
jest.mock('@/utils/api/rateLimit', () => ({
  rateLimitMiddleware: jest.fn(),
  getClientIp: jest.fn(() => '127.0.0.1'),
}));
jest.mock('@/utils/api/cors', () => ({
  getCorsHeaders: jest.fn(() => ({})),
}));

import { verifyAuth } from '@/utils/api/auth';
import { getDb } from '@/lib/db';
import { checkMemberLimit, checkGenerationLimit } from '@/lib/plan';
import { rateLimitMiddleware } from '@/utils/api/rateLimit';
import { GET, POST } from '@/app/api/v1/persons/route';
import { GET as GET_ONE, PATCH, DELETE } from '@/app/api/v1/persons/[id]/route';

const mockVerifyAuth = verifyAuth as jest.MockedFunction<typeof verifyAuth>;
const mockGetDb = getDb as jest.MockedFunction<typeof getDb>;
const mockCheckMemberLimit = checkMemberLimit as jest.MockedFunction<typeof checkMemberLimit>;
const mockCheckGenerationLimit = checkGenerationLimit as jest.MockedFunction<typeof checkGenerationLimit>;
const mockRateLimitMiddleware = rateLimitMiddleware as jest.MockedFunction<typeof rateLimitMiddleware>;

describe("Person API Endpoints", () => {
  let mockDb: ReturnType<typeof makeMockDb>;

  beforeEach(() => {
    jest.clearAllMocks();
    mockDb = makeMockDb();
    mockGetDb.mockReturnValue(mockDb as any);
    mockRateLimitMiddleware.mockReturnValue({ allowed: true, remaining: 99, resetAt: Date.now() + 60000 });
  });

  describe("GET /api/v1/persons", () => {
    it("should return 401 when not authenticated", async () => {
      mockVerifyAuth.mockResolvedValue({ valid: false, error: 'Unauthorized' });

      const req = makeRequest('GET', 'http://localhost:3000/api/v1/persons');
      const response = await GET(req as any);
      const json = await response.json();

      expect(response.status).toBe(401);
      expect(json.error).toBe('Unauthorized');
      expect(json.code).toBe('UNAUTHORIZED');
    });

    it("should return 429 when rate limited", async () => {
      mockRateLimitMiddleware.mockReturnValue({ allowed: false, remaining: 0, resetAt: Date.now() + 60000 });
      mockVerifyAuth.mockResolvedValue({ valid: true, userId: 'user1', userRole: 'editor', familyId: 'family-1', familyIds: ['family-1'] });

      const req = makeRequest('GET', 'http://localhost:3000/api/v1/persons');
      const response = await GET(req as any);
      const json = await response.json();

      expect(response.status).toBe(429);
      expect(json.error).toBe('Too many requests');
    });

    it("should return 200 with persons list when authenticated", async () => {
      mockVerifyAuth.mockResolvedValue({ valid: true, userId: 'user1', userRole: 'editor', familyId: 'family-1', familyIds: ['family-1'] });
      mockDb._chain.execute.mockResolvedValue({
        data: [
          { id: '1', full_name: 'Nguyen Van A', gender: 'male', birth_year: 1990 },
          { id: '2', full_name: 'Tran Thi B', gender: 'female', birth_year: 1992 },
        ],
        error: undefined,
      });

      const req = makeRequest('GET', 'http://localhost:3000/api/v1/persons?limit=50');
      const response = await GET(req as any);
      const json = await response.json();

      expect(response.status).toBe(200);
      expect(json.persons).toHaveLength(2);
      expect(json.persons[0].full_name).toBe('Nguyen Van A');
      expect(json.pagination).toBeDefined();
    });

    it("should return 500 on DB error", async () => {
      mockVerifyAuth.mockResolvedValue({ valid: true, userId: 'user1', userRole: 'editor', familyId: 'family-1', familyIds: ['family-1'] });
      mockDb._chain.execute.mockResolvedValue({ data: [], error: 'Connection failed' });

      const req = makeRequest('GET', 'http://localhost:3000/api/v1/persons');
      const response = await GET(req as any);
      const json = await response.json();

      expect(response.status).toBe(500);
      expect(json.code).toBe('DB_ERROR');
    });
  });

  describe("POST /api/v1/persons", () => {
    beforeEach(() => {
      mockCheckMemberLimit.mockResolvedValue({ allowed: true, current: 10, max: 100 });
      mockCheckGenerationLimit.mockResolvedValue({ allowed: true, max: 50 });
    });

    it("should return 401 when not authenticated", async () => {
      mockVerifyAuth.mockResolvedValue({ valid: false, error: 'Unauthorized' });

      const req = makeRequest('POST', 'http://localhost:3000/api/v1/persons', {
        full_name: 'Test Person',
        gender: 'male',
      });
      const response = await POST(req as any);
      const json = await response.json();

      expect(response.status).toBe(401);
      expect(json.code).toBe('UNAUTHORIZED');
    });

    it("should return 403 when userRole is member", async () => {
      mockVerifyAuth.mockResolvedValue({ valid: true, userId: 'user1', userRole: 'member', familyId: 'family-1', familyIds: ['family-1'] });

      const req = makeRequest('POST', 'http://localhost:3000/api/v1/persons', {
        full_name: 'Test Person',
        gender: 'male',
      });
      const response = await POST(req as any);
      const json = await response.json();

      expect(response.status).toBe(403);
      expect(json.error).toContain('permissions');
    });

    it("should return 400 when full_name is missing", async () => {
      mockVerifyAuth.mockResolvedValue({ valid: true, userId: 'user1', userRole: 'editor', familyId: 'family-1', familyIds: ['family-1'] });

      const req = makeRequest('POST', 'http://localhost:3000/api/v1/persons', {
        gender: 'male',
      });
      const response = await POST(req as any);
      const json = await response.json();

      expect(response.status).toBe(400);
      expect(json.error).toContain('full_name');
      expect(json.code).toBe('VALIDATION_ERROR');
    });

    it("should return 400 for invalid gender value", async () => {
      mockVerifyAuth.mockResolvedValue({ valid: true, userId: 'user1', userRole: 'editor', familyId: 'family-1', familyIds: ['family-1'] });

      const req = makeRequest('POST', 'http://localhost:3000/api/v1/persons', {
        full_name: 'Test Person',
        gender: 'invalid',
      });
      const response = await POST(req as any);
      const json = await response.json();

      expect(response.status).toBe(400);
      expect(json.error).toContain('gender');
    });

    it("should return 400 when social_links is not an object", async () => {
      mockVerifyAuth.mockResolvedValue({ valid: true, userId: 'user1', userRole: 'editor', familyId: 'family-1', familyIds: ['family-1'] });

      const req = makeRequest('POST', 'http://localhost:3000/api/v1/persons', {
        full_name: 'Test Person',
        gender: 'male',
        social_links: 'invalid',
      });
      const response = await POST(req as any);
      const json = await response.json();

      expect(response.status).toBe(400);
      expect(json.error).toContain('social_links');
    });

    it("should return 201 with created person on success", async () => {
      mockVerifyAuth.mockResolvedValue({ valid: true, userId: 'user1', userRole: 'editor', familyId: 'family-1', familyIds: ['family-1'] });
      mockDb._chain.single.mockResolvedValue({
        data: { id: 'new-id', full_name: 'Test Person', gender: 'male' },
        error: undefined,
      });

      const req = makeRequest('POST', 'http://localhost:3000/api/v1/persons', {
        full_name: 'Test Person',
        gender: 'male',
        birth_year: 1990,
      });
      const response = await POST(req as any);
      const json = await response.json();

      expect(response.status).toBe(201);
      expect(json.person).toBeDefined();
      expect(json.person.full_name).toBe('Test Person');
    });
  });

  describe("GET /api/v1/persons/[id]", () => {
    it("should return 401 when not authenticated", async () => {
      mockVerifyAuth.mockResolvedValue({ valid: false, error: 'Unauthorized' });

      const req = makeRequest('GET', 'http://localhost:3000/api/v1/persons/1');
      const params = Promise.resolve({ id: '1' });
      const response = await GET_ONE(req as any, { params });
      const json = await response.json();

      expect(response.status).toBe(401);
      expect(json.code).toBe('UNAUTHORIZED');
    });

    it("should return 404 when person not found", async () => {
      mockVerifyAuth.mockResolvedValue({ valid: true, userId: 'user1', userRole: 'editor', familyId: 'family-1', familyIds: ['family-1'] });
      mockDb._chain.single.mockResolvedValue({ data: null, error: 'Not found' });

      const req = makeRequest('GET', 'http://localhost:3000/api/v1/persons/999');
      const params = Promise.resolve({ id: '999' });
      const response = await GET_ONE(req as any, { params });
      const json = await response.json();

      expect(response.status).toBe(404);
      expect(json.code).toBe('NOT_FOUND');
    });

    it("should return 200 with person data on success", async () => {
      mockVerifyAuth.mockResolvedValue({ valid: true, userId: 'user1', userRole: 'editor', familyId: 'family-1', familyIds: ['family-1'] });
      mockDb._chain.single.mockResolvedValue({
        data: { id: '1', full_name: 'Nguyen Van A', gender: 'male', family_id: 'family-1' },
        error: undefined,
      });

      const req = makeRequest('GET', 'http://localhost:3000/api/v1/persons/1');
      const params = Promise.resolve({ id: '1' });
      const response = await GET_ONE(req as any, { params });
      const json = await response.json();

      expect(response.status).toBe(200);
      expect(json.person.full_name).toBe('Nguyen Van A');
    });
  });

  describe("PATCH /api/v1/persons/[id]", () => {
    it("should return 401 when not authenticated", async () => {
      mockVerifyAuth.mockResolvedValue({ valid: false, error: 'Unauthorized' });

      const req = makeRequest('PATCH', 'http://localhost:3000/api/v1/persons/1', {
        full_name: 'Updated Name',
      });
      const params = Promise.resolve({ id: '1' });
      const response = await PATCH(req as any, { params });
      const json = await response.json();

      expect(response.status).toBe(401);
    });

    it("should return 403 for member role", async () => {
      mockVerifyAuth.mockResolvedValue({ valid: true, userId: 'user1', userRole: 'member', familyId: 'family-1', familyIds: ['family-1'] });

      const req = makeRequest('PATCH', 'http://localhost:3000/api/v1/persons/1', {
        full_name: 'Updated Name',
      });
      const params = Promise.resolve({ id: '1' });
      const response = await PATCH(req as any, { params });
      const json = await response.json();

      expect(response.status).toBe(403);
    });

    it("should return 400 when no valid fields to update", async () => {
      mockVerifyAuth.mockResolvedValue({ valid: true, userId: 'user1', userRole: 'editor', familyId: 'family-1', familyIds: ['family-1'] });
      mockDb._chain.single.mockResolvedValue({
        data: { id: '1', family_id: 'family-1' },
        error: undefined,
      });

      const req = makeRequest('PATCH', 'http://localhost:3000/api/v1/persons/1', {
        invalid_field: 'value',
      });
      const params = Promise.resolve({ id: '1' });
      const response = await PATCH(req as any, { params });
      const json = await response.json();

      expect(response.status).toBe(400);
      expect(json.error).toContain('valid fields');
    });

    it("should return 200 with updated person on success", async () => {
      mockVerifyAuth.mockResolvedValue({ valid: true, userId: 'user1', userRole: 'editor', familyId: 'family-1', familyIds: ['family-1'] });
      mockDb._chain.single.mockResolvedValue({
        data: { id: '1', full_name: 'Updated Name', gender: 'male', family_id: 'family-1' },
        error: undefined,
      });

      const req = makeRequest('PATCH', 'http://localhost:3000/api/v1/persons/1', {
        full_name: 'Updated Name',
      });
      const params = Promise.resolve({ id: '1' });
      const response = await PATCH(req as any, { params });
      const json = await response.json();

      expect(response.status).toBe(200);
      expect(json.full_name).toBe('Updated Name');
    });
  });

  describe("DELETE /api/v1/persons/[id]", () => {
    beforeEach(() => {
      // Tenant check reads person first, then storage cleanup re-reads avatar.
      mockDb._chain.single.mockResolvedValue({
        data: { id: '1', family_id: 'family-1', avatar_url: null },
        error: undefined,
      });
      mockDb._chain.execute.mockResolvedValue({ data: [], error: undefined });
    });

    it("should return 401 when not authenticated", async () => {
      mockVerifyAuth.mockResolvedValue({ valid: false, error: 'Unauthorized' });

      const req = makeRequest('DELETE', 'http://localhost:3000/api/v1/persons/1');
      const params = Promise.resolve({ id: '1' });
      const response = await DELETE(req as any, { params });
      const json = await response.json();

      expect(response.status).toBe(401);
    });

    it("should return 403 for member role", async () => {
      mockVerifyAuth.mockResolvedValue({ valid: true, userId: 'user1', userRole: 'member', familyId: 'family-1', familyIds: ['family-1'] });

      const req = makeRequest('DELETE', 'http://localhost:3000/api/v1/persons/1');
      const params = Promise.resolve({ id: '1' });
      const response = await DELETE(req as any, { params });
      const json = await response.json();

      expect(response.status).toBe(403);
    });

    it("should return 204 on successful deletion", async () => {
      mockVerifyAuth.mockResolvedValue({ valid: true, userId: 'user1', userRole: 'editor', familyId: 'family-1', familyIds: ['family-1'] });

      const req = makeRequest('DELETE', 'http://localhost:3000/api/v1/persons/1');
      const params = Promise.resolve({ id: '1' });
      const response = await DELETE(req as any, { params });

      expect(response.status).toBe(204);
    });
  });
});
