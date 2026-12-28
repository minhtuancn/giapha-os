/**
 * Tests for Relationship CRUD API endpoints
 * Phase 2C - JWT API Migration
 *
 * Endpoints tested:
 * - POST /api/v1/relationships (create relationship)
 * - DELETE /api/v1/relationships/[id] (delete relationship)
 * - GET /api/v1/persons/[id]/relationships (fetch enriched relationships)
 */

import { makeRequest, makeMockDb } from '../../utils';

jest.mock('@/utils/api/auth', () => ({
  verifyAuth: jest.fn(),
  hasFamilyAccess: jest.fn((auth, familyId) => {
    const a = auth;
    if (!familyId) return false;
    if (a.familyId) return a.familyId === familyId;
    return a.familyIds?.includes(familyId) ?? false;
  }),
  requireFamilyContext: jest.fn(),
}));
jest.mock('@/lib/db', () => ({
  getDb: jest.fn(),
}));
jest.mock('@/utils/api/cors', () => ({
  getCorsHeaders: jest.fn(() => ({})),
}));

import { verifyAuth } from '@/utils/api/auth';
import { getDb } from '@/lib/db';
import { GET, POST, DELETE } from '@/app/api/v1/relationships/route';

const mockVerifyAuth = verifyAuth as jest.MockedFunction<typeof verifyAuth>;
const mockGetDb = getDb as jest.MockedFunction<typeof getDb>;

describe("Relationship API Endpoints", () => {
  let mockDb: ReturnType<typeof makeMockDb>;

  beforeEach(() => {
    jest.clearAllMocks();
    mockDb = makeMockDb();
    mockGetDb.mockReturnValue(mockDb as any);
  });

  describe("GET /api/v1/relationships", () => {
    it("should return 401 when not authenticated", async () => {
      mockVerifyAuth.mockResolvedValue({ valid: false, error: 'Unauthorized' });

      const req = makeRequest('GET', 'http://localhost:3000/api/v1/relationships');
      const response = await GET(req as any);
      const json = await response.json();

      expect(response.status).toBe(401);
      expect(json.code).toBe('UNAUTHORIZED');
    });

    it("should return 200 with relationships when authenticated", async () => {
      mockVerifyAuth.mockResolvedValue({ valid: true, userId: 'user1', userRole: 'admin', familyId: 'family-1', familyIds: ['family-1'] });
      mockDb._chain.execute.mockResolvedValue({
        data: [
          { id: '1', person_a: 'a1', person_b: 'b1', type: 'marriage' },
          { id: '2', person_a: 'c1', person_b: 'd1', type: 'biological_child' },
        ],
        error: undefined,
      });

      const req = makeRequest('GET', 'http://localhost:3000/api/v1/relationships');
      const response = await GET(req as any);
      const json = await response.json();

      expect(response.status).toBe(200);
      expect(json.relationships).toHaveLength(2);
      expect(json.relationships[0].type).toBe('marriage');
    });
  });

  describe("POST /api/v1/relationships", () => {
    it("should return 401 when not authenticated", async () => {
      mockVerifyAuth.mockResolvedValue({ valid: false, error: 'Unauthorized' });

      const req = makeRequest('POST', 'http://localhost:3000/api/v1/relationships', {
        person_a: 'a', person_b: 'b', type: 'marriage',
      });
      const response = await POST(req as any);
      const json = await response.json();

      expect(response.status).toBe(401);
    });

    it("should return 403 for member role", async () => {
      mockVerifyAuth.mockResolvedValue({ valid: true, userId: 'u1', userRole: 'member', familyId: 'family-1', familyIds: ['family-1'] });

      const req = makeRequest('POST', 'http://localhost:3000/api/v1/relationships', {
        person_a: 'a', person_b: 'b', type: 'marriage',
      });
      const response = await POST(req as any);
      const json = await response.json();

      expect(response.status).toBe(403);
    });

    it("should return 400 when person_a is missing", async () => {
      mockVerifyAuth.mockResolvedValue({ valid: true, userId: 'u1', userRole: 'admin', familyId: 'family-1', familyIds: ['family-1'] });

      const req = makeRequest('POST', 'http://localhost:3000/api/v1/relationships', {
        person_b: 'b', type: 'marriage',
      });
      const response = await POST(req as any);
      const json = await response.json();

      expect(response.status).toBe(400);
      expect(json.error).toContain('person_a');
    });

    it("should return 400 when person_a equals person_b", async () => {
      mockVerifyAuth.mockResolvedValue({ valid: true, userId: 'u1', userRole: 'admin', familyId: 'family-1', familyIds: ['family-1'] });

      const req = makeRequest('POST', 'http://localhost:3000/api/v1/relationships', {
        person_a: 'same', person_b: 'same', type: 'marriage',
      });
      const response = await POST(req as any);
      const json = await response.json();

      expect(response.status).toBe(400);
      expect(json.error).toContain('themselves');
    });

    it("should return 404 when either person not found", async () => {
      mockVerifyAuth.mockResolvedValue({ valid: true, userId: 'u1', userRole: 'admin', familyId: 'family-1', familyIds: ['family-1'] });
      // Both Promise.all calls return null — persons do not exist
      mockDb._chain.single.mockResolvedValue({ data: null, error: undefined });

      const req = makeRequest('POST', 'http://localhost:3000/api/v1/relationships', {
        person_a: 'nonexistent', person_b: 'b', type: 'marriage',
      });
      const response = await POST(req as any);
      const json = await response.json();

      expect(response.status).toBe(404);
      expect(json.error).toContain('not found');
    });

    it("should return 409 when relationship already exists", async () => {
      mockVerifyAuth.mockResolvedValue({ valid: true, userId: 'u1', userRole: 'admin', familyId: 'family-1', familyIds: ['family-1'] });
      // Persons exist, but duplicate rel found
      mockDb._chain.single.mockResolvedValue({ data: { id: 'some-id' }, error: undefined });
      mockDb._chain.maybeSingle.mockResolvedValue({ data: { id: 'existing-rel' }, error: undefined });

      const req = makeRequest('POST', 'http://localhost:3000/api/v1/relationships', {
        person_a: 'a', person_b: 'b', type: 'marriage',
      });
      const response = await POST(req as any);
      const json = await response.json();

      expect(response.status).toBe(409);
      expect(json.code).toBe('CONFLICT');
    });

    it("refuses to make someone their own ancestor, two generations apart", async () => {
      mockVerifyAuth.mockResolvedValue({ valid: true, userId: 'u1', userRole: 'admin', familyId: 'family-1', familyIds: ['family-1'] });
      mockDb._chain.single.mockResolvedValue({ data: { id: 'some-id' }, error: undefined });
      mockDb._chain.execute.mockResolvedValue({
        data: [
          { type: 'biological_child', person_a: 'grandparent', person_b: 'parent' },
          { type: 'biological_child', person_a: 'parent', person_b: 'child' },
        ],
        error: undefined,
      });

      const response = await POST(makeRequest('POST', 'http://localhost:3000/api/v1/relationships', {
        person_a: 'child', person_b: 'grandparent', type: 'biological_child',
      }) as any);

      expect(response.status).toBe(400);
      expect((await response.json()).code).toBe('CIRCULAR_RELATIONSHIP');
    });

    it("should return 201 with created relationship on success", async () => {
      mockVerifyAuth.mockResolvedValue({ valid: true, userId: 'u1', userRole: 'admin', familyId: 'family-1', familyIds: ['family-1'] });

      // single() calls: personA exists, personB exists, then insert result
      mockDb._chain.single
        .mockResolvedValueOnce({ data: { id: 'person-a' }, error: undefined }) // personA
        .mockResolvedValueOnce({ data: { id: 'person-b' }, error: undefined }) // personB
        .mockResolvedValueOnce({ data: { id: 'rel-1', person_a: 'a', person_b: 'b', type: 'marriage' }, error: undefined }); // insert result

      // maybySingle for duplicate check → no duplicates
      mockDb._chain.maybeSingle.mockResolvedValue({ data: null, error: undefined });

      const req = makeRequest('POST', 'http://localhost:3000/api/v1/relationships', {
        person_a: 'a', person_b: 'b', type: 'marriage',
      });
      const response = await POST(req as any);
      const json = await response.json();

      expect(response.status).toBe(201);
      expect(json.relationship).toBeDefined();
      expect(json.relationship.type).toBe('marriage');
    });
  });

  describe("DELETE /api/v1/relationships", () => {
    it("should return 400 when id param missing", async () => {
      mockVerifyAuth.mockResolvedValue({ valid: true, userId: 'u1', userRole: 'admin', familyId: 'family-1', familyIds: ['family-1'] });

      const req = makeRequest('DELETE', 'http://localhost:3000/api/v1/relationships');
      const response = await DELETE(req as any);
      const json = await response.json();

      expect(response.status).toBe(400);
      expect(json.error).toContain('id');
    });

    it("should return 404 when relationship not found", async () => {
      mockVerifyAuth.mockResolvedValue({ valid: true, userId: 'u1', userRole: 'admin', familyId: 'family-1', familyIds: ['family-1'] });
      mockDb._chain.single.mockResolvedValue({ data: null, error: undefined });

      const req = makeRequest('DELETE', 'http://localhost:3000/api/v1/relationships?id=999');
      const response = await DELETE(req as any);
      const json = await response.json();

      expect(response.status).toBe(404);
    });

    it("should return 204 on successful deletion", async () => {
      mockVerifyAuth.mockResolvedValue({ valid: true, userId: 'u1', userRole: 'admin', familyId: 'family-1', familyIds: ['family-1'] });
      mockDb._chain.single.mockResolvedValue({ data: { id: '1', family_id: 'family-1' }, error: undefined });
      mockDb._chain.execute.mockResolvedValue({ data: [], error: undefined });

      const req = makeRequest('DELETE', 'http://localhost:3000/api/v1/relationships?id=1');
      const response = await DELETE(req as any);

      expect(response.status).toBe(204);
    });
  });
});
