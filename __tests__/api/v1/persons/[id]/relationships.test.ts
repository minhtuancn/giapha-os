/**
 * Tests for GET /api/v1/persons/[id]/relationships
 *
 * Covers:
 * - 401 when no auth header and no api key (both auth paths fail)
 * - 200 with valid JWT Bearer token (auth fallback path)
 * - Uses "spouse" type (not "marriage") for the in-law query
 */

import { makeRequest, makeMockDb } from "../../../../utils";

jest.mock("@/utils/api/auth", () => ({
  verifyAuth: jest.fn(),
}));
jest.mock("@/utils/validateApiKey", () => ({
  validateApiKey: jest.fn(),
}));
jest.mock("@/lib/db", () => ({
  getDb: jest.fn(),
}));
jest.mock("@/utils/api/cors", () => ({
  getCorsHeaders: jest.fn(() => ({})),
}));

import { verifyAuth } from "@/utils/api/auth";
import { validateApiKey } from "@/utils/validateApiKey";
import { getDb } from "@/lib/db";
import { GET } from "@/app/api/v1/persons/[id]/relationships/route";

const mockVerifyAuth = verifyAuth as jest.MockedFunction<typeof verifyAuth>;
const mockValidateApiKey = validateApiKey as jest.MockedFunction<typeof validateApiKey>;
const mockGetDb = getDb as jest.MockedFunction<typeof getDb>;

describe("GET /api/v1/persons/[id]/relationships", () => {
  let mockDb: ReturnType<typeof makeMockDb>;
  const personId = "test-id";

  beforeEach(() => {
    jest.clearAllMocks();
    mockDb = makeMockDb();
    mockGetDb.mockReturnValue(mockDb as any);
  });

  it("returns 401 when no auth header and no api key", async () => {
    mockValidateApiKey.mockResolvedValue({ valid: false, error: "API access is disabled" });
    mockVerifyAuth.mockResolvedValue({ valid: false, error: "Unauthorized" });

    const req = makeRequest(
      "GET",
      `http://localhost:3000/api/v1/persons/${personId}/relationships`,
    );
    const res = await GET(req as any, { params: { id: personId } } as any);
    expect(res.status).toBe(401);
  });

  it("returns 200 with valid JWT token", async () => {
    // API key auth fails, but JWT auth succeeds (frontend path)
    mockValidateApiKey.mockResolvedValue({ valid: false, error: "API access is disabled" });
    mockVerifyAuth.mockResolvedValue({ valid: true, userId: "u1", userRole: "member" });

    // relsA, relsB, childrenMarriages queries
    mockDb._chain.execute
      .mockResolvedValueOnce({ data: [], error: undefined })
      .mockResolvedValueOnce({ data: [], error: undefined })
      .mockResolvedValueOnce({ data: [], error: undefined });

    const req = makeRequest(
      "GET",
      `http://localhost:3000/api/v1/persons/${personId}/relationships`,
      undefined,
      { Authorization: "Bearer valid-jwt-token" },
    );
    const res = await GET(req as any, { params: { id: personId } } as any);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(Array.isArray(data)).toBe(true);
  });

  it("uses spouse/marriage types for in-law query", async () => {
    mockValidateApiKey.mockResolvedValue({ valid: false, error: "API access is disabled" });
    mockVerifyAuth.mockResolvedValue({ valid: true, userId: "u1", userRole: "member" });

    // person has one child relationship (person as A → direction "child")
    const childId = "child-1";
    mockDb._chain.execute
      .mockResolvedValueOnce({
        data: [
          {
            id: "rel-child", type: "biological_child", person_a: personId, person_b: childId,
            target: { id: childId, full_name: "Child", gender: "male" },
          },
        ],
        error: undefined,
      }) // relsA
      .mockResolvedValueOnce({ data: [], error: undefined }) // relsB
      .mockResolvedValueOnce({ data: [], error: undefined }); // childrenMarriages

    const req = makeRequest(
      "GET",
      `http://localhost:3000/api/v1/persons/${personId}/relationships`,
      undefined,
      { Authorization: "Bearer valid-jwt-token" },
    );
    await GET(req as any, { params: { id: personId } } as any);

    // The childrenMarriages query filters on type; the route accepts both
    // "marriage" and "spouse" (RelationshipManager creates "marriage").
    const inCalls = (mockDb._chain.in as jest.Mock).mock.calls;
    const typeInCalls = inCalls.filter((call) => call[0] === "type");
    const usedTypes: string[] = typeInCalls.flatMap((call) => call[1] ?? []);
    const hasMarriageOrSpouse = usedTypes.some((t) => t === "marriage" || t === "spouse");
    const usesMarriageEq = (mockDb._chain.eq as jest.Mock).mock.calls.some(
      (call) => call[0] === "type" && call[1] === "marriage",
    );

    expect(hasMarriageOrSpouse).toBe(true);
    expect(usesMarriageEq).toBe(false);
  });
});
