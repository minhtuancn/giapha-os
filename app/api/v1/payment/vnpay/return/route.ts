import { NextRequest } from "next/server";
import { redirectToPlan } from "@/lib/payment/checkout";
import { findOrder } from "@/lib/payment/orders";
import { confirmVnpay } from "@/lib/payment/vnpay-confirm";

/** VNPay sends the payer's browser here. The IPN may have settled the order already. */
export async function GET(request: NextRequest) {
  const params = Object.fromEntries(request.nextUrl.searchParams);
  try {
    const outcome = await confirmVnpay(params);
    if (outcome === "bad_signature" || outcome === "not_found") return redirectToPlan("failed");
    const order = await findOrder(params.vnp_TxnRef, "vnpay");
    return redirectToPlan(outcome === "paid" || outcome === "already_paid" ? "paid" : "failed", order?.family_id);
  } catch (error) {
    console.error("VNPay return failed:", error);
    return redirectToPlan("failed");
  }
}
