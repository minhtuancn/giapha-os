import type { StorageProvider } from "./types";
import fs from "fs/promises";
import path from "path";

const UPLOAD_DIR = path.join(process.cwd(), "public", "uploads");

export class LocalStorageProvider implements StorageProvider {
  async upload(
    bucket: string,
    filePath: string,
    file: File | Buffer
  ): Promise<{ url?: string; error?: string }> {
    try {
      const fullDir = path.join(UPLOAD_DIR, bucket, path.dirname(filePath));
      await fs.mkdir(fullDir, { recursive: true });

      const fullPath = path.join(UPLOAD_DIR, bucket, filePath);
      const buffer = Buffer.isBuffer(file)
        ? file
        : Buffer.from(await (file as File).arrayBuffer());
      await fs.writeFile(fullPath, buffer);

      return { url: `/uploads/${bucket}/${filePath}` };
    } catch (err) {
      return { error: err instanceof Error ? err.message : "Upload failed" };
    }
  }

  async delete(bucket: string, paths: string[]): Promise<{ error?: string }> {
    try {
      for (const p of paths) {
        const fullPath = path.join(UPLOAD_DIR, bucket, p);
        await fs.unlink(fullPath).catch(() => {}); // ignore if not found
      }
      return {};
    } catch (err) {
      return { error: err instanceof Error ? err.message : "Delete failed" };
    }
  }

  getPublicUrl(bucket: string, filePath: string): string {
    return `/uploads/${bucket}/${filePath}`;
  }
}
