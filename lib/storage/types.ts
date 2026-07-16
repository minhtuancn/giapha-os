export interface StorageDownload {
  body: ReadableStream<Uint8Array>;
  contentType?: string;
  contentLength?: number;
}

export interface StorageProvider {
  upload(
    bucket: string,
    path: string,
    file: File | Buffer
  ): Promise<{ url?: string; error?: string }>;
  download(bucket: string, path: string): Promise<StorageDownload>;
  delete(bucket: string, paths: string[]): Promise<{ error?: string }>;
  getPublicUrl(bucket: string, path: string): string;
}
