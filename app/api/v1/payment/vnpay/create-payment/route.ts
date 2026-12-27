import { NextRequest } from "next/server";
import { getCorsHeaders } from "@/utils/api/cors";
import { authorizeCheckout } from "@/lib/payment/checkout";
import { createOrder } from "@/lib/payment/orders";
import { buildVnpayPaymentUrl, getVnpayConfig, isVnpayConfigured } from "@/lib/payment/vnpay";
import { PRO_PRICE_VND } from "@/lib/plan/limits";

export async function POST(request: NextRequest) {
  const cors = getCorsHeaders(request, "POST, OPTIONS");
  try {
    const payer = await authorizeCheckout(request);
    if (payer instanceof Response) return payer;
    if (!isVnpayConfigured(getVnpayConfig())) {
      return Response.json(
        { error: "VNPay chưa được cấu hình. Vui lòng liên hệ quản trị viên.", code: "VNPAY_NOT_CONFIGURED" },
        { status: 503, headers: cors },
      );
    }

    const orderRef = await createOrder({ ...payer, provider: "vnpay", amount: PRO_PRICE_VND, currency: "VND" });
    const { url } = buildVnpayPaymentUrl({
      amountVnd: PRO_PRICE_VND,
      orderInfo: `Nang cap goi Pro cho gia pha ${orderRef}`,
      orderRef,
      ipAddress: request.headers.get("x-forwarded-for")?.split(",")[0].trim(),
    });
    return Response.json(
      { paymentUrl: url, orderRef, amountVnd: PRO_PRICE_VND, familyId: payer.familyId },
      { headers: cors },
    );
  } catch (error) {
    console.error("VNPay checkout failed:", error);
    return Response.json({ error: "Internal server error" }, { status: 500, headers: cors });
  }
}

export async function OPTIONS(request: NextRequest) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request, "POST, OPTIONS") });
}
