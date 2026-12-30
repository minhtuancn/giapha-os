import "server-only";
import bcrypt from "bcryptjs";
import { getDb } from "@/lib/db";
import { hashRefreshToken } from "@/lib/auth/refresh-tokens";
import { revokeAllTokens } from "@/lib/auth/revocation";

export const BCRYPT_ROUNDS = 12;

export const isStrongPassword = (value: unknown): value is string =>
  typeof value === "string" && value.length >= 8 && value.length <= 200 && /[A-Z]/.test(value) && /[0-9]/.test(value) && /[^A-Za-z0-9]/.test(value);

/** An account made by Google or Facebook has none until its owner chooses one. */
export async function hasPassword(userId: string): Promise<boolean> {
  const { data } = await getDb().from("auth_users").select("has_password").eq("id", userId).maybeSingle();
  return data?.has_password !== false;
}

/**
 * Changes the password of the signed-in person, who proves it with the old one.
 * Every other device is signed out; the one with `keepRefreshToken` stays.
 */
export async function changePassword(userId: string, current: unknown, next: string, keepRefreshToken: unknown): Promise<"changed" | "wrong_password"> {
  const db = getDb();
  const { data: user } = await db.from("auth_users").select("password_hash, has_password").eq("id", userId).maybeSingle();
  if (!user) return "wrong_password";
  if (user.has_password !== false && !(typeof current === "string" && (await bcrypt.compare(current, user.password_hash)))) return "wrong_password";

  const password_hash = await bcrypt.hash(next, BCRYPT_ROUNDS);
  const kept = typeof keepRefreshToken === "string" ? hashRefreshToken(keepRefreshToken) : "";
  await db.transaction(async (tx) => {
    for (const { error } of [
      await tx.from("auth_users").update({ password_hash, has_password: true }).eq("id", userId).execute(),
      await tx.from("auth_sessions").delete().eq("user_id", userId).neq("refresh_token_hash", kept).execute(),
      await tx.from("refresh_tokens").update({ revoked_at: new Date().toISOString() }).eq("user_id", userId).neq("token_hash", kept).eq("revoked_at", null).execute(),
    ]) if (error) throw new Error(error);
  });
  await revokeAllTokens(userId);
  return "changed";
}
