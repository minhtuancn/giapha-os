import { LocalStorageProvider } from "./local-storage";
import { MinioStorageProvider } from "./minio";

let cached: any = null;

export function getStorage() {
  if (cached) return cached;
  const provider = process.env.STORAGE_PROVIDER || "local";
  switch (provider) {
    case "minio": {
      const { MinioStorageProvider } = require("./minio");
      cached = new MinioStorageProvider();
      return cached;
    }
    case "local":
    default: {
      const { LocalStorageProvider } = require("./local-storage");
      cached = new LocalStorageProvider();
      return cached;
    }
  }
}

export function resetStorage(): void {
  cached = null;
}
