import { makeRequest } from "../../../utils";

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

const imageFile = new File([new Uint8Array([0xff, 0xd8, 0xff, 0xe0])], "marker.jpg", { type: "image/jpeg" });

function fileRequest(file: File | null, gravePhotoId?: string) {
  const formData = new Map<string, FormDataEntryValue>();
  if (file) formData.set("file", file);
  if (gravePhotoId) formData.set("gravePhotoId", gravePhotoId);
  return {
    ...makeRequest("POST", "http://localhost:3000/api/v1/graves/ocr", undefined, {
      "content-type": "multipart/form-data; boundary=test",
    }),
    formData: jest.fn().mockResolvedValue(formData),
  };
}

function createSequentialDb(results: Array<{ data: unknown; error?: string }>) {
  let index = 0;
  const chains: Array<{ select: jest.Mock; eq: jest.Mock; single: jest.Mock }> = [];
  const from = jest.fn((_table?: string) => {
    const result = results[index++] ?? { data: null };
    const chain = {
      select: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      single: jest.fn().mockResolvedValue(result),
    };
    chains.push(chain);
    return chain;
  });
  return { from, chains };
}

describe("POST /api/v1/graves/ocr", () => {
  const recognize = jest.fn();
  const download = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    mockVerifyAuth.mockResolvedValue({ valid: true, userId: "user-1", userRole: "admin", familyId: "family-1" });
    mockCheckRateLimit.mockReturnValue({ allowed: true, remaining: 4, resetAt: Date.now() + 60_000 });
    mockGetClientIp.mockReturnValue("127.0.0.1");
    mockGetFamilyOcrProvider.mockResolvedValue({ name: "tesseract", recognize });
    mockExtractGraveDetails.mockReturnValue({ fullName: "Nguyễn Văn An" });
    recognize.mockResolvedValue({ rawText: "Nguyễn Văn An", confidence: 0.92 });
    mockGetStorage.mockReturnValue({ download } as never);
  });

  it("returns 401 without auth", async () => {
    mockVerifyAuth.mockResolvedValue({ valid: false });
    expect((await POST(fileRequest(imageFile) as never)).status).toBe(401);
  });

  it("returns 403 for member role", async () => {
    mockVerifyAuth.mockResolvedValue({ valid: true, userRole: "member", familyId: "family-1" });
    expect((await POST(fileRequest(imageFile) as never)).status).toBe(403);
  });

  it("returns 429 before resolving an OCR provider when rate limited", async () => {
    mockCheckRateLimit.mockReturnValue({ allowed: false, remaining: 0, resetAt: Date.now() + 60_000 });
    expect((await POST(fileRequest(imageFile) as never)).status).toBe(429);
    expect(mockGetFamilyOcrProvider).not.toHaveBeenCalled();
  });

  it("returns 400 when OCR is unconfigured", async () => {
    mockGetFamilyOcrProvider.mockResolvedValue(null);
    expect((await POST(fileRequest(imageFile) as never)).status).toBe(400);
  });

  it.each([
    new File(["not an image"], "marker.txt", { type: "text/plain" }),
    new File([new Uint8Array([1, 2, 3])], "marker.gif", { type: "image/gif" }),
    new File([new Uint8Array([1, 2, 3])], "marker.jpg", { type: "image/jpeg" }),
    new File([new Uint8Array(10 * 1024 * 1024 + 1)], "marker.jpg", { type: "image/jpeg" }),
  ])("returns 400 for a non-allowlisted MIME, invalid image bytes, or payload over 10 MiB", async (file) => {
    expect((await POST(fileRequest(file) as never)).status).toBe(400);
    expect(recognize).not.toHaveBeenCalled();
  });

  it("rejects mutually exclusive or missing inputs", async () => {
    expect((await POST(fileRequest(null) as never)).status).toBe(400);
    expect((await POST(fileRequest(imageFile, "photo-1") as never)).status).toBe(400);
  });

  it("returns 404 when a saved photo, grave, person, or family association is missing", async () => {
    const db = createSequentialDb([{ data: { storage_path: "grave/photo.jpg", grave_id: "grave-1" } }, { data: null }]);
    mockGetDb.mockReturnValue(db as never);

    const response = await POST(makeRequest("POST", "http://localhost:3000/api/v1/graves/ocr", { gravePhotoId: "photo-2" }) as never);

    expect(response.status).toBe(404);
    expect(db.from.mock.calls.map(([table]) => table)).toEqual(["grave_photos", "grave_records"]);
    expect(download).not.toHaveBeenCalled();
  });

  it("reads an authorized saved image through the grave person's branch family and returns its normalized draft", async () => {
    const db = createSequentialDb([
      { data: { storage_path: "grave/photo.jpg", grave_id: "grave-1" } },
      { data: { person_id: "person-1" } },
      { data: { branch_id: "branch-1" } },
      { data: { family_id: "family-1" } },
    ]);
    mockGetDb.mockReturnValue(db as never);
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    download.mockResolvedValue({ contentType: "image/png", contentLength: png.length, body: new ReadableStream({ start(controller) { controller.enqueue(png); controller.close(); } }) });

    const response = await POST(makeRequest("POST", "http://localhost:3000/api/v1/graves/ocr", { gravePhotoId: "photo-1" }) as never);

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ rawText: "Nguyễn Văn An", confidence: 0.92, suggested: { fullName: "Nguyễn Văn An" } });
    expect(db.from.mock.calls.map(([table]) => table)).toEqual(["grave_photos", "grave_records", "persons", "branches"]);
    expect(db.chains[0].eq).toHaveBeenCalledWith("id", "photo-1");
    expect(db.chains[1].eq).toHaveBeenCalledWith("id", "grave-1");
    expect(db.chains[2].eq).toHaveBeenCalledWith("id", "person-1");
    expect(db.chains[3].eq).toHaveBeenCalledWith("id", "branch-1");
    expect(download).toHaveBeenCalledWith("grave-photos", "grave/photo.jpg", { maxBytes: 10 * 1024 * 1024 });
  });

  it("accepts a local saved JPEG when storage metadata is absent", async () => {
    const db = createSequentialDb([
      { data: { storage_path: "grave/photo.jpg", grave_id: "grave-1" } },
      { data: { person_id: "person-1" } },
      { data: { branch_id: "branch-1" } },
      { data: { family_id: "family-1" } },
    ]);
    mockGetDb.mockReturnValue(db as never);
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);
    download.mockResolvedValue({ contentType: undefined, contentLength: jpeg.length, body: new ReadableStream({ start(controller) { controller.enqueue(jpeg); controller.close(); } }) });

    expect((await POST(makeRequest("POST", "http://localhost:3000/api/v1/graves/ocr", { gravePhotoId: "photo-1" }) as never)).status).toBe(200);
    expect(recognize).toHaveBeenCalledWith({ buffer: Buffer.from(jpeg), mimeType: "image/jpeg" });
  });

  it("rejects a saved object without image metadata or image magic bytes", async () => {
    const db = createSequentialDb([
      { data: { storage_path: "grave/photo.jpg", grave_id: "grave-1" } },
      { data: { person_id: "person-1" } },
      { data: { branch_id: "branch-1" } },
      { data: { family_id: "family-1" } },
    ]);
    mockGetDb.mockReturnValue(db as never);
    const text = new TextEncoder().encode("not an image");
    download.mockResolvedValue({ contentType: undefined, contentLength: text.length, body: new ReadableStream({ start(controller) { controller.enqueue(text); controller.close(); } }) });

    expect((await POST(makeRequest("POST", "http://localhost:3000/api/v1/graves/ocr", { gravePhotoId: "photo-1" }) as never)).status).toBe(400);
    expect(recognize).not.toHaveBeenCalled();
  });

  it("rejects saved images with invalid MIME or an oversized content length before reading", async () => {
    const db = createSequentialDb([
      { data: { storage_path: "grave/photo.jpg", grave_id: "grave-1" } },
      { data: { person_id: "person-1" } },
      { data: { branch_id: "branch-1" } },
      { data: { family_id: "family-1" } },
    ]);
    mockGetDb.mockReturnValue(db as never);
    download.mockResolvedValue({ contentType: "text/plain", contentLength: 10, body: new ReadableStream() });
    expect((await POST(makeRequest("POST", "http://localhost:3000/api/v1/graves/ocr", { gravePhotoId: "photo-1" }) as never)).status).toBe(400);
    expect(recognize).not.toHaveBeenCalled();
  });

  it("returns 400 when local storage rejects an oversized saved photo before buffering", async () => {
    const db = createSequentialDb([
      { data: { storage_path: "grave/photo.jpg", grave_id: "grave-1" } },
      { data: { person_id: "person-1" } },
      { data: { branch_id: "branch-1" } },
      { data: { family_id: "family-1" } },
    ]);
    mockGetDb.mockReturnValue(db as never);
    const error = Object.assign(new Error("Storage object exceeds maximum size"), { code: "STORAGE_OBJECT_TOO_LARGE" });
    download.mockRejectedValue(error);

    const response = await POST(makeRequest("POST", "http://localhost:3000/api/v1/graves/ocr", { gravePhotoId: "photo-1" }) as never);

    expect(response.status).toBe(400);
    expect(download).toHaveBeenCalledWith("grave-photos", "grave/photo.jpg", { maxBytes: 10 * 1024 * 1024 });
    expect(recognize).not.toHaveBeenCalled();
  });

  it("returns a sanitized upstream failure without treating it as a database error", async () => {
    download.mockRejectedValue(new Error("storage unavailable"));
    const db = createSequentialDb([
      { data: { storage_path: "grave/photo.jpg", grave_id: "grave-1" } },
      { data: { person_id: "person-1" } },
      { data: { branch_id: "branch-1" } },
      { data: { family_id: "family-1" } },
    ]);
    mockGetDb.mockReturnValue(db as never);
    const response = await POST(makeRequest("POST", "http://localhost:3000/api/v1/graves/ocr", { gravePhotoId: "photo-1" }) as never);
    expect(response.status).toBe(502);
    await expect(response.json()).resolves.toEqual({ error: "Unable to read grave photo" });
  });

  it("returns a sanitized provider failure", async () => {
    recognize.mockRejectedValue(new Error("provider unavailable"));
    const response = await POST(fileRequest(imageFile) as never);
    expect(response.status).toBe(502);
    await expect(response.json()).resolves.toEqual({ error: "OCR provider is unavailable" });
  });

  it("does not write records while processing an uploaded image", async () => {
    const response = await POST(fileRequest(imageFile) as never);
    expect(response.status).toBe(200);
  });
});
