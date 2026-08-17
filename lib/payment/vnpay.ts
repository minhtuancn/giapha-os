import { createHmac } from "crypto";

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
 *   VNPAY_IPN_URL      - optional (server-to-server confirmation)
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
 * VNPay secure hash (HMAC-SHA512) over the sorted query string.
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
  const data = keys.map((k) => k + "=" + params[k]).join("&");
  return createHmac("sha512", hashSecret).update(data).digest("hex");
}

/**
 * Build the payment redirect URL for a plan upgrade.
 */
export function buildVnpayPaymentUrl(opts: {
  amountVnd: number;
  orderInfo: string;
  orderRef: string; // our internal reference (e.g. familyId:plan)
  locale?: "vn" | "en";
}): { url: string; params: Record<string, string>; secureHash: string } {
  const cfg = getVnpayConfig();
  const date = new Date();
  const fmt = (d: Date) =>
    d.toISOString().replace(/[-:TZ]/g, "").slice(0, 14); // yyyyMMddHHmmss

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
    vnp_IpAddr: "127.0.0.1", // updated server-side when possible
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
  const incoming = { ...params };
  const signature = incoming.vnp_SecureHash || incoming.vnp_SecureHashType || "";
  const hash = vnpaySecureHash(incoming, hashSecret);
  return hash === signature.toLowerCase();
}

export const VNPAY_RESPONSE_CODES: Record<string, string> = {
  "00": "Giao dịch thành công",
  "07": "Trừ tiền thành công. Giao dịch bị nghi ngờ (liên quan tới lừa đảo).",
  "09": "Giao dịch không thành công do: Thẻ/Tài khoản của khách hàng chưa đăng ký dịch vụ InternetBanking.",
  "10": "Giao dịch không thành công do: Khách hàng xác thực thông tin thẻ/tài khoản quá 3 lần",
  "11": "Giao dịch không thành công do: Đã hết hạn chờ thanh toán.",
  "12": "Giao dịch không thành công do: Thẻ/Tài khoản của khách hàng bị khóa.",
  "13": "Giao dịch không thành công do Quý khách nhập sai mật khẩu xác thực giao dịch (OTP).",
  "24": "Giao dịch không thành công do: Khách hàng hủy giao dịch.",
  "51": "Giao dịch không thành công do: Tài khoản của Quý khách không đủ số dư.",
  "65": "Giao dịch không thành công do: Tài khoản của Quý khách đã vượt quá hạn mức giao dịch.",
  "75": "Ngân hàng của Quý khách đang bảo trì.",
  "79": "Giao dịch không thành công do: KH nhập sai mật khẩu thanh toán quá nhiều lần.",
  "99": "Các lỗi khác (lỗi còn lại, không có trong các mã đã nêu).",
};
