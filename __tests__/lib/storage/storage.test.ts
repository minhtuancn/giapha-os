/**
 * Tests for storage provider selection + MinIO provider
 * Phase 2C - A6: Test Coverage
 */

// Mock fs for local-storage to avoid real writes
jest.mock("fs/promises");

// Mock MinIO S3 client
const mockSend = jest.fn().mockResolvedValue({});

jest.mock("@aws-sdk/client-s3", () => ({
  S3Client: jest.fn().mockImplementation(() => ({
    send: mockSend,
  })),
  PutObjectCommand: jest.fn().mockImplementation((input) => ({ input })),
  DeleteObjectsCommand: jest.fn().mockImplementation((input) => ({ input })),
}));

import { getStorage, resetStorage } from "@/lib/storage/index";
import { MinioStorageProvider } from "@/lib/storage/minio";

describe("storage/index.ts", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    resetStorage();
    delete process.env.STORAGE_PROVIDER;
  });

  test("returns LocalStorageProvider by default", () => {
    const storage = getStorage();
    expect(storage.constructor.name).toBe("LocalStorageProvider");
  });

  test("returns cached instance on subsequent calls", () => {
    const a = getStorage();
    const b = getStorage();
    expect(a).toBe(b);
  });

  test("returns MinioStorageProvider when STORAGE_PROVIDER=minio", () => {
    process.env.STORAGE_PROVIDER = "minio";
    const storage = getStorage();
    expect(storage.constructor.name).toBe("MinioStorageProvider");
  });

  test("falls back to local for unknown provider", () => {
    process.env.STORAGE_PROVIDER = "unknown";
    const storage = getStorage();
    expect(storage.constructor.name).toBe("LocalStorageProvider");
  });

  test("resetStorage clears cache", () => {
    const a = getStorage();
    resetStorage();
    const b = getStorage();
    expect(a).not.toBe(b);
  });
});

describe("MinioStorageProvider", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("upload sends PutObjectCommand and returns URL", async () => {
    const provider = new MinioStorageProvider();
    // Set public URL
    process.env.MINIO_PUBLIC_URL = "https://cdn.example.com/";

    const result = await provider.upload("avatars", "user1/photo.jpg", Buffer.from("data"));

    expect(mockSend).toHaveBeenCalled();
    expect(result.url).toBe("https://cdn.example.com/avatars/user1/photo.jpg");
    expect(result.error).toBeUndefined();
  });

  test("upload handles File input (Buffer conversion)", async () => {
    const provider = new MinioStorageProvider();
    const fakeFile = {
      arrayBuffer: async () => new ArrayBuffer(8),
      type: "image/png",
    } as unknown as File;

    const result = await provider.upload("photos", "x.png", fakeFile);
    expect(mockSend).toHaveBeenCalled();
    expect(result.url).toBeDefined();
  });

  test("upload returns error on failure", async () => {
    mockSend.mockRejectedValueOnce(new Error("Network error"));
    const provider = new MinioStorageProvider();

    const result = await provider.upload("avatars", "x.jpg", Buffer.from("data"));
    expect(result.error).toBe("Network error");
  });

  test("delete sends DeleteObjectsCommand", async () => {
    const provider = new MinioStorageProvider();

    const result = await provider.delete("avatars", ["a.jpg", "b.jpg"]);
    expect(mockSend).toHaveBeenCalled();
    expect(result.error).toBeUndefined();
  });

  test("delete returns error on failure", async () => {
    mockSend.mockRejectedValueOnce(new Error("Delete failed"));
    const provider = new MinioStorageProvider();

    const result = await provider.delete("avatars", ["x.jpg"]);
    expect(result.error).toBe("Delete failed");
  });

  test("getPublicUrl constructs URL from env", () => {
    const provider = new MinioStorageProvider();
    process.env.MINIO_PUBLIC_URL = "https://cdn.example.com";
    const url = provider.getPublicUrl("docs", "file.pdf");
    expect(url).toBe("https://cdn.example.com/docs/file.pdf");
  });

  test("getPublicUrl handles trailing slash in base", () => {
    const provider = new MinioStorageProvider();
    process.env.MINIO_PUBLIC_URL = "https://cdn.example.com/";
    const url = provider.getPublicUrl("docs", "file.pdf");
    expect(url).toBe("https://cdn.example.com/docs/file.pdf");
  });

  test("constructor uses env vars for endpoint", () => {
    process.env.MINIO_ENDPOINT = "minio.local";
    process.env.MINIO_PORT = "9001";
    process.env.MINIO_USE_SSL = "true";
    process.env.MINIO_ACCESS_KEY = "key";
    process.env.MINIO_SECRET_KEY = "secret";

    const provider = new MinioStorageProvider();
    // Just verify it constructs without error
    expect(provider).toBeInstanceOf(MinioStorageProvider);
  });
});
