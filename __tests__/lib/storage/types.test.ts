import type { StorageProvider } from "@/lib/storage/types";
import { getStorage, resetStorage } from "@/lib/storage";

describe("StorageProvider types", () => {
  test("interface has upload, download, delete, getPublicUrl", () => {
    const mock: StorageProvider = {
      upload: async () => ({ url: "" }),
      download: async () => ({ body: new ReadableStream() }),
      delete: async () => ({}),
      getPublicUrl: () => "",
    };
    expect(mock.upload).toBeDefined();
    expect(mock.download).toBeDefined();
    expect(mock.delete).toBeDefined();
    expect(mock.getPublicUrl).toBeDefined();
  });
});

describe("getStorage factory", () => {
  const originalEnv = process.env.STORAGE_PROVIDER;

  afterEach(() => {
    resetStorage();
    if (originalEnv === undefined) {
      delete process.env.STORAGE_PROVIDER;
    } else {
      process.env.STORAGE_PROVIDER = originalEnv;
    }
  });

  test("returns LocalStorageProvider by default", () => {
    delete process.env.STORAGE_PROVIDER;
    const storage = getStorage();
    expect(storage.constructor.name).toBe("LocalStorageProvider");
  });

  test("returns MinioStorageProvider when configured", () => {
    process.env.STORAGE_PROVIDER = "minio";
    const storage = getStorage();
    expect(storage.constructor.name).toBe("MinioStorageProvider");
  });
});
