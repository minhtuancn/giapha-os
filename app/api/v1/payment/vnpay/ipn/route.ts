import { NextRequest } from "next/server";
import { getVnpayConfig, verifyVnpayCallback } from "@/lib/payment/vnpay";
import { activateProPlan } from "@/lib/payment/activate-plan";

/**
 * VNPay IPN — server-to-server payment confirmation. Must ALWAYS reply
 * with the RspCode=00|01 and Message in the VNPay format, otherwise the
 * gateway retries.
 */
export async function GET(request: NextRequest) {
  const params = Object.fromEntries(request.nextUrl.searchParams.entries());
  const cfg = getVnpayConfig();
  const ok = verifyVnpayCallback(params, cfg.hashSecret);
  const rspCode = params.vnp_ResponseCode || "";
  const orderRef = params.vnp_TxnRef || "";
  const [familyId] = orderRef.split(":");

  if (ok && rspCode === "00" && familyId) {
    const result = await activateProPlan(familyId);
    return Response.json(
      { RspCode: result.ok ? "00" : "99", Message: result.ok ? "Confirm Success" : "Unknown error" },
      { status: 200 },
    );
  }
  return Response.json({ RspCode: "97", Message: "Invalid signature" }, { status: 200 });
}
