import { makeRequest, makeMockDb } from "../../../utils";

jest.mock("@/lib/kinship/terms", () => ({ kinshipTermsFor: async () => ({}) }));
jest.mock("@/utils/api/auth", () => ({ verifyAuth: jest.fn() }));
jest.mock("@/lib/db", () => ({ getDb: jest.fn() }));
jest.mock("@/utils/api/cors", () => ({ getCorsHeaders: jest.fn(() => ({})) }));
jest.mock("@/lib/assistant/write", () => ({ write: jest.fn() }));

import { verifyAuth } from "@/utils/api/auth";
import { getDb } from "@/lib/db";
import { write } from "@/lib/assistant/write";
import { POST } from "@/app/api/v1/ai/suggest-relationship/route";

const mockVerifyAuth = verifyAuth as jest.MockedFunction<typeof verifyAuth>;
const mockGetDb = getDb as jest.MockedFunction<typeof getDb>;
const mockWrite = jest.mocked(write);

describe("POST /api/v1/ai/suggest-relationship", () => {
  let mockDb: ReturnType<typeof makeMockDb>;

  const selectedPersons = [
    { id: "pa", full_name: "Nguyễn A", gender: "male", birth_year: 1980, birth_order: 1, generation: 2, is_in_law: false },
    { id: "pb", full_name: "Nguyễn B", gender: "male", birth_year: 1982, birth_order: 2, generation: 2, is_in_law: false },
  ];
  const allPersons = [
    ...selectedPersons,
    { id: "parent", full_name: "Nguyễn P", gender: "male", birth_year: 1950, birth_order: 1, generation: 1, is_in_law: false },
  ];
  const rels = [
    { type: "biological_child", person_a: "parent", person_b: "pa" },
    { type: "biological_child", person_a: "parent", person_b: "pb" },
  ];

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

    mockWrite.mockResolvedValue("A và B là anh em ruột vì có cùng cha mẹ.");

    // 3 execute calls: (1) selected persons, (2) all persons, (3) rels
    mockDb._chain.execute
      .mockResolvedValueOnce({ data: selectedPersons, error: undefined })
      .mockResolvedValueOnce({ data: allPersons, error: undefined })
      .mockResolvedValueOnce({ data: rels, error: undefined });
  });

  it("returns 401 when not authenticated", async () => {
    mockVerifyAuth.mockResolvedValue({ valid: false });
    const req = makeRequest("POST", "http://localhost:3000/api/v1/ai/suggest-relationship", {
      personAId: "pa", personBId: "pb",
    });
    const res = await POST(req as any);
    expect(res.status).toBe(401);
  });

  it("returns 403 for non-admin/editor", async () => {
    mockVerifyAuth.mockResolvedValue({ valid: true, userId: "u1", userRole: "member", familyId: "family-1" });
    const req = makeRequest("POST", "http://localhost:3000/api/v1/ai/suggest-relationship", {
      personAId: "pa", personBId: "pb",
    });
    const res = await POST(req as any);
    expect(res.status).toBe(403);
  });

  it("returns 400 when personAId missing", async () => {
    const req = makeRequest("POST", "http://localhost:3000/api/v1/ai/suggest-relationship", {
      personBId: "pb",
    });
    const res = await POST(req as any);
    expect(res.status).toBe(400);
  });

  it("returns 400 when both IDs identical", async () => {
    const req = makeRequest("POST", "http://localhost:3000/api/v1/ai/suggest-relationship", {
      personAId: "pa", personBId: "pa",
    });
    const res = await POST(req as any);
    expect(res.status).toBe(400);
  });

  it("returns 404 when person not found", async () => {
    mockDb._chain.execute
      .mockReset()
      .mockResolvedValueOnce({ data: [], error: undefined })
      .mockResolvedValueOnce({ data: [], error: undefined })
      .mockResolvedValueOnce({ data: [], error: undefined });

    const req = makeRequest("POST", "http://localhost:3000/api/v1/ai/suggest-relationship", {
      personAId: "pa", personBId: "pb",
    });
    const res = await POST(req as any);
    expect(res.status).toBe(404);
  });

  it("still says what the two call each other when no model answers", async () => {
    mockWrite.mockRejectedValue(new Error("not_configured"));
    const res = await POST(makeRequest("POST", "http://localhost:3000/api/v1/ai/suggest-relationship", { personAId: "pa", personBId: "pb" }) as any);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ aCallsB: expect.stringMatching(/Em|Anh/), explanation: null });
  });

  it("returns 404 when no relationship path found", async () => {
    mockDb._chain.execute
      .mockReset()
      .mockResolvedValueOnce({
        data: [
          { id: "pa", full_name: "Nguyễn A", gender: "male", birth_year: 1980, birth_order: 1, generation: 2, is_in_law: false },
          { id: "pb", full_name: "Nguyễn B", gender: "male", birth_year: 1982, birth_order: 2, generation: 2, is_in_law: false },
        ],
        error: undefined,
      })
      .mockResolvedValueOnce({
        data: [
          { id: "pa", full_name: "Nguyễn A", gender: "male", birth_year: 1980, birth_order: 1, generation: 2, is_in_law: false },
          { id: "pb", full_name: "Nguyễn B", gender: "male", birth_year: 1982, birth_order: 2, generation: 2, is_in_law: false },
        ],
        error: undefined,
      })
      .mockResolvedValueOnce({ data: [], error: undefined });

    const req = makeRequest("POST", "http://localhost:3000/api/v1/ai/suggest-relationship", {
      personAId: "pa", personBId: "pb",
    });
    const res = await POST(req as any);
    expect(res.status).toBe(404);
    const data = await res.json();
    expect(data.error).toContain("No relationship path");
  });

  it("returns relationship + AI explanation for sibling pair", async () => {
    const req = makeRequest("POST", "http://localhost:3000/api/v1/ai/suggest-relationship", {
      personAId: "pa", personBId: "pb",
    });
    const res = await POST(req as any);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.relationship).toBeDefined();
    expect(data.aCallsB).toMatch(/Em|Anh/);
    expect(data.explanation).toContain("anh em");
    expect(mockWrite).toHaveBeenCalled();
  });

  it("builds prompt with kinship context for AI", async () => {
    const req = makeRequest("POST", "http://localhost:3000/api/v1/ai/suggest-relationship", {
      personAId: "pa", personBId: "pb",
    });
    await POST(req as any);
    expect(mockWrite).toHaveBeenCalled();
    const turns = mockWrite.mock.calls[0][2];
    // Both are living, so an outside service is not asked.
    expect(turns(true)).toBeNull();
    const messages = turns(false)!;
    const userMsg = messages.find((m: any) => m.role === "user");
    expect(userMsg!.content).toContain("Nguyễn A");
    expect(userMsg!.content).toContain("Nguyễn B");
    expect(userMsg!.content).toContain("Anh");
  });
});
