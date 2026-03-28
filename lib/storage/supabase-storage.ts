import type { StorageProvider } from "./types";
import { createApiSupabaseClient } from "@/utils/supabase/api";

export class SupabaseStorageProvider implements StorageProvider {
  private client;

  constructor() {
    this.client = createApiSupabaseClient();
  }

  async upload(
    bucket: string,
    path: string,
    file: File | Buffer
  ): Promise<{ url?: string; error?: string }> {
    const { data, error } = await this.client.storage
      .from(bucket)
      .upload(path, file, { upsert: true });
    if (error) return { error: error.message };
    const url = this.getPublicUrl(bucket, data.path);
    return { url };
  }

  async delete(
    bucket: string,
    paths: string[]
  ): Promise<{ error?: string }> {
    const { error } = await this.client.storage.from(bucket).remove(paths);
    return { error: error?.message };
  }

  getPublicUrl(bucket: string, path: string): string {
    const { data } = this.client.storage.from(bucket).getPublicUrl(path);
    return data.publicUrl;
  }
}
