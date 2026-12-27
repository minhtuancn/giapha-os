import { failOrder, findOrder, settleOrder } from "./orders";
import { getVnpayConfig, isVnpayConfigured, verifyVnpayCallback } from "./vnpay";

/** What a VNPay message says about our order. Both the IPN and the return page use it. */
export type VnpayOutcome = "paid" | "already_paid" | "failed" | "not_found" | "wrong_amount" | "bad_signature";

export async function confirmVnpay(params: Record<string, string>): Promise<VnpayOutcome> {
  const config = getVnpayConfig();
  if (!isVnpayConfigured(config) || !verifyVnpayCallback(params, config.hashSecret)) return "bad_signature";

  const orderRef = params.vnp_TxnRef ?? "";
  const amount = Number(params.vnp_Amount) / 100;
  if (params.vnp_ResponseCode === "00" && (params.vnp_TransactionStatus ?? "00") === "00") {
    return settleOrder({ orderRef, provider: "vnpay", amount, providerRef: params.vnp_TransactionNo });
  }

  const order = await findOrder(orderRef, "vnpay");
  if (!order) return "not_found";
  if (order.amount !== amount) return "wrong_amount";
  if (order.status === "paid") return "already_paid";
  await failOrder(orderRef, "vnpay");
  return "failed";
}
