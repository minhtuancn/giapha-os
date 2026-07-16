"use client";

import type { StorageProvider } from "./types";

export class ClientStorageProvider implements StorageProvider {
  async upload(
    _bucket: string,
    _path: string,
    _file: File | Buffer
  ): Promise<{ url?: string; error?: string }> {
    // Convert to base64 upload using the Prisma/DB layer
    // Placeholder: actual implementation uses direct API access
    return { error: "Client upload not yet supported with Prisma adapter" };
  }

  async download(_bucket: string, _path: string): Promise<never> {
    throw new Error("Client storage download is not supported");
  }

  async delete(
    _bucket: string,
    _paths: string[]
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
