import { NextRequest } from "next/server";
import { getAlipayConfig, verifyAlipayCallback } from "@/lib/payment/alipay";
import { activateProPlan } from "@/lib/payment/activate-plan";

/** Alipay async notify — form-encoded POST from the gateway. */
export async function POST(request: NextRequest) {
  const form = await request.formData();
  const params: Record<string, string> = {};
  form.forEach((v, k) => { if (typeof v === "string") params[k] = v; });
  const cfg = getAlipayConfig();
  const ok = verifyAlipayCallback(params, cfg.publicKey);
  const tradeStatus = params.trade_status || "";
  const outTradeNo = params.out_trade_no || "";
  const [familyId] = outTradeNo.split(":");
  if (ok && (tradeStatus === "TRADE_SUCCESS" || tradeStatus === "TRADE_FINISHED") && familyId) {
    await activateProPlan(familyId);
  }
  return new Response(ok ? "success" : "fail", { status: 200 });
}
