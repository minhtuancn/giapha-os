import type { StorageProvider } from "@/lib/storage/types";
import { getStorage, resetStorage } from "@/lib/storage";

describe("StorageProvider types", () => {
  test("interface has upload, delete, getPublicUrl", () => {
    const mock: StorageProvider = {
      upload: async () => ({ url: "" }),
      delete: async () => ({}),
      getPublicUrl: () => "",
    };
    expect(mock.upload).toBeDefined();
    expect(mock.delete).toBeDefined();
    expect(mock.getPublicUrl).toBeDefined();
  });
});

jest.mock("@/utils/supabase/api", () => ({
  createApiSupabaseClient: jest.fn(() => ({
    storage: {
      from: jest.fn(() => ({
        upload: jest.fn(() =>
          Promise.resolve({ data: { path: "a/b.jpg" }, error: null })
        ),
        remove: jest.fn(() => Promise.resolve({ error: null })),
        getPublicUrl: jest.fn(() => ({
          data: { publicUrl: "https://example.com/a/b.jpg" },
        })),
      })),
    },
  })),
}));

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

  test("returns SupabaseStorageProvider by default", () => {
    delete process.env.STORAGE_PROVIDER;
    const storage = getStorage();
    expect(storage.constructor.name).toBe("SupabaseStorageProvider");
  });

  test("throws for unknown STORAGE_PROVIDER", () => {
    process.env.STORAGE_PROVIDER = "unknown";
    expect(() => getStorage()).toThrow("Unknown STORAGE_PROVIDER: unknown");
  });
});

describe("SupabaseStorageProvider", () => {
  beforeEach(() => {
    resetStorage();
    delete process.env.STORAGE_PROVIDER;
  });

  test("upload delegates to supabase storage", async () => {
    const storage = getStorage();
    const result = await storage.upload(
      "avatars",
      "user1/photo.jpg",
      Buffer.from("fake")
    );
    expect(result.url).toBeDefined();
    expect(result.error).toBeUndefined();
  });

  test("getPublicUrl returns URL string", () => {
    const storage = getStorage();
    const url = storage.getPublicUrl("avatars", "user1/photo.jpg");
    expect(typeof url).toBe("string");
    expect(url).toContain("example.com");
  });
});
