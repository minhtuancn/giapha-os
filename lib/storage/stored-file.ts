import type { StorageProvider } from "./types";

/** Every bucket the app writes to; also created by the MinIO setup container. */
export const BUCKETS = ["avatars", "photos", "grave-photos", "gallery"] as const;

export interface StoredFile {
  bucket: string;
  path: string;
}

const SAFE_PATH = /^(?!.*(?:^|\/)\.\.?(?:\/|$))[\w][\w .()@+-]*(?:\/[\w][\w .()@+-]*)*$/;

export function isSafeFile(file: StoredFile): boolean {
  return (BUCKETS as readonly string[]).includes(file.bucket) && file.path.length < 500 && SAFE_PATH.test(file.path);
}

/**
 * Rows keep the public URL of a file; storage calls need its bucket and path.
 * Returns undefined for a file this server does not store, such as a Google avatar.
 */
export function findStoredFile(storage: StorageProvider, value: unknown): StoredFile | undefined {
  if (typeof value !== "string" || !value) return undefined;
  for (const bucket of BUCKETS) {
    const prefix = storage.getPublicUrl(bucket, "");
    if (value.startsWith(prefix)) return { bucket, path: value.slice(prefix.length) };
  }
  return undefined;
}

/** Bucket path of a row's file; rows from old versions hold the bare path. */
export function storedPath(storage: StorageProvider, value: string): string {
  return findStoredFile(storage, value)?.path ?? value;
}
