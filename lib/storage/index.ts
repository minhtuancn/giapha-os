import type { StorageProvider } from "./types";

let cachedProvider: StorageProvider | null = null;

export function getStorage(): StorageProvider {
  if (cachedProvider) return cachedProvider;
  const provider = process.env.STORAGE_PROVIDER || "supabase";
  switch (provider) {
    case "supabase": {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { SupabaseStorageProvider } = require("./supabase-storage");
      cachedProvider = new SupabaseStorageProvider();
      return cachedProvider!;
    }
    case "local": {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { LocalStorageProvider } = require("./local-storage");
      cachedProvider = new LocalStorageProvider();
      return cachedProvider!;
    }
    case 'minio': {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { MinioStorageProvider } = require('./minio')
      cachedProvider = new MinioStorageProvider()
      return cachedProvider!
    }
    default:
      throw new Error(`Unknown STORAGE_PROVIDER: ${provider}`);
  }
}

export function resetStorage(): void {
  cachedProvider = null;
}
