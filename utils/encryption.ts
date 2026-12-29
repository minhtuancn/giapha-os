/**
 * AES-256-GCM encryption helpers for at-rest secrets (AI API keys).
 *
 * Key is derived from AI_CONFIG_SECRET (fallback JWT_SECRET) via scrypt.
 * Cipher format: base64( iv(12 bytes) | authTag(16 bytes) | ciphertext )
 */

import crypto from "crypto";

const ALGO = "aes-256-gcm";
const IV_LEN = 12;
const TAG_LEN = 16;
const SALT = "giapha-os-ai-config-v1";

function getSecret(): string {
  const secret = process.env.AI_CONFIG_SECRET || process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("AI_CONFIG_SECRET (or JWT_SECRET) is not set");
  }
  return secret;
}

function getKey(): Buffer {
  return crypto.scryptSync(getSecret(), SALT, 32);
}

/** Encrypt a plaintext string → base64 cipher string. */
export function encrypt(plain: string): string {
  const key = getKey();
  const iv = crypto.randomBytes(IV_LEN);
  const cipher = crypto.createCipheriv(ALGO, key, iv);
  const encrypted = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, encrypted]).toString("base64");
}

/** Decrypt a base64 cipher string → plaintext. */
export function decrypt(cipherB64: string): string {
  const key = getKey();
  const buf = Buffer.from(cipherB64, "base64");
  const iv = buf.subarray(0, IV_LEN);
  const tag = buf.subarray(IV_LEN, IV_LEN + TAG_LEN);
  const encrypted = buf.subarray(IV_LEN + TAG_LEN);
  const decipher = crypto.createDecipheriv(ALGO, key, iv);
  decipher.setAuthTag(tag);
  const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
  return decrypted.toString("utf8");
}

const SEALED = "enc:";

/** For a column that may still hold secrets from before they were encrypted. */
export const seal = (plain: string): string => SEALED + encrypt(plain);

/** Empty when the server's own secret has changed since. */
export function unseal(stored: string | null | undefined): string {
  if (!stored?.startsWith(SEALED)) return stored ?? "";
  try {
    return decrypt(stored.slice(SEALED.length));
  } catch {
    console.error("[secrets] A saved secret cannot be read: the server's own secret has changed. Enter it again.");
    return "";
  }
}

/** Extract last 4 chars of a key for display hint. */
export function keyHint(apiKey: string): string {
  const trimmed = apiKey.trim();
  if (trimmed.length <= 4) return "...." + trimmed;
  return "...." + trimmed.slice(-4);
}
