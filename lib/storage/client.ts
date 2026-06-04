"use client";

import type { StorageProvider } from "./types";
import { getDb } from "@/lib/db";

export class ClientStorageProvider implements StorageProvider {
  async upload(
    bucket: string,
    path: string,
    file: File | Buffer
  ): Promise<{ url?: string; error?: string }> {
    // Convert to base64 upload using the Prisma/DB layer
    // Placeholder: actual implementation uses direct API access
    return { error: "Client upload not yet supported with Prisma adapter" };
  }

  async delete(
    bucket: string,
    paths: string[]
  ): Promise<{ error?: string }> {
    return { error: "Client delete not yet supported with Prisma adapter" };
  }

  getPublicUrl(bucket: string, path: string): string {
    // Fall back to direct file path when using local storage
    return `/${bucket}/${path}`;
  }
}

let clientStorage: StorageProvider | null = null;

export function getClientStorage(): StorageProvider {
  if (!clientStorage) {
    clientStorage = new ClientStorageProvider();
  }
  return clientStorage;
}
