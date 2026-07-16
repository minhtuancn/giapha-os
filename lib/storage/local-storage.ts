import { StorageObjectTooLargeError, type StorageDownloadOptions, type StorageProvider } from "./types";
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

  async download(bucket: string, filePath: string, options?: StorageDownloadOptions) {
    const fullPath = path.resolve(UPLOAD_DIR, bucket, filePath);
    const bucketPath = path.resolve(UPLOAD_DIR, bucket);
    if (!fullPath.startsWith(`${bucketPath}${path.sep}`)) {
      throw new Error("Invalid storage path");
    }

    const stats = await fs.stat(fullPath);
    if (options?.maxBytes !== undefined && stats.size > options.maxBytes) {
      throw new StorageObjectTooLargeError();
    }

    const file = await fs.readFile(fullPath);
    return {
      body: new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(file);
          controller.close();
        },
      }),
      contentLength: stats.size,
    };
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
