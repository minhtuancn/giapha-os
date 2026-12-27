import { NextRequest } from "next/server";
import { confirmVnpay, type VnpayOutcome } from "@/lib/payment/vnpay-confirm";

// The codes VNPay expects. It repeats the call until it gets 00 or 02.
const REPLIES: Record<VnpayOutcome, [code: string, message: string]> = {
  paid: ["00", "Confirm Success"],
  failed: ["00", "Confirm Success"],
  already_paid: ["02", "Order already confirmed"],
  not_found: ["01", "Order not found"],
  wrong_amount: ["04", "Invalid amount"],
  bad_signature: ["97", "Invalid signature"],
};

/** VNPay IPN: the server-to-server confirmation. Always answers with status 200. */
export async function GET(request: NextRequest) {
  let reply: [string, string];
  try {
    reply = REPLIES[await confirmVnpay(Object.fromEntries(request.nextUrl.searchParams))];
  } catch (error) {
    console.error("VNPay IPN failed:", error);
    reply = ["99", "Unknown error"];
  }
  return Response.json({ RspCode: reply[0], Message: reply[1] });
}
