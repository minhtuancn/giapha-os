import { createHmac, timingSafeEqual } from "crypto";

/**
 * VNPay integration (direction 1 — payment gateway).
 *
 * Sandbox endpoints (public VNPay test environment):
 *   pay URL : https://sandbox.vnpayment.vn/paymentv2/vpcpay.html
 *   IPN URL : https://sandbox.vnpayment.vn/paymentv2/IPNHandler
 * Production endpoints are used automatically once VNPAY_API_URL is set.
 *
 * Required env (via .env / docker-compose):
 *   VNPAY_TMN_CODE     - merchant terminal code (sandbox demo: "DEMOVNPAY...")
 *   VNPAY_HASH_SECRET  - merchant hash secret
 *   VNPAY_API_URL      - default: sandbox pay URL
 *   VNPAY_RETURN_URL   - e.g. https://giapha.go7s.net/api/v1/payment/vnpay/return
 * In the merchant portal, set the IPN URL to <site>/api/v1/payment/vnpay/ipn.
 */

const PAY_URL_DEFAULT = "https://sandbox.vnpayment.vn/paymentv2/vpcpay.html";

export interface VnpayConfig {
  tmnCode: string;
  hashSecret: string;
  payUrl: string;
  returnUrl: string;
}

export function getVnpayConfig(): VnpayConfig {
  return {
    tmnCode: process.env.VNPAY_TMN_CODE || "",
    hashSecret: process.env.VNPAY_HASH_SECRET || "",
    payUrl: process.env.VNPAY_API_URL || PAY_URL_DEFAULT,
    returnUrl:
      process.env.VNPAY_RETURN_URL ||
      (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000") +
        "/api/v1/payment/vnpay/return",
  };
}

export function isVnpayConfigured(cfg: VnpayConfig): boolean {
  return Boolean(cfg.tmnCode && cfg.hashSecret);
}

/**
 * VNPay secure hash: HMAC-SHA512 over the sorted query string, with the values
 * URL-encoded exactly as they are sent.
 */
export function vnpaySecureHash(
  params: Record<string, string>,
  hashSecret: string,
): string {
  const keys = Object.keys(params)
    .filter(
      (k) =>
        k.startsWith("vnp_") &&
        k !== "vnp_SecureHash" &&
        k !== "vnp_SecureHashType" &&
        params[k] !== "" &&
        params[k] != null,
    )
    .sort();
  const data = new URLSearchParams(keys.map((k) => [k, params[k]])).toString();
  return createHmac("sha512", hashSecret).update(data).digest("hex");
}

/**
 * Build the payment redirect URL for a plan upgrade.
 */
export function buildVnpayPaymentUrl(opts: {
  amountVnd: number;
  orderInfo: string;
  orderRef: string; // payment_orders.order_ref
  ipAddress?: string;
  locale?: "vn" | "en";
}): { url: string; params: Record<string, string>; secureHash: string } {
  const cfg = getVnpayConfig();
  const date = new Date();
  // yyyyMMddHHmmss, and VNPay reads it as Vietnamese time (GMT+7, no DST).
  const fmt = (d: Date) =>
    new Date(d.getTime() + 7 * 3600 * 1000).toISOString().replace(/[-:TZ]/g, "").slice(0, 14);

  const params: Record<string, string> = {
    vnp_Version: "2.1.0",
    vnp_Command: "pay",
    vnp_TmnCode: cfg.tmnCode,
    vnp_Locale: opts.locale || "vn",
    vnp_CurrCode: "VND",
    vnp_TxnRef: opts.orderRef,
    vnp_OrderInfo: opts.orderInfo,
    vnp_OrderType: "other",
    vnp_Amount: String(Math.round(opts.amountVnd * 100)),
    vnp_ReturnUrl: cfg.returnUrl,
    vnp_IpAddr: opts.ipAddress || "127.0.0.1",
    vnp_CreateDate: fmt(date),
    vnp_ExpireDate: fmt(new Date(date.getTime() + 15 * 60 * 1000)),
  };
  const secureHash = vnpaySecureHash(params, cfg.hashSecret);
  const qs = new URLSearchParams({
    ...params,
    vnp_SecureHash: secureHash,
  });
  return { url: cfg.payUrl + "?" + qs.toString(), params, secureHash };
}

/**
 * Verify a VNPay callback (return page or IPN): recompute the secure hash
 * over the incoming vnp_* params (excluding vnp_SecureHash/SecureHashType)
 * and compare with the provided signature.
 */
export function verifyVnpayCallback(
  params: Record<string, string>,
  hashSecret: string,
): boolean {
  // Without a secret anyone could compute the "signature".
  if (!hashSecret) return false;
  const expected = Buffer.from(vnpaySecureHash(params, hashSecret));
  const received = Buffer.from((params.vnp_SecureHash ?? "").toLowerCase());
  return expected.length === received.length && timingSafeEqual(expected, received);
}
