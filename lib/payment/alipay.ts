import { createSign, createVerify } from "crypto";

/**
 * Alipay (CN) integration — RSA2 (SHA256withRSA).
 *
 * Docs: https://opendocs.alipay.com/open/270/105902 (page pay)
 * Sandbox: https://openhome.alipay.com/platform/appDaily.htm (sandbox app)
 *
 * Env:
 *   ALIPAY_APP_ID       - sandbox/production app id
 *   ALIPAY_PRIVATE_KEY  - merchant RSA2 private key (PKCS8, base64)
 *   ALIPAY_PUBLIC_KEY   - Alipay public key (for callback verification)
 *   ALIPAY_GATEWAY      - default: sandbox gateway
 */

const GATEWAY_SANDBOX = "https://openapi-sandbox.dl.alipaydev.com/gateway.do";
const _GATEWAY_PROD = "https://openapi.alipay.com/gateway.do";

export interface AlipayConfig {
  appId: string;
  privateKey: string;
  publicKey: string;
  gateway: string;
  notifyUrl: string;
  returnUrl: string;
}

export function getAlipayConfig(): AlipayConfig {
  return {
    appId: process.env.ALIPAY_APP_ID || "",
    privateKey: process.env.ALIPAY_PRIVATE_KEY || "",
    publicKey: process.env.ALIPAY_PUBLIC_KEY || "",
    gateway: process.env.ALIPAY_GATEWAY || GATEWAY_SANDBOX,
    notifyUrl:
      process.env.ALIPAY_NOTIFY_URL ||
      (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000") + "/api/v1/payment/alipay/notify",
    returnUrl:
      process.env.ALIPAY_RETURN_URL ||
      (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000") + "/api/v1/payment/alipay/return",
  };
}

export function isAlipayConfigured(cfg: AlipayConfig): boolean {
  return Boolean(cfg.appId && cfg.privateKey && cfg.publicKey);
}

/**
 * RSA2 sign over sorted key=value pairs (Alipay convention).
 * Returns base64 signature.
 */
export function alipaySign(params: Record<string, string>, privateKey: string): string {
  const data = buildSignString(params);
  const signer = createSign("RSA-SHA256");
  signer.update(data, "utf8");
  return signer.sign(privateKey, "base64");
}

export function alipayVerify(
  params: Record<string, string>,
  signature: string,
  publicKey: string,
): boolean {
  const data = buildSignString(params);
  const verifier = createVerify("RSA-SHA256");
  verifier.update(data, "utf8");
  return verifier.verify(publicKey, signature, "base64");
}

export function buildSignString(params: Record<string, string>): string {
  return Object.keys(params)
    .filter((k) => k !== "sign" && k !== "sign_type" && params[k] !== "" && params[k] != null)
    .sort()
    .map((k) => k + "=" + params[k])
    .join("&");
}

/**
 * Build the alipay.trade.page.pay redirect URL.
 */
export function buildAlipayPayUrl(opts: {
  subject: string;
  outTradeNo: string;
  totalAmount: string; // e.g. "199.00" (CNY)
}): { url: string; params: Record<string, string> } {
  const cfg = getAlipayConfig();
  const timestamp = new Date().toISOString().replace("T", " ").slice(0, 19);
  const bizContent = JSON.stringify({
    out_trade_no: opts.outTradeNo,
    product_code: "FAST_INSTANT_TRADE_PAY",
    total_amount: opts.totalAmount,
    subject: opts.subject,
  });
  const params: Record<string, string> = {
    app_id: cfg.appId,
    method: "alipay.trade.page.pay",
    format: "JSON",
    charset: "utf-8",
    sign_type: "RSA2",
    timestamp,
    version: "1.0",
    notify_url: cfg.notifyUrl,
    return_url: cfg.returnUrl,
    biz_content: bizContent,
  };
  const sign = alipaySign(params, cfg.privateKey);
  return { url: cfg.gateway + "?" + new URLSearchParams({ ...params, sign }).toString(), params };
}

/**
 * Verify an Alipay notify/return callback.
 */
export function verifyAlipayCallback(
  params: Record<string, string>,
  publicKey: string,
): boolean {
  if (!publicKey || !params.sign) return false;
  try {
    return alipayVerify(params, params.sign, publicKey);
  } catch {
    return false;
  }
}
