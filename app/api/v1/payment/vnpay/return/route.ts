import { NextRequest } from "next/server";
import { getVnpayConfig, verifyVnpayCallback, VNPAY_RESPONSE_CODES } from "@/lib/payment/vnpay";
import { activateProPlan } from "@/lib/payment/activate-plan";

/**
 * VNPay redirects the user here after payment. We verify the signature,
 * and if the txn succeeded (vnp_ResponseCode = 00) activate the Pro plan.
 */
export async function GET(request: NextRequest) {
  const params = Object.fromEntries(request.nextUrl.searchParams.entries());
  const cfg = getVnpayConfig();

  const ok = verifyVnpayCallback(params, cfg.hashSecret);
  const rspCode = params.vnp_ResponseCode || "";
  const orderRef = params.vnp_TxnRef || "";
  const [familyId] = orderRef.split(":");

  if (ok && rspCode === "00" && familyId) {
    await activateProPlan(familyId);
  }

  const message =
    rspCode === "00"
      ? "Thanh toán thành công! Gói Pro đã được kích hoạt."
      : (ok ? VNPAY_RESPONSE_CODES[rspCode] : "Xác thực chữ ký thất bại") || "Giao dịch không thành công";

  const html = `<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Kết quả thanh toán</title>
<style>body{font-family:system-ui,sans-serif;background:#f5f5f4;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0}.card{background:#fff;border-radius:16px;padding:40px;box-shadow:0 4px 20px rgba(0,0,0,.08);text-align:center;max-width:400px}h1{font-size:20px;margin:0 0 12px;color:#1c1917}p{color:#57534e;margin:0 0 24px}.btn{display:inline-block;background:#0d9488;color:#fff;padding:10px 24px;border-radius:10px;text-decoration:none;font-weight:600}</style></head>
<body><div class="card"><h1>${rspCode === "00" ? "✅ " + message : "❌ " + message}</h1><p>Mã giao dịch: ${orderRef || "—"}</p><a class="btn" href="/f?families">Về danh sách gia phả</a></div></body></html>`;

  return new Response(html, { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } });
}
