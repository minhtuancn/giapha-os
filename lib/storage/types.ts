export interface StorageProvider {
  upload(
    bucket: string,
    path: string,
    file: File | Buffer
  ): Promise<{ url?: string; error?: string }>;
  delete(bucket: string, paths: string[]): Promise<{ error?: string }>;
  getPublicUrl(bucket: string, path: string): string;
}
