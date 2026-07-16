import { makeMockDb, makeRequest } from "../../../utils";

jest.mock("@/utils/api/auth", () => ({ verifyAuth: jest.fn() }));
jest.mock("@/lib/db", () => ({ getDb: jest.fn() }));
jest.mock("@/utils/api/cors", () => ({ getCorsHeaders: jest.fn(() => ({})) }));
jest.mock("@/utils/encryption", () => ({
  encrypt: jest.fn((key: string) => `encrypted-${key}`),
  keyHint: jest.fn((key: string) => `....${key.slice(-4)}`),
}));

import { getDb } from "@/lib/db";
import { GET, PUT } from "@/app/api/v1/ocr/config/route";
import { verifyAuth } from "@/utils/api/auth";
import { encrypt, keyHint } from "@/utils/encryption";

const mockGetDb = getDb as jest.MockedFunction<typeof getDb>;
const mockVerifyAuth = verifyAuth as jest.MockedFunction<typeof verifyAuth>;
const mockEncrypt = encrypt as jest.MockedFunction<typeof encrypt>;
const mockKeyHint = keyHint as jest.MockedFunction<typeof keyHint>;

describe("OCR config API", () => {
  let mockDb: ReturnType<typeof makeMockDb>;

  beforeEach(() => {
    jest.clearAllMocks();
    mockDb = makeMockDb();
    mockGetDb.mockReturnValue(mockDb as never);
    mockVerifyAuth.mockResolvedValue({
      valid: true,
      userId: "user-1",
      userRole: "admin",
      familyId: "family-1",
    });
  });

  it("returns 401 for an unauthenticated GET", async () => {
    mockVerifyAuth.mockResolvedValue({ valid: false });

    const response = await GET(makeRequest("GET", "http://localhost:3000/api/v1/ocr/config") as never);

    expect(response.status).toBe(401);
  });

  it("returns 403 for a non-admin PUT", async () => {
    mockVerifyAuth.mockResolvedValue({ valid: true, userRole: "editor", familyId: "family-1" });

    const response = await PUT(
      makeRequest("PUT", "http://localhost:3000/api/v1/ocr/config", { provider: "tesseract" }) as never,
    );

    expect(response.status).toBe(403);
  });

  it.each(["GET", "PUT"])("rejects an admin %s without family context", async (method) => {
    mockVerifyAuth.mockResolvedValue({ valid: true, userId: "user-1", userRole: "admin" });

    const response = method === "GET"
      ? await GET(makeRequest("GET", "http://localhost:3000/api/v1/ocr/config") as never)
      : await PUT(
        makeRequest("PUT", "http://localhost:3000/api/v1/ocr/config", { provider: "tesseract" }) as never,
      );

    expect(response.status).toBe(403);
    expect(mockDb.from).not.toHaveBeenCalled();
  });

  it("returns a configuration hint without encrypted or raw keys", async () => {
    mockDb._chain.single.mockResolvedValueOnce({
      data: {
        provider: "google-vision",
        api_key_hint: "....1234",
        api_key_encrypted: "encrypted-secret",
        is_active: true,
      },
      error: null,
    });

    const response = await GET(makeRequest("GET", "http://localhost:3000/api/v1/ocr/config") as never);
    const payload = await response.json();

    expect(payload).toEqual({
      configured: true,
      provider: "google-vision",
      api_key_hint: "....1234",
      is_active: true,
    });
    expect(mockDb._chain.eq).toHaveBeenCalledWith("family_id", "family-1");
  });

  it("returns 500 rather than configured false when the config lookup fails", async () => {
    mockDb._chain.single.mockResolvedValueOnce({ data: null, error: new Error("database unavailable") });

    const response = await GET(makeRequest("GET", "http://localhost:3000/api/v1/ocr/config") as never);

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({ error: "Failed to load OCR configuration" });
  });

  it("rejects initial Google Vision configuration without a key", async () => {
    mockDb._chain.single.mockResolvedValueOnce({ data: null, error: { code: "PGRST116" } });

    const response = await PUT(
      makeRequest("PUT", "http://localhost:3000/api/v1/ocr/config", { provider: "google-vision" }) as never,
    );

    expect(response.status).toBe(400);
  });

  it("rejects switching a Tesseract configuration to Google Vision without a key", async () => {
    mockDb._chain.single.mockResolvedValueOnce({
      data: { id: "config-1", provider: "tesseract", api_key_encrypted: null },
      error: null,
    });

    const response = await PUT(
      makeRequest("PUT", "http://localhost:3000/api/v1/ocr/config", { provider: "google-vision" }) as never,
    );

    expect(response.status).toBe(400);
    expect(mockDb._chain.update).not.toHaveBeenCalled();
  });

  it("encrypts and stores a valid Google Vision key for the authenticated family", async () => {
    mockDb._chain.single.mockResolvedValueOnce({ data: null, error: { code: "PGRST116" } });

    const response = await PUT(
      makeRequest("PUT", "http://localhost:3000/api/v1/ocr/config", {
        provider: "google-vision",
        api_key: "google-secret-1234",
      }) as never,
    );

    expect(response.status).toBe(200);
    expect(mockEncrypt).toHaveBeenCalledWith("google-secret-1234");
    expect(mockKeyHint).toHaveBeenCalledWith("google-secret-1234");
    expect(mockDb._chain.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        family_id: "family-1",
        provider: "google-vision",
        api_key_encrypted: "encrypted-google-secret-1234",
        api_key_hint: "....1234",
      }),
    );
  });

  it("stores no encrypted key for a valid Tesseract configuration", async () => {
    mockDb._chain.single.mockResolvedValueOnce({ data: null, error: { code: "PGRST116" } });

    const response = await PUT(
      makeRequest("PUT", "http://localhost:3000/api/v1/ocr/config", { provider: "tesseract" }) as never,
    );

    expect(response.status).toBe(200);
    expect(mockEncrypt).not.toHaveBeenCalled();
    expect(mockDb._chain.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        family_id: "family-1",
        provider: "tesseract",
        api_key_encrypted: null,
        api_key_hint: null,
      }),
    );
  });

  it.each([
    { operation: "lookup", lookupResult: { data: null, error: new Error("lookup failed") } },
    { operation: "update", lookupResult: { data: { id: "config-1", api_key_encrypted: null }, error: null }, writeResult: { data: null, error: new Error("update failed") } },
    { operation: "insert", lookupResult: { data: null, error: null }, writeResult: { data: null, error: new Error("insert failed") } },
  ])("returns 500 when the config $operation fails", async ({ lookupResult, writeResult }) => {
    mockDb._chain.single.mockResolvedValueOnce(lookupResult as never);
    if (writeResult) {
      mockDb._chain.execute.mockResolvedValueOnce(writeResult as never);
    }

    const response = await PUT(
      makeRequest("PUT", "http://localhost:3000/api/v1/ocr/config", { provider: "tesseract" }) as never,
    );

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({ error: "Failed to save OCR configuration" });
  });
});
