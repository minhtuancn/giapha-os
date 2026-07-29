import { getDb } from "@/lib/db";
import type { SocialLoginConfig } from "@/types";

const ALGORITHM = "aes-256-gcm";
const KEY_LENGTH = 32;

function getEncryptionKey(): Promise<CryptoKey> {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("JWT_SECRET must be at least 32 characters for social login encryption");
  }
  const encoder = new TextEncoder();
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(secret).buffer.slice(0, KEY_LENGTH),
    { name: ALGORITHM },
    false,
    ["encrypt", "decrypt"],
  );
}

export async function encryptValue(plaintext: string): Promise<string> {
  const key = await getEncryptionKey();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoder = new TextEncoder();
  const encrypted = await crypto.subtle.encrypt(
    { name: ALGORITHM, iv },
    key,
    encoder.encode(plaintext),
  );
  const ciphertext = new Uint8Array(encrypted.slice(0, -16));
  const authTag = new Uint8Array(encrypted.slice(-16));
  const ivBase64 = Buffer.from(iv).toString("base64");
  const authBase64 = Buffer.from(authTag).toString("base64");
  const cipherBase64 = Buffer.from(ciphertext).toString("base64");
  return `${ivBase64}:${authBase64}:${cipherBase64}`;
}

export async function decryptValue(encrypted: string): Promise<string> {
  const key = await getEncryptionKey();
  const parts = encrypted.split(":");
  if (parts.length !== 3) throw new Error("Invalid encrypted format");
  const iv = Buffer.from(parts[0], "base64");
  const authTag = Buffer.from(parts[1], "base64");
  const ciphertext = Buffer.from(parts[2], "base64");
  const combined = new Uint8Array([...ciphertext, ...authTag]);
  const decrypted = await crypto.subtle.decrypt(
    { name: ALGORITHM, iv },
    key,
    combined,
  );
  return new TextDecoder().decode(decrypted);
}

const SETTINGS_KEY = "social_login";

export async function getSocialSettingsFromDb(): Promise<SocialLoginConfig | null> {
  const db = getDb();
  const { data } = await db
    .from("system_settings")
    .select("value")
    .eq("key", SETTINGS_KEY)
    .maybeSingle();
  if (!data?.value) return null;
  return data.value as unknown as SocialLoginConfig;
}

export async function saveSocialSettingsToDb(config: SocialLoginConfig): Promise<void> {
  const db = getDb();
  await db
    .from("system_settings")
    .upsert({ key: SETTINGS_KEY, value: config as any }, { onConflict: "key" })
    .execute();
}
