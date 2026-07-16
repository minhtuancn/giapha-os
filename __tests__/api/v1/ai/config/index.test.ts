/**
 * Tests for GET/PUT /api/v1/ai/config + POST /api/v1/ai/config/test
 * C1: AI Chat Configuration UI
 */

import { makeRequest, makeMockDb } from "../../../../utils";

jest.mock("@/utils/api/auth", () => ({ verifyAuth: jest.fn() }));
jest.mock("@/lib/db", () => ({ getDb: jest.fn() }));
jest.mock("@/utils/api/cors", () => ({ getCorsHeaders: jest.fn(() => ({})) }));
jest.mock("@/utils/encryption", () => ({
  encrypt: jest.fn((s) => "encrypted-" + s),
  decrypt: jest.fn((s) => s.replace("encrypted-", "")),
  keyHint: jest.fn((s) => "...." + s.slice(-4)),
}));

import { verifyAuth } from "@/utils/api/auth";
import { getDb } from "@/lib/db";
import { GET, PUT } from "@/app/api/v1/ai/config/route";
import { POST } from "@/app/api/v1/ai/config/test/route";

const mockVerifyAuth = verifyAuth as jest.MockedFunction<typeof verifyAuth>;
const mockGetDb = getDb as jest.MockedFunction<typeof getDb>;

describe("C1: AI Config API", () => {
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

  // ── GET /api/v1/ai/config ────────────────────────────────────────────────

  it("returns 401 when not authenticated", async () => {
    mockVerifyAuth.mockResolvedValue({ valid: false });
    const req = makeRequest("GET", "http://localhost:3000/api/v1/ai/config");
    const res = await GET(req as any);
    expect(res.status).toBe(401);
  });

  it("returns 403 for editor role (admin only)", async () => {
    mockVerifyAuth.mockResolvedValue({ valid: true, userRole: "editor", familyId: "f1" });
    const req = makeRequest("GET", "http://localhost:3000/api/v1/ai/config");
    const res = await GET(req as any);
    expect(res.status).toBe(403);
  });

  it("returns configured: false when no config exists", async () => {
    mockDb._chain.single.mockResolvedValueOnce({ data: null, error: { code: "PGRST116" } });
    const req = makeRequest("GET", "http://localhost:3000/api/v1/ai/config");
    const res = await GET(req as any);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.configured).toBe(false);
  });

  it("returns config without raw key", async () => {
    mockDb._chain.single.mockResolvedValueOnce({
      data: {
        provider: "openai",
        model: "gpt-4o-mini",
        base_url: "https://api.openai.com/v1",
        api_key_hint: "....sk-1234",
        is_active: true,
      },
      error: null,
    });
    const req = makeRequest("GET", "http://localhost:3000/api/v1/ai/config");
    const res = await GET(req as any);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.configured).toBe(true);
    expect(data.provider).toBe("openai");
    expect(data.api_key_hint).toBe("....sk-1234");
    // Never return raw key
    expect(data.api_key).toBeUndefined();
  });

  // ── PUT /api/v1/ai/config ────────────────────────────────────────────────

  it("returns 400 for invalid provider", async () => {
    const req = makeRequest(
      "PUT",
      "http://localhost:3000/api/v1/ai/config",
      { provider: "invalid" },
    );
    const res = await PUT(req as any);
    expect(res.status).toBe(400);
  });

  it("creates new config for family", async () => {
    mockDb._chain.single.mockResolvedValueOnce({ data: null, error: { code: "PGRST116" } });
    const req = makeRequest("PUT", "http://localhost:3000/api/v1/ai/config", {
      provider: "openai",
      model: "gpt-4o-mini",
      api_key: "sk-test1234",
    });
    const res = await PUT(req as any);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.ok).toBe(true);
    // Verify insert called with encrypted key
    expect(mockDb._chain.insert).toHaveBeenCalled();
    const insertCall = mockDb._chain.insert.mock.calls[0][0];
    expect(insertCall.api_key_encrypted).toBe("encrypted-sk-test1234");
  });

  it("updates existing config, keeps old key if api_key empty", async () => {
    mockDb._chain.single.mockResolvedValueOnce({
      data: { api_key_encrypted: "encrypted-old" },
      error: null,
    });
    const req = makeRequest("PUT", "http://localhost:3000/api/v1/ai/config", {
      provider: "anthropic",
      model: "claude-3-5-sonnet",
      // api_key omitted = keep existing
    });
    const res = await PUT(req as any);
    expect(res.status).toBe(200);
    expect(mockDb._chain.update).toHaveBeenCalled();
    const updateCall = mockDb._chain.update.mock.calls[0][0];
    expect(updateCall.provider).toBe("anthropic");
    expect(updateCall.api_key_encrypted).toBeUndefined(); // not re-encrypted
  });

  it("returns 400 if api_key missing on first-time setup", async () => {
    mockDb._chain.single.mockResolvedValueOnce({ data: null, error: { code: "PGRST116" } });
    const req = makeRequest("PUT", "http://localhost:3000/api/v1/ai/config", {
      provider: "openai",
      model: "gpt-4o-mini",
      // no api_key
    });
    const res = await PUT(req as any);
    expect(res.status).toBe(400);
  });

  // ── POST /api/v1/ai/config/test ──────────────────────────────────────────

  it("returns 401 when not authenticated", async () => {
    mockVerifyAuth.mockResolvedValue({ valid: false });
    const req = makeRequest("POST", "http://localhost:3000/api/v1/ai/config/test");
    const res = await POST(req as any);
    expect(res.status).toBe(401);
  });

  it("returns 403 for non-admin", async () => {
    mockVerifyAuth.mockResolvedValue({ valid: true, userRole: "editor", familyId: "f1" });
    const req = makeRequest("POST", "http://localhost:3000/api/v1/ai/config/test");
    const res = await POST(req as any);
    expect(res.status).toBe(403);
  });

  it("returns 400 if AI not configured", async () => {
    mockDb._chain.single.mockResolvedValueOnce({ data: null, error: { code: "PGRST116" } });
    const req = makeRequest("POST", "http://localhost:3000/api/v1/ai/config/test");
    const res = await POST(req as any);
    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.ok).toBe(false);
    expect(data.error).toContain("not configured");
  });
});