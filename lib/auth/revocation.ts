import { getRedis } from "@/lib/redis/client";

// Access tokens live for days and carry their own proof, so a token that must
// stop working earlier is written down here until it would have ended anyway.

const TOKEN_DAYS = 7;
const one = (userId: string, token: string) => `bl:${userId}:${token.slice(-16)}`;
const all = (userId: string) => `bl:before:${userId}`;

/** Ends one token: its device signed out. */
export async function revokeToken(userId: string, token: string, expiresAt: number): Promise<void> {
  const left = expiresAt - Math.floor(Date.now() / 1000);
  if (left > 0) await getRedis().set(one(userId, token), "1", "EX", left);
}

/** Ends every token handed out until now: the password was changed. */
export async function revokeAllTokens(userId: string): Promise<void> {
  try {
    await getRedis().set(all(userId), String(Date.now()), "EX", TOKEN_DAYS * 86_400);
  } catch (error) {
    // Refresh tokens are gone from the database; only what is left of an access token stays usable.
    console.error("Access tokens could not be revoked:", error);
  }
}

/** Without Redis the signature alone decides, or nobody could sign in. */
export async function isRevoked(userId: string, token: string, claims: { iat?: number; at?: unknown }): Promise<boolean> {
  try {
    const [ended, before] = await getRedis().mget(one(userId, token), all(userId));
    // A new one handed out right after the others ended can carry the same millisecond.
    const issuedAt = typeof claims.at === "number" ? claims.at : (claims.iat ?? 0) * 1000;
    return Boolean(ended) || (before !== null && issuedAt < Number(before));
  } catch {
    return false;
  }
}
