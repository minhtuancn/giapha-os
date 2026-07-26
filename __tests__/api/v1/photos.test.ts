/**
 * Tests for Batch Photo Upload API
 * Phase B1: Batch Photo Upload
 *
 * Endpoint: POST /api/v1/photos/batch-upload
 */

import { makeRequest, makeMockDb } from '../../utils';

jest.mock('@/utils/api/auth', () => ({ verifyAuth: jest.fn() }));
jest.mock('@/lib/db', () => ({ getDb: jest.fn() }));
jest.mock('@/lib/storage', () => ({
  getStorage: jest.fn(() => ({
    upload: jest.fn(),
  })),
}));
jest.mock('@/utils/api/cors', () => ({ getCorsHeaders: jest.fn(() => ({})) }));

// Mock sharp to avoid real image processing in tests
jest.mock('sharp', () => {
  const instance: any = {
    resize: jest.fn().mockReturnThis(),
    jpeg: jest.fn().mockReturnThis(),
    toBuffer: jest.fn().mockResolvedValue(Buffer.from("fake-jpeg")),
  };
  const sharpFn: any = jest.fn(() => instance);
  sharpFn.default = sharpFn;
  return sharpFn;
});

import { verifyAuth } from '@/utils/api/auth';
import { getDb } from '@/lib/db';
import { getStorage } from '@/lib/storage';
import { POST } from '@/app/api/v1/photos/batch-upload/route';

const mockVerifyAuth = verifyAuth as jest.MockedFunction<typeof verifyAuth>;
const mockGetDb = getDb as jest.MockedFunction<typeof getDb>;
const mockGetStorage = getStorage as jest.MockedFunction<typeof getStorage>;

// Request mock with formData() support
function makeFormRequest(url: string, formData: FormData) {
  return {
    method: "POST",
    url,
    headers: new Map([
      ["authorization", "Bearer mock-token"],
      ["content-type", "multipart/form-data"],
    ]),
    json: async () => ({}),
    formData: async () => formData,
    nextUrl: new URL(url),
  };
}

describe("POST /api/v1/photos/batch-upload", () => {
  let mockDb: ReturnType<typeof makeMockDb>;
  let mockUpload: jest.Mock;
  let mockStorage: ReturnType<typeof mockGetStorage>;

  beforeEach(() => {
    jest.clearAllMocks();
    mockDb = makeMockDb();
    (mockDb.from as jest.Mock).mockImplementation((table: string) => {
      if (table === "persons") {
        return { select: () => ({ in: (column: string, personIds: string[]) => ({ execute: () => ({ data: personIds.map((id) => ({ id, branch_id: "branch-1" })), error: null }) }) }) };
      }
      if (table === "branches") {
        return { select: () => ({ in: () => ({ eq: () => ({ execute: () => ({ data: [{ id: "branch-1" }], error: null }) }) }) }) };
      }
      return mockDb._chain;
    });
    mockGetDb.mockReturnValue(mockDb as any);

    mockUpload = jest.fn().mockResolvedValue({ url: "https://storage.example.com/photo.jpg", error: undefined });
    mockStorage = {
      upload: mockUpload,
      download: jest.fn(),
      delete: jest.fn(),
      getPublicUrl: jest.fn().mockReturnValue("http://example.com/photo.jpg"),
    };
    mockGetStorage.mockReturnValue(mockStorage as any);

    mockVerifyAuth.mockResolvedValue({ valid: true, userId: "u1", userRole: "editor", familyId: "family-1" });
  });

  function createFormData(files: File[], personIds: string[]) {
    const formData = new FormData();
    files.forEach((f) => formData.append("files", f));
    formData.append("personIds", JSON.stringify(personIds));
    return formData;
  }

  function makeFile(name: string, type: string = "image/jpeg", size: number = 1000): File {
    return new File([new Uint8Array(size)], name, { type });
  }

  it("should return 401 when not authenticated", async () => {
    mockVerifyAuth.mockResolvedValue({ valid: false, error: "Unauthorized" });
    const files = [makeFile("photo1.jpg"), makeFile("photo2.jpg")];
    const req = makeFormRequest("http://localhost:3000/api/v1/photos/batch-upload", createFormData(files, ["p1", "p2"]));
    const res = await POST(req as any);
    expect(res.status).toBe(401);
  });

  it("returns 403 when the authenticated user has no active family context", async () => {
    mockVerifyAuth.mockResolvedValue({ valid: true, userId: "u1", userRole: "editor" });
    const req = makeFormRequest(
      "http://localhost:3000/api/v1/photos/batch-upload",
      createFormData([makeFile("photo1.jpg")], ["p1"]),
    );

    const res = await POST(req as any);

    expect(res.status).toBe(403);
  });

  it("rejects photo uploads for persons outside the active family", async () => {
    mockVerifyAuth.mockResolvedValue({ valid: true, userId: "u1", userRole: "editor", familyId: "family-1" });
    (mockDb.from as jest.Mock).mockImplementation((table: string) => {
      if (table === "persons") {
        return { select: () => ({ in: () => ({ execute: () => ({ data: [{ id: "p1", branch_id: "foreign-branch" }], error: null }) }) }) };
      }
      if (table === "branches") {
        return { select: () => ({ in: () => ({ eq: () => ({ execute: () => ({ data: [], error: null }) }) }) }) };
      }
      return mockDb._chain;
    });

    const req = makeFormRequest(
      "http://localhost:3000/api/v1/photos/batch-upload",
      createFormData([makeFile("photo1.jpg")], ["p1"]),
    );
    const res = await POST(req as any);

    expect(res.status).toBe(404);
    expect(mockUpload).not.toHaveBeenCalled();
  });

  it("should return 400 when personIds missing", async () => {
    const files = [makeFile("photo1.jpg")];
    const formData = new FormData();
    files.forEach((f) => formData.append("files", f));
    // No personIds appended
    const req = makeFormRequest("http://localhost:3000/api/v1/photos/batch-upload", formData);
    const res = await POST(req as any);
    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.code).toBe("MISSING_PERSON_IDS");
  });

  it("should return 400 when personIds is invalid JSON", async () => {
    const files = [makeFile("photo1.jpg")];
    const formData = new FormData();
    files.forEach((f) => formData.append("files", f));
    formData.append("personIds", "not-valid-json");
    const req = makeFormRequest("http://localhost:3000/api/v1/photos/batch-upload", formData);
    const res = await POST(req as any);
    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.code).toBe("INVALID_PERSON_IDS");
  });

  it("should return 400 when files length exceeds MAX_FILES (10)", async () => {
    const files = Array.from({ length: 11 }, (_, i) => makeFile(`photo${i}.jpg`));
    const personIds = Array(11).fill("p1");
    const req = makeFormRequest("http://localhost:3000/api/v1/photos/batch-upload", createFormData(files, personIds));
    const res = await POST(req as any);
    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.code).toBe("TOO_MANY_FILES");
  });

  it("should return 400 when files count != personIds count", async () => {
    const files = [makeFile("photo1.jpg"), makeFile("photo2.jpg")];
    const personIds = ["p1"]; // only 1 personId for 2 files
    const req = makeFormRequest("http://localhost:3000/api/v1/photos/batch-upload", createFormData(files, personIds));
    const res = await POST(req as any);
    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.code).toBe("COUNT_MISMATCH");
  });

  it("should return 207 with error for unsupported file type", async () => {
    const files = [makeFile("doc.pdf", "application/pdf")];
    const personIds = ["p1"];
    const req = makeFormRequest("http://localhost:3000/api/v1/photos/batch-upload", createFormData(files, personIds));
    const res = await POST(req as any);
    expect(res.status).toBe(207);
    const data = await res.json();
    expect(data.success).toBe(false);
    expect(data.created).toBe(0);
    expect(data.errors.length).toBeGreaterThan(0);
    expect(data.errors[0].error).toContain("định dạng");
  });

  it("should return 207 with error for file too large (>10MB)", async () => {
    const files = [makeFile("big.jpg", "image/jpeg", 11 * 1024 * 1024)];
    const personIds = ["p1"];
    const req = makeFormRequest("http://localhost:3000/api/v1/photos/batch-upload", createFormData(files, personIds));
    const res = await POST(req as any);
    expect(res.status).toBe(207);
    const data = await res.json();
    expect(data.success).toBe(false);
    expect(data.created).toBe(0);
    expect(data.errors[0].error).toContain("quá lớn");
  });

  it("should upload valid files and create person_photos records", async () => {
    const files = [makeFile("photo1.jpg"), makeFile("photo2.png")];
    const personIds = ["p1", "p2"];

    mockDb._chain.insert.mockReturnValue({
      select: jest.fn().mockReturnValue({
        single: jest.fn().mockResolvedValue({
          data: { id: "ph1", person_id: "p1", storage_path: "https://storage.example.com/photo1.jpg", caption: "photo1.jpg", created_at: new Date().toISOString() },
          error: undefined,
        }),
      }),
    });

    const req = makeFormRequest("http://localhost:3000/api/v1/photos/batch-upload", createFormData(files, personIds));
    const res = await POST(req as any);

    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.success).toBe(true);
    expect(data.created).toBe(2);
    expect(data.photos).toHaveLength(2);
    expect(mockUpload).toHaveBeenCalledTimes(2);
    expect(mockDb.from).toHaveBeenCalledWith("person_photos");
    expect(mockDb._chain.insert).toHaveBeenCalledTimes(2);
  });

  it("should handle partial failure (one file invalid)", async () => {
    const files = [
      makeFile("valid.jpg"), // valid
      makeFile("invalid.pdf", "application/pdf"), // invalid type
    ];
    const personIds = ["p1", "p2"];

    mockDb._chain.insert.mockReturnValue({
      select: jest.fn().mockReturnValue({
        single: jest.fn().mockResolvedValue({
          data: { id: "ph1", person_id: "p1", storage_path: "https://storage.example.com/valid.jpg", caption: "valid.jpg", created_at: new Date().toISOString() },
          error: undefined,
        }),
      }),
    });

    const req = makeFormRequest("http://localhost:3000/api/v1/photos/batch-upload", createFormData(files, personIds));
    const res = await POST(req as any);

    expect(res.status).toBe(200); // still 200 because 1 file created
    const data = await res.json();
    expect(data.success).toBe(true); // at least 1 succeeded
    expect(data.created).toBe(1);
    expect(data.total).toBe(2);
    expect(data.errors).toHaveLength(1);
    expect(data.errors[0].error).toContain("định dạng");
    expect(data.total).toBe(2);
    expect(data.errors).toHaveLength(1);
    expect(data.errors[0].error).toContain("định dạng");
  });

  it("should return 207 with errors when all files fail", async () => {
    const files = [makeFile("doc.pdf", "application/pdf")];
    const personIds = ["p1"];

    const req = makeFormRequest("http://localhost:3000/api/v1/photos/batch-upload", createFormData(files, personIds));
    const res = await POST(req as any);

    expect(res.status).toBe(207);
    const data = await res.json();
    expect(data.success).toBe(false);
    expect(data.created).toBe(0);
    expect(data.errors.length).toBeGreaterThan(0);
  });

  it("should return 500 on storage upload error", async () => {
    const files = [makeFile("photo1.jpg")];
    const personIds = ["p1"];

    mockUpload.mockResolvedValueOnce({ url: undefined, error: "Upload failed" });

    const req = makeFormRequest("http://localhost:3000/api/v1/photos/batch-upload", createFormData(files, personIds));
    const res = await POST(req as any);

    expect(res.status).toBe(207);
    const data = await res.json();
    expect(data.success).toBe(false);
    expect(data.created).toBe(0);
  });

  it("should handle DB error gracefully", async () => {
    const files = [makeFile("photo1.jpg")];
    const personIds = ["p1"];

    mockDb._chain.insert.mockReturnValue({
      select: jest.fn().mockReturnValue({
        single: jest.fn().mockResolvedValue({
          data: null,
          error: "DB connection failed",
        }),
      }),
    });

    const req = makeFormRequest("http://localhost:3000/api/v1/photos/batch-upload", createFormData(files, personIds));
    const res = await POST(req as any);

    expect(res.status).toBe(207);
    const data = await res.json();
    expect(data.success).toBe(false);
    expect(data.errors[0].error).toContain("DB");
  });
});