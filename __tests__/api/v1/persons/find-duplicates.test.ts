import { makeRequest, makeMockDb } from "../../../utils";

jest.mock("@/utils/api/auth", () => ({ verifyAuth: jest.fn() }));
jest.mock("@/lib/db", () => ({ getDb: jest.fn() }));
jest.mock("@/utils/api/cors", () => ({ getCorsHeaders: jest.fn(() => ({})) }));

import { verifyAuth } from "@/utils/api/auth";
import { getDb } from "@/lib/db";
import { POST } from "@/app/api/v1/persons/find-duplicates/route";

const mockVerifyAuth = verifyAuth as jest.MockedFunction<typeof verifyAuth>;
const mockGetDb = getDb as jest.MockedFunction<typeof getDb>;

describe("POST /api/v1/persons/find-duplicates", () => {
  let mockDb: ReturnType<typeof makeMockDb>;

  beforeEach(() => {
    jest.clearAllMocks();
    mockDb = makeMockDb();
    mockGetDb.mockReturnValue(mockDb as any);
    mockVerifyAuth.mockResolvedValue({
      valid: true,
      userId: "u1",
      userRole: "admin",
      familyId: "family-1",
    });
  });

  it("returns 401 when not authenticated", async () => {
    mockVerifyAuth.mockResolvedValue({ valid: false });
    const req = makeRequest("POST", "http://localhost:3000/api/v1/persons/find-duplicates", {});
    const res = await POST(req as any);
    expect(res.status).toBe(401);
  });

  it("returns 403 for non-admin/editor", async () => {
    mockVerifyAuth.mockResolvedValue({ valid: true, userId: "u1", userRole: "member", familyId: "family-1" });
    const req = makeRequest("POST", "http://localhost:3000/api/v1/persons/find-duplicates", {});
    const res = await POST(req as any);
    expect(res.status).toBe(403);
  });

  it("returns 400 when no family context", async () => {
    mockVerifyAuth.mockResolvedValue({ valid: true, userId: "u1", userRole: "admin", familyId: undefined });
    const req = makeRequest("POST", "http://localhost:3000/api/v1/persons/find-duplicates", {});
    const res = await POST(req as any);
    expect(res.status).toBe(400);
  });

  it("returns candidates with default threshold", async () => {
    mockDb._chain.execute.mockResolvedValueOnce({
      data: [
        { id: "p1", full_name: "Nguyễn A", birth_year: 1980, gender: "male" },
        { id: "p2", full_name: "Nguyễn A", birth_year: 1980, gender: "male" },
        { id: "p3", full_name: "Đặng B", birth_year: 1990, gender: "male" },
        { id: "p4", full_name: "Dang B", birth_year: 1991, gender: "male" },
      ],
      error: undefined,
    });

    const req = makeRequest("POST", "http://localhost:3000/api/v1/persons/find-duplicates", {});
    const res = await POST(req as any);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.candidates).toBeDefined();
    expect(Array.isArray(data.candidates)).toBe(true);
    expect(data.threshold).toBe(0.85);
  });

  it("respects custom threshold param", async () => {
    mockDb._chain.execute.mockResolvedValueOnce({ data: [], error: undefined });

    const req = makeRequest("POST", "http://localhost:3000/api/v1/persons/find-duplicates", { threshold: 0.7 });
    const res = await POST(req as any);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.threshold).toBe(0.7);
  });

  it("returns empty array when no duplicates", async () => {
    mockDb._chain.execute.mockResolvedValueOnce({
      data: [
        { id: "p1", full_name: "Nguyễn A", birth_year: 1980, gender: "male" },
        { id: "p2", full_name: "Trần B", birth_year: 1990, gender: "female" },
      ],
      error: undefined,
    });

    const req = makeRequest("POST", "http://localhost:3000/api/v1/persons/find-duplicates", { threshold: 0.95 });
    const res = await POST(req as any);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.candidates).toHaveLength(0);
  });
});