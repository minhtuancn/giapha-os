import { NextRequest } from "next/server";
import { getAlipayConfig, verifyAlipayCallback } from "@/lib/payment/alipay";
import { failOrder, settleOrder } from "@/lib/payment/orders";

/** Alipay async notify: a form-encoded POST, repeated until it reads "success". */
export async function POST(request: NextRequest) {
  const params: Record<string, string> = {};
  (await request.formData()).forEach((value, key) => {
    if (typeof value === "string") params[key] = value;
  });
  if (!verifyAlipayCallback(params, getAlipayConfig().publicKey)) return new Response("fail");

  try {
    const orderRef = params.out_trade_no ?? "";
    if (params.trade_status === "TRADE_SUCCESS" || params.trade_status === "TRADE_FINISHED") {
      const result = await settleOrder({
        orderRef,
        provider: "alipay",
        amount: Math.round(Number(params.total_amount) * 100),
        providerRef: params.trade_no,
      });
      return new Response(result === "paid" || result === "already_paid" ? "success" : "fail");
    }
    if (params.trade_status === "TRADE_CLOSED") await failOrder(orderRef, "alipay");
    return new Response("success");
  } catch (error) {
    console.error("Alipay notify failed:", error);
    return new Response("fail");
  }
}
