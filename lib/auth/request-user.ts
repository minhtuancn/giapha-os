// Resolves who is making a request from its JWT. Shared by proxy.ts and by
// server components, so identity never depends on forwardable request headers.

import { jwtVerify } from "jose";
import type { UserRole } from "@/types";

const JWT_SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET ||
    (process.env.NODE_ENV === "production"
      ? (() => {
          throw new Error("JWT_SECRET must be set in production");
        })()
      : "local-dev-secret-change-in-production"),
);

export interface TokenUser {
  id: string;
  email: string;
  role?: string;
  is_active?: boolean;
  account_status?: string;
}

export async function verifyLocalToken(token: string): Promise<TokenUser | null> {
  try {
    const { payload } = await jwtVerify(token, JWT_SECRET);
    if (!payload.sub || !payload.email) return null;

    // Check Redis blacklist
    try {
      if (process.env.NEXT_RUNTIME !== "edge") {
        const { getRedis } = await import("@/lib/redis/client");
        const blacklisted = await getRedis().get(`bl:${payload.sub}:${token.slice(-16)}`);
        if (blacklisted) return null; // Revoked on logout
      }
    } catch {
      // Redis offline: fall through and trust the signature
    }

    return {
      id: payload.sub as string,
      email: payload.email as string,
      role: payload.role as string | undefined,
      is_active: payload.is_active as boolean | undefined,
      account_status: payload.account_status as string | undefined,
    };
  } catch {
    return null;
  }
}

/**
 * The active account behind an Authorization header or `access_token` cookie,
 * or null when the token is missing, invalid, revoked or the account is off.
 */
export async function resolveRequestUser(
  authorization: string | null | undefined,
  cookieToken: string | undefined,
): Promise<{ id: string; email: string; role: UserRole } | null> {
  const token = authorization?.replace("Bearer ", "") || cookieToken;
  if (!token) return null;

  const user = await verifyLocalToken(token);
  if (!user) return null;
  if (user.is_active === false) return null;
  if (user.account_status && user.account_status !== "active") return null;

  return { id: user.id, email: user.email, role: (user.role as UserRole) || "member" };
}
