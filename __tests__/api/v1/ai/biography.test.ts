import { makeRequest, makeMockDb } from "../../../utils";

jest.mock("@/utils/api/auth", () => ({ verifyAuth: jest.fn() }));
jest.mock("@/lib/db", () => ({ getDb: jest.fn() }));
jest.mock("@/utils/bot/rateLimiter", () => ({ checkRateLimit: jest.fn() }));
jest.mock("@/utils/bot/aiClient", () => ({
  getFamilyAIConfig: jest.fn(),
  callAI: jest.fn(),
}));

import { verifyAuth } from "@/utils/api/auth";
import { getDb } from "@/lib/db";
import { checkRateLimit } from "@/utils/bot/rateLimiter";
import { getFamilyAIConfig, callAI } from "@/utils/bot/aiClient";
import { POST } from "@/app/api/v1/ai/biography/route";

const mockVerifyAuth = verifyAuth as jest.MockedFunction<typeof verifyAuth>;
const mockGetDb = getDb as jest.MockedFunction<typeof getDb>;
const mockConfig = getFamilyAIConfig as jest.MockedFunction<typeof getFamilyAIConfig>;
const mockLimit = checkRateLimit as jest.MockedFunction<typeof checkRateLimit>;
const mockCallAI = callAI as jest.MockedFunction<typeof callAI>;

const person = {
  id: "p1",
  full_name: "Nguyễn Văn An",
  gender: "male",
  birth_year: 1920,
  death_year: 1998,
  is_deceased: true,
  generation: 2,
  place_of_birth: "Nam Định",
  civil_title: "Thầy giáo",
  phone_number: "0900000000",
  national_id: "001099000000",
  address: "12 Phố Huế",
  email: "an@example.com",
};

const post = (body: Record<string, unknown>) =>
  POST(makeRequest("POST", "http://localhost:3000/api/v1/ai/biography", body) as never);

describe("POST /api/v1/ai/biography", () => {
  let db: ReturnType<typeof makeMockDb>;

  beforeEach(() => {
    jest.clearAllMocks();
    db = makeMockDb();
    mockGetDb.mockReturnValue(db as never);
    mockVerifyAuth.mockResolvedValue({
      valid: true,
      userId: "u1",
      userRole: "editor",
      familyId: "family-1",
    });
    mockConfig.mockResolvedValue({
      apiKey: "sk-test",
      model: "gpt-4o-mini",
      baseUrl: "https://api.openai.com/v1",
    });
    mockLimit.mockResolvedValue({ allowed: true });
    mockCallAI.mockResolvedValue({ content: "  Cụ An sinh năm 1920.  ", tokensUsed: 5 });
    db._chain.maybeSingle.mockResolvedValue({ data: person, error: undefined });
    db._chain.execute
      .mockResolvedValueOnce({
        data: [
          { type: "biological_child", person_a: "father", person_b: "p1" },
          { type: "marriage", person_a: "p1", person_b: "wife" },
          { type: "biological_child", person_a: "p1", person_b: "son" },
        ],
        error: undefined,
      })
      .mockResolvedValueOnce({
        data: [
          { id: "father", full_name: "Nguyễn Văn Cha" },
          { id: "wife", full_name: "Trần Thị Vợ" },
          { id: "son", full_name: "Nguyễn Văn Con" },
        ],
        error: undefined,
      });
  });

  it("refuses a caller who is not signed in", async () => {
    mockVerifyAuth.mockResolvedValue({ valid: false });
    expect((await post({ personId: "p1" })).status).toBe(401);
  });

  it("refuses a plain member", async () => {
    mockVerifyAuth.mockResolvedValue({ valid: true, userRole: "member", familyId: "family-1" });
    expect((await post({ personId: "p1" })).status).toBe(403);
  });

  it("needs a person", async () => {
    expect((await post({})).status).toBe(400);
  });

  it("reads only the caller's family and hides a person of another one", async () => {
    db._chain.maybeSingle.mockResolvedValue({ data: null, error: undefined });
    expect((await post({ personId: "p1" })).status).toBe(404);
    expect(mockGetDb).toHaveBeenCalledWith(["family-1"]);
    expect(mockCallAI).not.toHaveBeenCalled();
  });

  it("says when the family has no AI configured", async () => {
    mockConfig.mockResolvedValue(null);
    const res = await post({ personId: "p1" });
    expect(res.status).toBe(400);
    expect((await res.json()).code).toBe("AI_NOT_CONFIGURED");
  });

  it("returns the draft and saves nothing", async () => {
    const res = await post({ personId: "p1" });
    expect(res.status).toBe(200);
    expect((await res.json()).biography).toBe("Cụ An sinh năm 1920.");
    expect(db._chain.update).not.toHaveBeenCalled();
    expect(mockCallAI.mock.calls[0].slice(0, 3)).toEqual([
      "sk-test", "https://api.openai.com/v1", "gpt-4o-mini",
    ]);
  });

  it("gives the AI the family facts but no contact or identity details", async () => {
    await post({ personId: "p1" });
    const prompt = mockCallAI.mock.calls[0][3].map((m) => m.content).join("\n");
    for (const fact of ["Nguyễn Văn An", "1920", "1998", "Nam Định", "Thầy giáo", "Nguyễn Văn Cha", "Trần Thị Vợ", "Nguyễn Văn Con"]) {
      expect(prompt).toContain(fact);
    }
    for (const secret of ["0900000000", "001099000000", "Phố Huế", "an@example.com"]) {
      expect(prompt).not.toContain(secret);
    }
  });

  it("asks for the language of the interface", async () => {
    await post({ personId: "p1", locale: "en" });
    expect(mockCallAI.mock.calls[0][3][0].content).toContain("English");
  });
});
