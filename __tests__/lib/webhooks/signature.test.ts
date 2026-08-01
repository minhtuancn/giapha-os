// __tests__/lib/webhooks/signature.test.ts
import {
  WEBHOOK_SIGNATURE_HEADER,
  WEBHOOK_TIMESTAMP_HEADER,
  generateWebhookSecret,
  encryptSecret,
  decryptSecret,
  signPayload,
  verifySignature,
} from "@/lib/webhooks/signature";

describe("webhooks/signature", () => {
  describe("signPayload + verifySignature", () => {
    it("returns a stable 64-char hex signature", () => {
      const sig = signPayload("topsecret", "1700000000", '{"a":1}');
      expect(sig).toMatch(/^[a-f0-9]{64}$/);
    });

    it("is deterministic for the same inputs", () => {
      const s1 = signPayload("k", "1700000000", "body");
      const s2 = signPayload("k", "1700000000", "body");
      expect(s1).toBe(s2);
    });

    it("verifies a signature produced by signPayload", () => {
      const secret = "shhh";
      const ts = "1700000000";
      const body = '{"hello":"world"}';
      const sig = signPayload(secret, ts, body);
      expect(verifySignature(secret, ts, body, sig)).toBe(true);
    });

    it("rejects a tampered body", () => {
      const secret = "shhh";
      const ts = "1700000000";
      const sig = signPayload(secret, ts, '{"a":1}');
      expect(verifySignature(secret, ts, '{"a":2}', sig)).toBe(false);
    });

    it("rejects a tampered timestamp", () => {
      const secret = "shhh";
      const sig = signPayload(secret, "1", "body");
      expect(verifySignature(secret, "2", "body", sig)).toBe(false);
    });

    it("rejects a different secret", () => {
      const ts = "1";
      const sig = signPayload("a", ts, "body");
      expect(verifySignature("b", ts, "body", sig)).toBe(false);
    });

    it("rejects wrong-length signatures without leaking timing", () => {
      // Even a short signature must produce false (and not throw).
      expect(verifySignature("k", "1", "body", "abc")).toBe(false);
      expect(verifySignature("k", "1", "body", "")).toBe(false);
    });

    it("uses the standard X-Webhook-Signature header constant", () => {
      expect(WEBHOOK_SIGNATURE_HEADER).toBe("X-Webhook-Signature");
      expect(WEBHOOK_TIMESTAMP_HEADER).toBe("X-Webhook-Timestamp");
    });
  });

  describe("encryptSecret + decryptSecret", () => {
    it("encrypts and decrypts correctly", () => {
      const secret = generateWebhookSecret();
      const encrypted = encryptSecret(secret);
      const decrypted = decryptSecret(encrypted);
      expect(decrypted).toBe(secret);
    });

    it("produces different ciphertext for same secret (IV randomization)", () => {
      const secret = "super-secret";
      const a = encryptSecret(secret);
      const b = encryptSecret(secret);
      expect(a).not.toBe(b);
      expect(decryptSecret(a)).toBe(secret);
      expect(decryptSecret(b)).toBe(secret);
    });

    it("rejects tampered ciphertext", () => {
      const secret = "super-secret";
      const encrypted = encryptSecret(secret);
      // Tamper with the ciphertext (base64 decode, modify, re-encode)
      const buf = Buffer.from(encrypted, "base64");
      buf[buf.length - 1] ^= 0xff; // flip last byte of auth tag
      const tampered = buf.toString("base64");
      expect(() => decryptSecret(tampered)).toThrow();
    });
  });

  describe("generateWebhookSecret", () => {
    it("produces 64 hex chars (256 bits)", () => {
      const secret = generateWebhookSecret();
      expect(secret).toMatch(/^[a-f0-9]{64}$/);
    });

    it("produces unique secrets across calls", () => {
      const a = generateWebhookSecret();
      const b = generateWebhookSecret();
      expect(a).not.toBe(b);
    });
  });
});
