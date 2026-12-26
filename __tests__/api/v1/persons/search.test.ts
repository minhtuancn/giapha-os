/**
 * Tests for GET /api/v1/persons/search
 * B6: Advanced Search
 *
 * Covers:
 * - Query param (name ilike)
 * - birth_year_min / birth_year_max
 * - death_year_min / death_year_max
 * - generation_min / generation_max
 * - is_deceased filter
 * - gender filter
 * - branch_id filter
 * - sort_by / sort_direction
 * - Auth guards (JWT + API key)
 */

import { makeRequest, makeMockDb } from "../../../utils";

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
import { GET } from "@/app/api/v1/persons/search/route";

const mockVerifyAuth = verifyAuth as jest.MockedFunction<typeof verifyAuth>;
const mockValidateApiKey = validateApiKey as jest.MockedFunction<typeof validateApiKey>;
const mockGetDb = getDb as jest.MockedFunction<typeof getDb>;

describe("GET /api/v1/persons/search", () => {
  let mockDb: ReturnType<typeof makeMockDb>;

  beforeEach(() => {
    jest.clearAllMocks();
    mockDb = makeMockDb();
    mockGetDb.mockReturnValue(mockDb as any);
    // Default: valid JWT auth
    mockVerifyAuth.mockResolvedValue({ valid: true, userId: "u1", userRole: "admin" });
    mockValidateApiKey.mockResolvedValue({ valid: false });
  });

  const baseUrl = "http://localhost:3000/api/v1/persons/search";

  it("returns 401 when neither JWT nor API key valid", async () => {
    mockVerifyAuth.mockResolvedValue({ valid: false });
    mockValidateApiKey.mockResolvedValue({ valid: false });

    const req = makeRequest("GET", baseUrl + "?q=nguyen");
    const res = await GET(req as any);
    expect(res.status).toBe(401);
  });

  describe("with the instance-wide API key", () => {
    beforeEach(() => {
      mockVerifyAuth.mockResolvedValue({ valid: false });
      mockValidateApiKey.mockResolvedValue({ valid: true });
    });

    it("rejects a request that does not name a family", async () => {
      const res = await GET(makeRequest("GET", baseUrl + "?q=nguyen") as any);
      expect(res.status).toBe(403);
      expect(mockGetDb).not.toHaveBeenCalled();
    });

    it("reads only the family named in x-family-id", async () => {
      mockDb._chain.execute.mockResolvedValueOnce({ data: [], error: undefined });
      const req = makeRequest("GET", baseUrl + "?q=nguyen");
      req.headers.set("x-family-id", "family-1");
      const res = await GET(req as any);
      expect(res.status).toBe(200);
      expect(mockGetDb).toHaveBeenCalledWith("family-1");
    });
  });

  it("applies birth_year range filters", async () => {
    mockDb._chain.execute.mockResolvedValueOnce({ data: [], error: undefined });
    const req = makeRequest("GET", baseUrl + "?birth_year_min=1950&birth_year_max=2000");
    const res = await GET(req as any);
    expect(res.status).toBe(200);

    // Verify gte + lte called with correct values
    expect(mockDb._chain.gte).toHaveBeenCalledWith("birth_year", 1950);
    expect(mockDb._chain.lte).toHaveBeenCalledWith("birth_year", 2000);
  });

  it("applies death_year range filters", async () => {
    mockDb._chain.execute.mockResolvedValueOnce({ data: [], error: undefined });
    const req = makeRequest("GET", baseUrl + "?death_year_min=2010&death_year_max=2020");
    const res = await GET(req as any);
    expect(res.status).toBe(200);

    expect(mockDb._chain.gte).toHaveBeenCalledWith("death_year", 2010);
    expect(mockDb._chain.lte).toHaveBeenCalledWith("death_year", 2020);
  });

  it("applies generation_min and generation_max filters", async () => {
    mockDb._chain.execute.mockResolvedValueOnce({ data: [], error: undefined });
    const req = makeRequest("GET", baseUrl + "?generation_min=1&generation_max=5");
    const res = await GET(req as any);
    expect(res.status).toBe(200);

    expect(mockDb._chain.gte).toHaveBeenCalledWith("generation", 1);
    expect(mockDb._chain.lte).toHaveBeenCalledWith("generation", 5);
  });

  it("applies is_deceased filter", async () => {
    mockDb._chain.execute.mockResolvedValueOnce({ data: [], error: undefined });
    const req = makeRequest("GET", baseUrl + "?is_deceased=true");
    const res = await GET(req as any);
    expect(res.status).toBe(200);
    expect(mockDb._chain.eq).toHaveBeenCalledWith("is_deceased", true);
  });

  it("applies gender filter", async () => {
    mockDb._chain.execute.mockResolvedValueOnce({ data: [], error: undefined });
    const req = makeRequest("GET", baseUrl + "?gender=male");
    const res = await GET(req as any);
    expect(res.status).toBe(200);
    expect(mockDb._chain.eq).toHaveBeenCalledWith("gender", "male");
  });

  it("applies branch_id filter", async () => {
    mockDb._chain.execute.mockResolvedValueOnce({ data: [], error: undefined });
    const req = makeRequest("GET", baseUrl + "?branch_id=branch-123");
    const res = await GET(req as any);
    expect(res.status).toBe(200);
    expect(mockDb._chain.eq).toHaveBeenCalledWith("branch_id", "branch-123");
  });

  it("applies name ilike filter", async () => {
    mockDb._chain.execute.mockResolvedValueOnce({ data: [], error: undefined });
    const req = makeRequest("GET", baseUrl + "?q=Nguyen");
    const res = await GET(req as any);
    expect(res.status).toBe(200);
    expect(mockDb._chain.ilike).toHaveBeenCalledWith("full_name", "%Nguyen%");
  });

  it("returns persons with count", async () => {
    const mockPersons = [
      { id: "p1", full_name: "Nguyen A", birth_year: 1980, generation: 2, is_deceased: false, gender: "male" },
      { id: "p2", full_name: "Nguyen B", birth_year: 1990, generation: 3, is_deceased: true, gender: "female" },
    ];

    mockDb._chain.execute.mockResolvedValueOnce({ data: mockPersons, error: undefined });

    const req = makeRequest("GET", baseUrl + "?q=Nguyen");
    const res = await GET(req as any);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.count).toBe(2);
    expect(data.persons).toHaveLength(2);
  });

  it("respects sort_direction=asc", async () => {
    mockDb._chain.execute.mockResolvedValueOnce({ data: [], error: undefined });
    const req = makeRequest("GET", baseUrl + "?sort_by=birth_year&sort_direction=asc");
    const res = await GET(req as any);
    expect(res.status).toBe(200);
    expect(mockDb._chain.order).toHaveBeenCalledWith("birth_year", { ascending: true, nullsFirst: false });
  });

  it("defaults to sort_direction=desc", async () => {
    mockDb._chain.execute.mockResolvedValueOnce({ data: [], error: undefined });
    const req = makeRequest("GET", baseUrl + "?q=x");
    const res = await GET(req as any);
    expect(res.status).toBe(200);
    expect(mockDb._chain.order).toHaveBeenCalledWith("birth_year", { ascending: false, nullsFirst: false });
  });
});