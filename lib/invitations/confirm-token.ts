import { createHmac, hkdfSync, timingSafeEqual } from "crypto";
// Relative, so the browser tests can make a link the way the server does.
import { getJwtSecret } from "../auth/jwt-secret";

/**
 * An invitation for one address holds only when its holder shows that the
 * address is theirs: a sign-in whose provider checked it, or a link mailed to
 * it. The link says who may use which invitation, signed, and lasts three days.
 */
export const DAYS = 3;
type Claim = { token: string; userId: string; email: string; until: number };

/** A key of its own for these links, taken from the server key, so a link is never an access token. */
const linkKey = () => Buffer.from(hkdfSync("sha256", getJwtSecret(), new Uint8Array(0), "giapha invitation email link", 32));
const signed = (body: string) => createHmac("sha256", linkKey()).update(body).digest("base64url");

export function confirmationOf(token: string, userId: string, email: string, now = Date.now()): string {
  const body = Buffer.from(JSON.stringify({ token, userId, email: email.toLowerCase(), until: now + DAYS * 86_400_000 } satisfies Claim)).toString("base64url");
  return `${body}.${signed(body)}`;
}

export function readConfirmation(value: unknown, now = Date.now()): Omit<Claim, "until"> | null {
  if (typeof value !== "string" || value.length > 2000) return null;
  const [body, signature, ...rest] = value.split(".");
  if (!body || !signature || rest.length) return null;
  const [given, wanted] = [Buffer.from(signature), Buffer.from(signed(body))];
  if (given.length !== wanted.length || !timingSafeEqual(given, wanted)) return null;
  try {
    const claim = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as Claim;
    if (typeof claim.token !== "string" || typeof claim.userId !== "string" || typeof claim.email !== "string" || !(claim.until > now)) return null;
    return { token: claim.token, userId: claim.userId, email: claim.email };
  } catch {
    return null;
  }
}

