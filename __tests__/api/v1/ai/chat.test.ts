/**
 * Tests for POST /api/v1/ai/chat
 * C2: Kinship Q&A Chat
 */

import { makeRequest, makeMockDb } from "../../../utils";

jest.mock("@/utils/api/auth", () => ({ verifyAuth: jest.fn() }));
jest.mock("@/lib/db", () => ({ getDb: jest.fn() }));
jest.mock("@/utils/api/cors", () => ({ getCorsHeaders: jest.fn(() => ({})) }));
jest.mock("@/utils/bot/aiClient", () => ({
  getFamilyAIConfig: jest.fn(),
  callAI: jest.fn(),
}));
jest.mock("@/utils/bot/rateLimiter", () => ({
  checkRateLimit: jest.fn(),
}));

import { verifyAuth } from "@/utils/api/auth";
import { getDb } from "@/lib/db";
import { getFamilyAIConfig, callAI } from "@/utils/bot/aiClient";
import { checkRateLimit } from "@/utils/bot/rateLimiter";
import { POST } from "@/app/api/v1/ai/chat/route";

const mockVerifyAuth = verifyAuth as jest.MockedFunction<typeof verifyAuth>;
const mockGetDb = getDb as jest.MockedFunction<typeof getDb>;
const mockGetFamilyAIConfig = getFamilyAIConfig as jest.MockedFunction<typeof getFamilyAIConfig>;
const mockCallAI = callAI as jest.MockedFunction<typeof callAI>;
const mockCheckRateLimit = checkRateLimit as jest.MockedFunction<typeof checkRateLimit>;

describe("C2: POST /api/v1/ai/chat", () => {
  let mockDb: ReturnType<typeof makeMockDb>;

  beforeEach(() => {
    jest.clearAllMocks();
    mockDb = makeMockDb();
    mockGetDb.mockReturnValue(mockDb as any);
    mockVerifyAuth.mockResolvedValue({
      valid: true,
      userId: "u1",
      userRole: "member",
      familyId: "family-1",
    });
    mockGetFamilyAIConfig.mockResolvedValue({
      apiKey: "sk-test",
      model: "gpt-4o-mini",
      baseUrl: "https://api.openai.com/v1",
    });
    mockCallAI.mockResolvedValue({ content: "Xin chào!", tokensUsed: 10 });
    mockCheckRateLimit.mockResolvedValue({ allowed: true, reason: "" });
  });

  it("returns 401 when not authenticated", async () => {
    mockVerifyAuth.mockResolvedValue({ valid: false });
    const req = makeRequest("POST", "http://localhost:3000/api/v1/ai/chat", { message: "hi" });
    const res = await POST(req as any);
    expect(res.status).toBe(401);
  });

  it("returns 400 when familyId missing", async () => {
    mockVerifyAuth.mockResolvedValue({ valid: true, userId: "u1", familyId: undefined });
    const req = makeRequest("POST", "http://localhost:3000/api/v1/ai/chat", { message: "hi" });
    const res = await POST(req as any);
    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.error).toContain("family context");
  });

  it("returns 400 when message is empty", async () => {
    const req = makeRequest("POST", "http://localhost:3000/api/v1/ai/chat", { message: "" });
    const res = await POST(req as any);
    expect(res.status).toBe(400);
  });

  it("returns 400 when AI not configured", async () => {
    mockGetFamilyAIConfig.mockResolvedValue(null);
    const req = makeRequest("POST", "http://localhost:3000/api/v1/ai/chat", { message: "hello" });
    const res = await POST(req as any);
    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.error).toContain("not configured");
  });

  it("returns 429 when rate limited", async () => {
    mockCheckRateLimit.mockResolvedValue({ allowed: false, reason: "Rate limit exceeded" });
    const req = makeRequest("POST", "http://localhost:3000/api/v1/ai/chat", { message: "hi" });
    const res = await POST(req as any);
    expect(res.status).toBe(429);
    const data = await res.json();
    expect(data.error).toBe("Rate limit exceeded");
  });

  it("returns AI reply and saves conversation", async () => {
    mockDb._chain.execute
      .mockResolvedValueOnce({ data: [], error: undefined }) // history load
      .mockResolvedValueOnce({ data: null, error: undefined }); // insert

    mockCallAI.mockResolvedValue({ content: "Chào bạn, tôi có thể giúp gì?", tokensUsed: 15 });

    const req = makeRequest("POST", "http://localhost:3000/api/v1/ai/chat", { message: "Xin chào" });
    const res = await POST(req as any);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.reply).toBe("Chào bạn, tôi có thể giúp gì?");
    expect(data.conversation_id).toBeNull();

    // Verify conversation saved
    expect(mockDb._chain.insert).toHaveBeenCalled();
    const insertCall = mockDb._chain.insert.mock.calls[0][0];
    expect(insertCall.length).toBe(2); // user + assistant messages
    expect(insertCall[0].role).toBe("user");
    expect(insertCall[1].role).toBe("assistant");
    expect(insertCall[0].family_id).toBe("family-1");
  });

  it("builds system prompt with user context", async () => {
    mockDb._chain.execute
      .mockResolvedValueOnce({ data: [], error: undefined })
      .mockResolvedValueOnce({ data: null, error: undefined });

    const req = makeRequest("POST", "http://localhost:3000/api/v1/ai/chat", { message: "Tổ tiên ai?" });
    const res = await POST(req as any);
    expect(res.status).toBe(200);

    // Verify callAI was called with system prompt containing family info
    expect(mockCallAI).toHaveBeenCalled();
    const callArgs = mockCallAI.mock.calls[0];
    const messages = callArgs[3];
    expect(messages[0].role).toBe("system");
    expect(messages[0].content).toContain("trợ lý gia phả");
  });
});