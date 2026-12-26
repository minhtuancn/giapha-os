// Edge-safe: imported by the proxy.

/**
 * The key that signs access tokens. Read on use, not at import, so the app can
 * be built without the secret; a production server without it refuses to sign
 * or accept any token.
 */
export function getJwtSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret && process.env.NODE_ENV === "production") {
    throw new Error("JWT_SECRET must be set in production");
  }
  return new TextEncoder().encode(secret || "local-dev-secret-change-in-production");
}
