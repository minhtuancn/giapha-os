export interface StorageDownload {
  body: ReadableStream<Uint8Array>;
  contentType?: string;
  contentLength?: number;
}

export interface StorageDownloadOptions {
  maxBytes?: number;
}

export class StorageObjectTooLargeError extends Error {
  code = "STORAGE_OBJECT_TOO_LARGE" as const;

  constructor() {
    super("Storage object exceeds maximum size");
  }
}

export interface StorageProvider {
  upload(
    bucket: string,
    path: string,
    file: File | Buffer
  ): Promise<{ url?: string; error?: string }>;
  download(bucket: string, path: string, options?: StorageDownloadOptions): Promise<StorageDownload>;
  delete(bucket: string, paths: string[]): Promise<{ error?: string }>;
  getPublicUrl(bucket: string, path: string): string;
}
