import { NextRequest } from "next/server";
import { getCorsHeaders } from "@/utils/api/cors";
import { buildAlipayPayUrl, getAlipayConfig, isAlipayConfigured } from "@/lib/payment/alipay";
import { authorizeCheckout } from "@/lib/payment/checkout";
import { createOrder } from "@/lib/payment/orders";

const PRO_PRICE_CNY = process.env.PRO_PRICE_CNY || "45.00";

export async function POST(request: NextRequest) {
  const cors = getCorsHeaders(request, "POST, OPTIONS");
  try {
    const payer = await authorizeCheckout(request);
    if (payer instanceof Response) return payer;
    if (!isAlipayConfigured(getAlipayConfig())) {
      return Response.json(
        { error: "Alipay chưa được cấu hình. Vui lòng liên hệ quản trị viên.", code: "ALIPAY_NOT_CONFIGURED" },
        { status: 503, headers: cors },
      );
    }
    const orderRef = await createOrder({
      ...payer,
      provider: "alipay",
      amount: Math.round(Number(PRO_PRICE_CNY) * 100),
      currency: "CNY",
    });
    const { url } = buildAlipayPayUrl({
      subject: "Nâng cấp gói Pro cho gia phả",
      outTradeNo: orderRef,
      totalAmount: PRO_PRICE_CNY,
    });
    return Response.json(
      { paymentUrl: url, orderRef, amountCny: PRO_PRICE_CNY, familyId: payer.familyId },
      { headers: cors },
    );
  } catch (error) {
    console.error("Alipay checkout failed:", error);
    return Response.json({ error: "Internal server error" }, { status: 500, headers: cors });
  }
}

export async function OPTIONS(request: NextRequest) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request, "POST, OPTIONS") });
}
