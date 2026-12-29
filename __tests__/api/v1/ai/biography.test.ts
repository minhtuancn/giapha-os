import { makeRequest, makeMockDb } from "../../../utils";

jest.mock("@/utils/api/auth", () => ({ verifyAuth: jest.fn() }));
jest.mock("@/lib/db", () => ({ getDb: jest.fn() }));
jest.mock("@/lib/db/prisma-client", () => ({ prisma: {} }));
jest.mock("@/lib/assistant/quota", () => ({ quotaOf: jest.fn() }));
jest.mock("@/lib/assistant/providers", () => ({ providersFor: jest.fn(), complete: jest.fn(), recordUse: jest.fn() }));

import { verifyAuth } from "@/utils/api/auth";
import { getDb } from "@/lib/db";
import { complete, type Provider, providersFor } from "@/lib/assistant/providers";
import { quotaOf } from "@/lib/assistant/quota";
import { POST } from "@/app/api/v1/ai/biography/route";

const mockVerifyAuth = verifyAuth as jest.MockedFunction<typeof verifyAuth>;
const mockGetDb = getDb as jest.MockedFunction<typeof getDb>;
const mockProviders = jest.mocked(providersFor);
const mockComplete = jest.mocked(complete);
const own: Provider = { source: "own", apiKey: "sk-test", model: "gpt-4o-mini", baseUrl: "https://api.openai.com/v1" };
const promptOf = (call = 0) => mockComplete.mock.calls[call][1].map(({ content }) => content).join("\n");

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
    mockProviders.mockResolvedValue([own]);
    jest.mocked(quotaOf).mockResolvedValue({ limit: 5, left: 5 });
    mockComplete.mockResolvedValue({ turn: { role: "assistant", content: "  Cụ An sinh năm 1920.  " }, tokens: 5 });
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
          { id: "father", full_name: "Nguyễn Văn Cha", is_deceased: true },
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
    expect(mockComplete).not.toHaveBeenCalled();
  });

  it("says when the family has no AI configured", async () => {
    mockProviders.mockResolvedValue([]);
    const res = await post({ personId: "p1" });
    expect(res.status).toBe(400);
    expect((await res.json()).code).toBe("AI_NOT_CONFIGURED");
  });

  it("returns the draft and saves nothing", async () => {
    const res = await post({ personId: "p1" });
    expect(res.status).toBe(200);
    expect((await res.json()).biography).toBe("Cụ An sinh năm 1920.");
    expect(db._chain.update).not.toHaveBeenCalled();
    expect(mockComplete.mock.calls[0][0]).toBe(own);
  });

  it("gives the AI the family facts but no contact or identity details", async () => {
    await post({ personId: "p1" });
    const prompt = promptOf();
    for (const fact of ["Nguyễn Văn An", "1920", "1998", "Nam Định", "Thầy giáo", "Nguyễn Văn Cha", "Trần Thị Vợ", "Nguyễn Văn Con"]) {
      expect(prompt).toContain(fact);
    }
    for (const secret of ["0900000000", "001099000000", "Phố Huế", "an@example.com"]) {
      expect(prompt).not.toContain(secret);
    }
  });

  it("asks for the language of the interface", async () => {
    await post({ personId: "p1", locale: "en" });
    expect(promptOf()).toContain("English");
  });

  it("goes on to the next model, and tells an outside one no name of the living", async () => {
    mockProviders.mockResolvedValue([{ ...own, source: "local" }, { ...own, source: "platform" }]);
    mockComplete.mockRejectedValueOnce(new Error("down"));
    expect((await post({ personId: "p1" })).status).toBe(200);
    expect(promptOf(0)).toContain("Trần Thị Vợ");
    expect(promptOf(1)).toContain("Nguyễn Văn Cha");
    expect(promptOf(1)).not.toMatch(/Trần Thị Vợ|Nguyễn Văn Con/);
  });

  it("does not send a living person to an outside service", async () => {
    db._chain.maybeSingle.mockResolvedValue({ data: { ...person, is_deceased: false, death_year: null }, error: undefined });
    mockProviders.mockResolvedValue([{ ...own, source: "platform" }]);
    expect((await post({ personId: "p1" })).status).toBe(502);
    expect(mockComplete).not.toHaveBeenCalled();
  });

  it("stops at the monthly limit", async () => {
    jest.mocked(quotaOf).mockResolvedValue({ limit: 5, left: 0 });
    mockProviders.mockResolvedValue([{ ...own, source: "local" }]);
    expect((await post({ personId: "p1" })).status).toBe(429);
  });
});
