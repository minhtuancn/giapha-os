import { timingSafeEqual } from "crypto";
import type { NextRequest } from "next/server";

/** Accepts CRON_SECRET as a bearer token or an x-cron-secret header. */
export function isCronRequest(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  const authorization = request.headers.get("authorization") ?? "";
  const token =
    request.headers.get("x-cron-secret") ||
    (authorization.startsWith("Bearer ") ? authorization.slice(7) : "");
  if (!secret || !token) return false;
  const expected = Buffer.from(secret);
  const received = Buffer.from(token);
  return expected.length === received.length && timingSafeEqual(expected, received);
}
