/**
 * Tests for utils/encryption.ts
 * C1: AI Config encryption (AES-256-GCM)
 */

// Set env before importing
process.env.AI_CONFIG_SECRET = "test-secret-key-for-encryption-tests";

import { encrypt, decrypt, keyHint } from "@/utils/encryption";

describe("utils/encryption", () => {
  it("encrypt → decrypt roundtrip", () => {
    const plain = "sk-abcdefghijklmnop1234567890";
    const cipher = encrypt(plain);
    expect(cipher).not.toBe(plain);
    expect(decrypt(cipher)).toBe(plain);
  });

  it("produces different ciphertext each time (random IV)", () => {
    const plain = "same-key";
    const c1 = encrypt(plain);
    const c2 = encrypt(plain);
    expect(c1).not.toBe(c2);
    expect(decrypt(c1)).toBe(plain);
    expect(decrypt(c2)).toBe(plain);
  });

  it("keyHint returns last 4 chars", () => {
    expect(keyHint("sk-1234")).toBe("....1234");
    expect(keyHint("ab")).toBe("....ab");
  });

  it("fails to decrypt tampered ciphertext", () => {
    const cipher = encrypt("secret");
    const tampered = cipher.slice(0, -2) + "xx";
    expect(() => decrypt(tampered)).toThrow();
  });
});