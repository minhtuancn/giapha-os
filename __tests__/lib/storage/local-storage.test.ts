import { LocalStorageProvider } from "@/lib/storage/local-storage";
import fs from "fs/promises";
import path from "path";

jest.mock("fs/promises");

const mockFs = fs as jest.Mocked<typeof fs>;

describe("LocalStorageProvider", () => {
  let storage: LocalStorageProvider;

  beforeEach(() => {
    jest.clearAllMocks();
    storage = new LocalStorageProvider();
    mockFs.mkdir.mockResolvedValue(undefined);
    mockFs.writeFile.mockResolvedValue(undefined);
    mockFs.unlink.mockResolvedValue(undefined);
  });

  test("upload creates directory and writes file", async () => {
    const result = await storage.upload(
      "avatars",
      "user1/photo.jpg",
      Buffer.from("data")
    );
    expect(mockFs.mkdir).toHaveBeenCalledWith(
      expect.stringContaining(
        path.join("public", "uploads", "avatars", "user1")
      ),
      { recursive: true }
    );
    expect(mockFs.writeFile).toHaveBeenCalled();
    expect(result.url).toBe("/uploads/avatars/user1/photo.jpg");
  });

  test("upload returns error on failure", async () => {
    mockFs.mkdir.mockRejectedValue(new Error("Permission denied"));
    const result = await storage.upload(
      "avatars",
      "test.jpg",
      Buffer.from("data")
    );
    expect(result.error).toBe("Permission denied");
  });

  test("rejects an oversized download before reading its contents", async () => {
    mockFs.stat.mockResolvedValue({ size: 10 * 1024 * 1024 + 1 } as never);

    await expect(storage.download("grave-photos", "grave/photo.jpg", { maxBytes: 10 * 1024 * 1024 })).rejects.toMatchObject({
      code: "STORAGE_OBJECT_TOO_LARGE",
    });

    expect(mockFs.readFile).not.toHaveBeenCalled();
  });

  test("delete removes files", async () => {
    const result = await storage.delete("avatars", ["a.jpg", "b.jpg"]);
    expect(mockFs.unlink).toHaveBeenCalledTimes(2);
    expect(result.error).toBeUndefined();
  });

  test("getPublicUrl returns relative path", () => {
    const url = storage.getPublicUrl("avatars", "user1/photo.jpg");
    expect(url).toBe("/uploads/avatars/user1/photo.jpg");
  });
});
