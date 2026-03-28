"use client";

import type { StorageProvider } from "./types";
import { createClient } from "@/utils/supabase/client";

export class ClientStorageProvider implements StorageProvider {
  async upload(
    bucket: string,
    path: string,
    file: File | Buffer
  ): Promise<{ url?: string; error?: string }> {
    const supabase = createClient();
    const { data, error } = await supabase.storage
      .from(bucket)
      .upload(path, file, { upsert: true });
    if (error) return { error: error.message };
    const { data: urlData } = supabase.storage
      .from(bucket)
      .getPublicUrl(data.path);
    return { url: urlData.publicUrl };
  }

  async delete(
    bucket: string,
    paths: string[]
  ): Promise<{ error?: string }> {
    const supabase = createClient();
    const { error } = await supabase.storage.from(bucket).remove(paths);
    return { error: error?.message };
  }

  getPublicUrl(bucket: string, path: string): string {
    const supabase = createClient();
    const { data } = supabase.storage.from(bucket).getPublicUrl(path);
    return data.publicUrl;
  }
}

let clientStorage: StorageProvider | null = null;

export function getClientStorage(): StorageProvider {
  if (!clientStorage) {
    clientStorage = new ClientStorageProvider();
  }
  return clientStorage;
}
