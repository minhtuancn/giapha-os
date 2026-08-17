import { createHmac, createSign, createVerify, createDecipheriv, randomBytes } from "crypto";

/**
 * WeChat Pay v3 (CN) integration — merchant API signing + callback verification.
 *
 * Docs: https://pay.weixin.qq.com/docs/merchant/development/interface-rules/authentication.html
 * Sandbox: https://pay.weixin.qq.com/wiki/doc/api/jsapi.php (sandbox keys)
 *
 * Env:
 *   WECHAT_MCH_ID        - merchant id
 *   WECHAT_APP_ID        - app id
 *   WECHAT_API_V3_KEY    - APIv3 key (32 bytes) for AES-GCM callback decryption
 *   WECHAT_MERCHANT_SERIAL - merchant certificate serial
 *   WECHAT_MERCHANT_PRIVATE_KEY - merchant private key (PKCS8)
 *   WECHAT_PLATFORM_PUBLIC_KEY - WeChat platform public key (callback signature verify)
 */

export interface WechatConfig {
  mchId: string;
  appId: string;
  apiV3Key: string;
  merchantSerial: string;
  merchantPrivateKey: string;
  platformPublicKey: string;
  notifyUrl: string;
}

export function getWechatConfig(): WechatConfig {
  return {
    mchId: process.env.WECHAT_MCH_ID || "",
    appId: process.env.WECHAT_APP_ID || "",
    apiV3Key: process.env.WECHAT_API_V3_KEY || "",
    merchantSerial: process.env.WECHAT_MERCHANT_SERIAL || "",
    merchantPrivateKey: process.env.WECHAT_MERCHANT_PRIVATE_KEY || "",
    platformPublicKey: process.env.WECHAT_PLATFORM_PUBLIC_KEY || "",
    notifyUrl:
      process.env.WECHAT_NOTIFY_URL ||
      (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000") + "/api/v1/payment/wechat/notify",
  };
}

export function isWechatConfigured(cfg: WechatConfig): boolean {
  return Boolean(cfg.mchId && cfg.appId && cfg.apiV3Key && cfg.merchantPrivateKey);
}

/**
 * Build the WeChat Pay v3 Authorization header for a request.
 * Signing string: METHOD + "\n" + URL_PATH + "\n" + TIMESTAMP + "\n" + NONCE + "\n" + BODY + "\n"
 */
export function wechatAuthHeader(opts: {
  method: string;
  urlPath: string;
  body: string;
  mchId: string;
  serial: string;
  privateKey: string;
}): string {
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const nonce = randomBytes(16).toString("hex");
  const message =
    opts.method + "\n" + opts.urlPath + "\n" + timestamp + "\n" + nonce + "\n" + opts.body + "\n";
  const signer = createSign("RSA-SHA256");
  signer.update(message, "utf8");
  const signature = signer.sign(opts.privateKey, "base64");
  return (
    'WECHATPAY2-SHA256-RSA2048 mchid="' +
    opts.mchId +
    '",nonce_str="' +
    nonce +
    '",timestamp="' +
    timestamp +
    '",serial_no="' +
    opts.serial +
    '",signature="' +
    signature +
    '"'
  );
}

/**
 * Verify the WeChat platform signature over the callback header fields.
 * Message: TIMESTAMP + "\n" + NONCE + "\n" + BODY + "\n"
 */
export function wechatVerifyCallback(opts: {
  timestamp: string;
  nonce: string;
  body: string;
  signature: string;
  platformPublicKey: string;
}): boolean {
  const message = opts.timestamp + "\n" + opts.nonce + "\n" + opts.body + "\n";
  const verifier = createVerify("RSA-SHA256");
  verifier.update(message, "utf8");
  try {
    return verifier.verify(opts.platformPublicKey, opts.signature, "base64");
  } catch {
    return false;
  }
}

/**
 * Decrypt the AES-256-GCM resource field in a WeChat Pay v3 callback.
 */
export function wechatDecryptResource(opts: {
  ciphertext: string;
  nonce: string;
  associatedData: string;
  apiV3Key: string;
}): string | null {
  try {
    const key = Buffer.from(opts.apiV3Key, "utf8");
    if (key.length !== 32) return null;
    // ciphertext (base64) decodes to: ciphertext bytes || 16-byte auth tag
    const full = Buffer.from(opts.ciphertext, "base64");
    if (full.length < 17) return null;
    const authTag = full.subarray(full.length - 16);
    const enc = full.subarray(0, full.length - 16);
    const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(opts.nonce, "utf8"));
    decipher.setAuthTag(authTag);
    decipher.setAAD(Buffer.from(opts.associatedData, "utf8"));
    let plain = decipher.update(enc, undefined, "utf8");
    plain += decipher.final("utf8");
    return plain;
  } catch {
    return null;
  }
}
