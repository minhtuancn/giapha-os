jest.mock("server-only", () => ({}));

import { getDb } from "@/lib/db";
import { decrypt } from "@/utils/encryption";
import { getFamilyOcrProvider } from "@/lib/ocr/getOcrProvider";
import { GoogleVisionOcrProvider } from "@/lib/ocr/providers/google-vision";
import { TesseractOcrProvider } from "@/lib/ocr/providers/tesseract";

jest.mock("@/lib/db", () => ({ getDb: jest.fn() }));
jest.mock("@/utils/encryption", () => ({ decrypt: jest.fn() }));
jest.mock("@/lib/ocr/providers/google-vision", () => ({
  GoogleVisionOcrProvider: jest.fn(),
}));
jest.mock("@/lib/ocr/providers/tesseract", () => ({
  TesseractOcrProvider: jest.fn(),
}));

const mockGetDb = getDb as jest.MockedFunction<typeof getDb>;
const mockDecrypt = decrypt as jest.MockedFunction<typeof decrypt>;
const MockGoogleVisionOcrProvider = GoogleVisionOcrProvider as jest.MockedClass<typeof GoogleVisionOcrProvider>;
const MockTesseractOcrProvider = TesseractOcrProvider as jest.MockedClass<typeof TesseractOcrProvider>;

function createMockDb(config: unknown) {
  const chain = {
    select: jest.fn().mockReturnThis(),
    eq: jest.fn().mockReturnThis(),
    maybeSingle: jest.fn().mockResolvedValue({ data: config, error: null }),
  };

  return { from: jest.fn(() => chain), chain };
}

describe("getFamilyOcrProvider", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it.each([null, { provider: "tesseract", is_active: false, api_key_encrypted: null }])(
    "returns null when the configuration is missing or inactive",
    async (config) => {
      const mockDb = createMockDb(config);
      mockGetDb.mockReturnValue(mockDb as never);

      await expect(getFamilyOcrProvider("family-1")).resolves.toBeNull();
      expect(mockDb.chain.eq).toHaveBeenCalledWith("family_id", "family-1");
    },
  );

  it("returns a Tesseract provider for an active Tesseract configuration", async () => {
    const mockDb = createMockDb({ provider: "tesseract", is_active: true, api_key_encrypted: null });
    mockGetDb.mockReturnValue(mockDb as never);
    const provider = {} as TesseractOcrProvider;
    MockTesseractOcrProvider.mockImplementation(() => provider);

    await expect(getFamilyOcrProvider("family-1")).resolves.toBe(provider);
    expect(mockDecrypt).not.toHaveBeenCalled();
  });

  it("decrypts an active Google Vision key before creating its provider", async () => {
    const mockDb = createMockDb({ provider: "google-vision", is_active: true, api_key_encrypted: "ciphertext" });
    mockGetDb.mockReturnValue(mockDb as never);
    mockDecrypt.mockReturnValue("google-api-key");
    const provider = {} as GoogleVisionOcrProvider;
    MockGoogleVisionOcrProvider.mockImplementation(() => provider);

    await expect(getFamilyOcrProvider("family-1")).resolves.toBe(provider);
    expect(mockDecrypt).toHaveBeenCalledWith("ciphertext");
    expect(MockGoogleVisionOcrProvider).toHaveBeenCalledWith("google-api-key");
  });

  it("returns null for an active Google Vision configuration without an encrypted key", async () => {
    const mockDb = createMockDb({ provider: "google-vision", is_active: true, api_key_encrypted: null });
    mockGetDb.mockReturnValue(mockDb as never);

    await expect(getFamilyOcrProvider("family-1")).resolves.toBeNull();
    expect(mockDecrypt).not.toHaveBeenCalled();
  });

  it("rejects an unknown stored provider without falling back", async () => {
    const mockDb = createMockDb({ provider: "unknown", is_active: true, api_key_encrypted: null });
    mockGetDb.mockReturnValue(mockDb as never);

    await expect(getFamilyOcrProvider("family-1")).rejects.toThrow("Unsupported OCR provider");
    expect(MockTesseractOcrProvider).not.toHaveBeenCalled();
  });
});
