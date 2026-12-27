import { createHash, randomBytes } from "node:crypto";
import { getDb } from "@/lib/db";

// A refresh token is 256 random bits, so a plain SHA-256 is safe to store and
// can be looked up through the index. bcrypt is for passwords people choose.

export const REFRESH_TOKEN_DAYS = 30;

interface Device {
  ip?: string;
  userAgent?: string;
}

export function hashRefreshToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

const expiry = () => new Date(Date.now() + REFRESH_TOKEN_DAYS * 24 * 60 * 60 * 1000).toISOString();

async function store(userId: string, { ip, userAgent }: Device): Promise<{ token: string; hash: string; expiresAt: string } | null> {
  const token = randomBytes(32).toString("hex");
  const hash = hashRefreshToken(token);
  const expiresAt = expiry();
  const { error } = await getDb()
    .from("refresh_tokens")
    .insert({ user_id: userId, token_hash: hash, ip_address: ip ?? null, user_agent: userAgent ?? null, expires_at: expiresAt })
    .execute();
  return error ? null : { token, hash, expiresAt };
}

/** Signs a device in: its refresh token, and its line in the list of sessions. */
export async function startSession(userId: string, device: Device = {}): Promise<string> {
  const stored = await store(userId, device);
  if (!stored) throw new Error("Unable to store the refresh token");
  await getDb()
    .from("auth_sessions")
    .insert({
      user_id: userId,
      refresh_token_hash: stored.hash,
      device_name: device.userAgent ?? null,
      ip_address: device.ip ?? null,
      last_active_at: new Date().toISOString(),
      expires_at: stored.expiresAt,
    })
    .execute();
  return stored.token;
}

/** The live token, or null when it is unknown, expired or revoked. */
export async function findRefreshToken(token: string): Promise<{ id: string; user_id: string; token_hash: string } | null> {
  const { data } = await getDb()
    .from("refresh_tokens")
    .select("id, user_id, token_hash")
    .eq("token_hash", hashRefreshToken(token))
    .is("revoked_at", null)
    .gt("expires_at", new Date().toISOString())
    .maybeSingle();
  return data ?? null;
}

/** Replaces a token by a new one; the session of the device goes on with it. */
export async function rotateRefreshToken(old: { id: string; user_id: string; token_hash: string }, device: Device = {}): Promise<string | null> {
  const db = getDb();
  const { error } = await db.from("refresh_tokens").update({ revoked_at: new Date().toISOString() }).eq("id", old.id).execute();
  if (error) return null;
  const stored = await store(old.user_id, device);
  if (!stored) return null;
  await db
    .from("auth_sessions")
    .update({ refresh_token_hash: stored.hash, last_active_at: new Date().toISOString(), expires_at: stored.expiresAt })
    .eq("refresh_token_hash", old.token_hash)
    .execute();
  return stored.token;
}

/** Signs one device out: it cannot renew its access token any more. */
export async function endSession(tokenHash: string): Promise<void> {
  const db = getDb();
  await db.from("refresh_tokens").update({ revoked_at: new Date().toISOString() }).eq("token_hash", tokenHash).execute();
  await db.from("auth_sessions").delete().eq("refresh_token_hash", tokenHash).execute();
}
