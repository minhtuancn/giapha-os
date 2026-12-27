import { NextRequest } from "next/server";
import { getAlipayConfig, verifyAlipayCallback } from "@/lib/payment/alipay";
import { redirectToPlan } from "@/lib/payment/checkout";
import { findOrder, settleOrder } from "@/lib/payment/orders";

/** Alipay sends the payer's browser here after a successful payment. */
export async function GET(request: NextRequest) {
  const params = Object.fromEntries(request.nextUrl.searchParams);
  if (!verifyAlipayCallback(params, getAlipayConfig().publicKey)) return redirectToPlan("failed");
  try {
    const orderRef = params.out_trade_no ?? "";
    const result = await settleOrder({
      orderRef,
      provider: "alipay",
      amount: Math.round(Number(params.total_amount) * 100),
      providerRef: params.trade_no,
    });
    const order = await findOrder(orderRef, "alipay");
    return redirectToPlan(result === "paid" || result === "already_paid" ? "paid" : "failed", order?.family_id);
  } catch (error) {
    console.error("Alipay return failed:", error);
    return redirectToPlan("failed");
  }
}
