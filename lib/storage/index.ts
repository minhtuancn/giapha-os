import { LocalStorageProvider } from "./local-storage";
import { MinioStorageProvider } from "./minio";
import type { StorageProvider } from "./types";

let cached: StorageProvider | null = null;

export function getStorage(): StorageProvider {
  if (cached) return cached;
  const provider = process.env.STORAGE_PROVIDER || "local";
  switch (provider) {
    case "minio":
      cached = new MinioStorageProvider();
      return cached;
    case "local":
    default:
      cached = new LocalStorageProvider();
      return cached;
  }
}

export function resetStorage(): void {
  cached = null;
}
