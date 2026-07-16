import { makeMockDb, makeRequest } from "../../../utils";

jest.mock("@/utils/api/auth", () => ({ verifyAuth: jest.fn() }));
jest.mock("@/lib/db", () => ({ getDb: jest.fn() }));
jest.mock("@/lib/storage", () => ({ getStorage: jest.fn() }));
jest.mock("@/lib/ocr/getOcrProvider", () => ({ getFamilyOcrProvider: jest.fn() }));
jest.mock("@/lib/ocr/extractGraveDetails", () => ({ extractGraveDetails: jest.fn() }));
jest.mock("@/utils/api/rateLimit", () => ({ checkRateLimit: jest.fn(), getClientIp: jest.fn() }));
jest.mock("@/utils/api/cors", () => ({ getCorsHeaders: jest.fn(() => ({})) }));

import { getDb } from "@/lib/db";
import { getStorage } from "@/lib/storage";
import { getFamilyOcrProvider } from "@/lib/ocr/getOcrProvider";
import { extractGraveDetails } from "@/lib/ocr/extractGraveDetails";
import { checkRateLimit, getClientIp } from "@/utils/api/rateLimit";
import { verifyAuth } from "@/utils/api/auth";
import { POST } from "@/app/api/v1/graves/ocr/route";

const mockVerifyAuth = verifyAuth as jest.MockedFunction<typeof verifyAuth>;
const mockGetDb = getDb as jest.MockedFunction<typeof getDb>;
const mockGetStorage = getStorage as jest.MockedFunction<typeof getStorage>;
const mockGetFamilyOcrProvider = getFamilyOcrProvider as jest.MockedFunction<typeof getFamilyOcrProvider>;
const mockExtractGraveDetails = extractGraveDetails as jest.MockedFunction<typeof extractGraveDetails>;
const mockCheckRateLimit = checkRateLimit as jest.MockedFunction<typeof checkRateLimit>;
const mockGetClientIp = getClientIp as jest.MockedFunction<typeof getClientIp>;

const imageFile = new File([new Uint8Array([1, 2, 3])], "marker.jpg", { type: "image/jpeg" });

function fileRequest(file: File | null) {
  return {
    ...makeRequest(
      "POST",
      "http://localhost:3000/api/v1/graves/ocr",
      undefined,
      { "content-type": "multipart/form-data; boundary=test" },
    ),
    formData: jest.fn().mockResolvedValue(new Map(file ? [["file", file]] : [])),
  };
}

describe("POST /api/v1/graves/ocr", () => {
  let mockDb: ReturnType<typeof makeMockDb>;
  const recognize = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    mockDb = makeMockDb();
    mockGetDb.mockReturnValue(mockDb as never);
    mockVerifyAuth.mockResolvedValue({ valid: true, userId: "user-1", userRole: "admin", familyId: "family-1" });
    mockCheckRateLimit.mockReturnValue({ allowed: true, remaining: 4, resetAt: Date.now() + 60_000 });
    mockGetClientIp.mockReturnValue("127.0.0.1");
    mockGetFamilyOcrProvider.mockResolvedValue({ name: "tesseract", recognize });
    mockExtractGraveDetails.mockReturnValue({ fullName: "Nguyễn Văn An" });
    recognize.mockResolvedValue({ rawText: "Nguyễn Văn An", confidence: 0.92 });
    mockGetStorage.mockReturnValue({ getPublicUrl: jest.fn() } as never);
  });

  it("returns 401 without auth", async () => {
    mockVerifyAuth.mockResolvedValue({ valid: false });

    expect((await POST(fileRequest(imageFile) as never)).status).toBe(401);
  });

  it("returns 403 for member role", async () => {
    mockVerifyAuth.mockResolvedValue({ valid: true, userRole: "member", familyId: "family-1" });

    expect((await POST(fileRequest(imageFile) as never)).status).toBe(403);
  });

  it("returns 400 when OCR is unconfigured", async () => {
    mockGetFamilyOcrProvider.mockResolvedValue(null);

    expect((await POST(fileRequest(imageFile) as never)).status).toBe(400);
  });

  it.each([
    new File(["not an image"], "marker.txt", { type: "text/plain" }),
    new File([new Uint8Array(10 * 1024 * 1024 + 1)], "marker.jpg", { type: "image/jpeg" }),
  ])("returns 400 for non-image MIME or payload over 10 MiB", async (file) => {
    expect((await POST(fileRequest(file) as never)).status).toBe(400);
    expect(recognize).not.toHaveBeenCalled();
  });

  it("returns 404 when gravePhotoId is outside caller family", async () => {
    mockDb._chain.single.mockResolvedValue({ data: null, error: null });

    const response = await POST(makeRequest("POST", "http://localhost:3000/api/v1/graves/ocr", { gravePhotoId: "photo-2" }) as never);

    expect(response.status).toBe(404);
    expect(mockDb._chain.eq).toHaveBeenCalledWith("grave_records.persons.family_id", "family-1");
  });

  it("returns normalized OCR draft without writing grave records", async () => {
    const response = await POST(fileRequest(imageFile) as never);

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      rawText: "Nguyễn Văn An",
      confidence: 0.92,
      suggested: { fullName: "Nguyễn Văn An" },
    });
    expect(mockDb.from).not.toHaveBeenCalledWith("grave_records");
    expect(mockDb._chain.update).not.toHaveBeenCalled();
  });
});
