// lib/webhooks/signature.ts
//
// HMAC-SHA256 helpers used to verify inbound webhook signatures and to
// sign outbound webhook payloads. The same algorithm (and header name)
// is used in both directions so webhook receivers can use a single
// verification routine.

import { createHmac, timingSafeEqual } from "crypto";
import { encrypt, decrypt } from "@/utils/encryption";

export const WEBHOOK_SIGNATURE_HEADER = "X-Webhook-Signature";
export const WEBHOOK_TIMESTAMP_HEADER = "X-Webhook-Timestamp";
export const WEBHOOK_DELIVERY_ID_HEADER = "X-Webhook-Delivery-Id";

/**
 * Compute the hex HMAC-SHA256 signature of `payload` using `secret`.
 * Format: `<timestamp>.<body>` is signed so receivers can reject stale deliveries.
 */
export function signPayload(secret: string, timestamp: string, body: string): string {
  return createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex");
}

/**
 * Verify a signature in constant time. Returns true if it matches.
 * Both signatures must be hex-encoded SHA-256 HMACs of the same `timestamp.body` string.
 */
export function verifySignature(
  secret: string,
  timestamp: string,
  body: string,
  providedSignature: string,
): boolean {
  const expected = signPayload(secret, timestamp, body);
  // timingSafeEqual requires equal-length buffers; if lengths differ we still
  // want to spend time, so compare against a 64-char dummy hex string.
  const expectedBuf = Buffer.from(expected, "hex");
  const providedBuf = Buffer.from(
    providedSignature.length === expected.length ? providedSignature : "0".repeat(expected.length),
    "hex",
  );
  if (expectedBuf.length !== providedBuf.length) return false;
  return timingSafeEqual(expectedBuf, providedBuf);
}

/**
 * Encrypt a webhook secret for at-rest storage using AES-256-GCM.
 * This allows the server to decrypt and use the secret for outbound signing.
 */
export function encryptSecret(secret: string): string {
  return encrypt(secret);
}

/**
 * Decrypt a webhook secret from storage.
 */
export function decryptSecret(encrypted: string): string {
  return decrypt(encrypted);
}

/**
 * Generate a webhook secret suitable for handing to a user once at creation.
 * 32 bytes → 64 hex chars → 256 bits of entropy.
 */
export function generateWebhookSecret(): string {
  // crypto.randomBytes is the standard high-entropy source.
  // Lazy require keeps the edge bundle small.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const nodeCrypto = require("crypto") as typeof import("crypto");
  return nodeCrypto.randomBytes(32).toString("hex");
}
