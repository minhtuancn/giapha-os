/**
 * Tests for PATCH /api/v1/persons/:id/birth-order
 * B5: Drag & Drop Reorder Children
 *
 * Covers:
 * - Authentication / role guards (admin/editor only)
 * - Reorder children → assigns birth_order 1..N
 * - Non-child IDs in the list are ignored
 * - Empty childIds returns 200 with updated: 0
 * - Invalid JSON / missing childIds → 400
 */

import { makeRequest, makeMockDb } from "../../../../utils";

jest.mock("@/utils/api/auth", () => ({
  verifyAuth: jest.fn(),
}));
jest.mock("@/lib/db", () => ({
  getDb: jest.fn(),
}));
jest.mock("@/utils/api/cors", () => ({
  getCorsHeaders: jest.fn(() => ({})),
}));

import { verifyAuth } from "@/utils/api/auth";
import { getDb } from "@/lib/db";
import { PATCH } from "@/app/api/v1/persons/[id]/birth-order/route";

const mockVerifyAuth = verifyAuth as jest.MockedFunction<typeof verifyAuth>;
const mockGetDb = getDb as jest.MockedFunction<typeof getDb>;

describe("PATCH /api/v1/persons/:id/birth-order", () => {
  let mockDb: ReturnType<typeof makeMockDb>;
  const parentId = "parent-001";

  beforeEach(() => {
    jest.clearAllMocks();
    mockDb = makeMockDb();
    mockGetDb.mockReturnValue(mockDb as any);
  });

  it("returns 401 when not authenticated", async () => {
    mockVerifyAuth.mockResolvedValue({ valid: false });

    const req = makeRequest(
      "PATCH",
      `http://localhost:3000/api/v1/persons/${parentId}/birth-order`,
      { childIds: ["c1", "c2"] },
    );
    const res = await PATCH(req as any, { params: { id: parentId } } as any);
    expect(res.status).toBe(401);
  });

  it("returns 403 for member role", async () => {
    mockVerifyAuth.mockResolvedValue({ valid: true, userId: "u1", userRole: "member" });

    const req = makeRequest(
      "PATCH",
      `http://localhost:3000/api/v1/persons/${parentId}/birth-order`,
      { childIds: ["c1", "c2"] },
    );
    const res = await PATCH(req as any, { params: { id: parentId } } as any);
    expect(res.status).toBe(403);
  });

  it("returns 400 when childIds is missing or not an array", async () => {
    mockVerifyAuth.mockResolvedValue({ valid: true, userId: "u1", userRole: "admin" });

    const req = makeRequest(
      "PATCH",
      `http://localhost:3000/api/v1/persons/${parentId}/birth-order`,
      {},
    );
    const res = await PATCH(req as any, { params: { id: parentId } } as any);
    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.error).toBe("childIds array is required");
  });

  it("returns 200 with updated: 0 for empty childIds", async () => {
    mockVerifyAuth.mockResolvedValue({ valid: true, userId: "u1", userRole: "admin" });

    const req = makeRequest(
      "PATCH",
      `http://localhost:3000/api/v1/persons/${parentId}/birth-order`,
      { childIds: [] },
    );
    const res = await PATCH(req as any, { params: { id: parentId } } as any);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.updated).toBe(0);
  });

  it("reorders children and assigns birth_order 1..N", async () => {
    mockVerifyAuth.mockResolvedValue({ valid: true, userId: "u1", userRole: "admin" });

    // Mock: childRelations for this parent — both c1, c2, c3 are children
    const relChain = mockDb._chain;
    relChain.execute.mockResolvedValueOnce({
      data: [
        { person_b: "c1" },
        { person_b: "c2" },
        { person_b: "c3" },
      ],
      error: undefined,
    });

    const req = makeRequest(
      "PATCH",
      `http://localhost:3000/api/v1/persons/${parentId}/birth-order`,
      { childIds: ["c3", "c1", "c2"] },
    );
    const res = await PATCH(req as any, { params: { id: parentId } } as any);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.updated).toBe(3);
    expect(data.total).toBe(3);

    // Verify update calls: birth_order should be 1, 2, 3 for c3, c1, c2
    const updateSpy = mockDb.from;
    expect(updateSpy).toHaveBeenCalledWith("persons");
    // person update calls
    const personUpdates = (mockDb._chain.update as jest.Mock).mock.calls;
    expect(personUpdates.length).toBe(3);
    expect(personUpdates[0]).toEqual([{ birth_order: 1 }]); // c3
    expect(personUpdates[1]).toEqual([{ birth_order: 2 }]); // c1
    expect(personUpdates[2]).toEqual([{ birth_order: 3 }]); // c2
  });

  it("ignores non-child IDs in the list", async () => {
    mockVerifyAuth.mockResolvedValue({ valid: true, userId: "u1", userRole: "admin" });

    const relChain = mockDb._chain;
    relChain.execute.mockResolvedValueOnce({
      data: [
        { person_b: "c1" },
      ],
      error: undefined,
    });

    const req = makeRequest(
      "PATCH",
      `http://localhost:3000/api/v1/persons/${parentId}/birth-order`,
      { childIds: ["c1", "non-child-x"] },
    );
    const res = await PATCH(req as any, { params: { id: parentId } } as any);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.updated).toBe(1);
    expect(data.total).toBe(2);

    const personUpdates = (mockDb._chain.update as jest.Mock).mock.calls;
    expect(personUpdates.length).toBe(1);
    expect(personUpdates[0]).toEqual([{ birth_order: 1 }]);
  });
});