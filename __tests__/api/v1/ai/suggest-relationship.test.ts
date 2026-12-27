import { makeRequest, makeMockDb } from "../../../utils";

jest.mock("@/utils/api/auth", () => ({ verifyAuth: jest.fn() }));
jest.mock("@/lib/db", () => ({ getDb: jest.fn() }));
jest.mock("@/utils/api/cors", () => ({ getCorsHeaders: jest.fn(() => ({})) }));
jest.mock("@/utils/bot/rateLimiter", () => ({
  checkRateLimit: jest.fn(),
}));
jest.mock("@/utils/bot/aiClient", () => ({
  getFamilyAIConfig: jest.fn(),
  callAI: jest.fn(),
}));

import { verifyAuth } from "@/utils/api/auth";
import { getDb } from "@/lib/db";
import { checkRateLimit } from "@/utils/bot/rateLimiter";
import { getFamilyAIConfig, callAI } from "@/utils/bot/aiClient";
import { POST } from "@/app/api/v1/ai/suggest-relationship/route";

const mockVerifyAuth = verifyAuth as jest.MockedFunction<typeof verifyAuth>;
const mockGetDb = getDb as jest.MockedFunction<typeof getDb>;
const mockCheckRateLimit = checkRateLimit as jest.MockedFunction<typeof checkRateLimit>;
const mockGetFamilyAIConfig = getFamilyAIConfig as jest.MockedFunction<typeof getFamilyAIConfig>;
const mockCallAI = callAI as jest.MockedFunction<typeof callAI>;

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

    mockGetFamilyAIConfig.mockResolvedValue({
      apiKey: "sk-test",
      model: "gpt-4o-mini",
      baseUrl: "https://api.openai.com/v1",
    });

    mockCheckRateLimit.mockResolvedValue({ allowed: true, reason: "" });
    mockCallAI.mockResolvedValue({
      content: "A và B là anh em ruột vì có cùng cha mẹ.",
      tokensUsed: 10,
    });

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

  it("returns 400 when AI not configured", async () => {
    mockGetFamilyAIConfig.mockResolvedValue(null);
    const req = makeRequest("POST", "http://localhost:3000/api/v1/ai/suggest-relationship", {
      personAId: "pa", personBId: "pb",
    });
    const res = await POST(req as any);
    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.error).toContain("not configured");
  });

  it("returns 429 when rate limited", async () => {
    mockCheckRateLimit.mockResolvedValue({ allowed: false, reason: "Rate limit exceeded" });
    const req = makeRequest("POST", "http://localhost:3000/api/v1/ai/suggest-relationship", {
      personAId: "pa", personBId: "pb",
    });
    const res = await POST(req as any);
    expect(res.status).toBe(429);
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
    expect(mockCallAI).toHaveBeenCalled();
  });

  it("builds prompt with kinship context for AI", async () => {
    const req = makeRequest("POST", "http://localhost:3000/api/v1/ai/suggest-relationship", {
      personAId: "pa", personBId: "pb",
    });
    await POST(req as any);
    expect(mockCallAI).toHaveBeenCalled();
    const callArgs = mockCallAI.mock.calls[0];
    const messages = callArgs[3];
    const userMsg = messages.find((m: any) => m.role === "user");
    expect(userMsg!.content).toContain("Nguyễn A");
    expect(userMsg!.content).toContain("Nguyễn B");
    expect(userMsg!.content).toContain("Anh");
  });

  it("passes the model and the base URL to the AI client in that order", async () => {
    await POST(makeRequest("POST", "http://localhost:3000/api/v1/ai/suggest-relationship", {
      personAId: "pa", personBId: "pb",
    }) as any);
    expect(mockCallAI.mock.calls[0].slice(0, 3)).toEqual([
      "sk-test", "https://api.openai.com/v1", "gpt-4o-mini",
    ]);
  });
});
