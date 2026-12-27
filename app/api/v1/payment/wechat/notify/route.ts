import { NextRequest } from "next/server";
import { getWechatConfig, wechatVerifyCallback, wechatDecryptResource } from "@/lib/payment/wechat";
import { settleOrder } from "@/lib/payment/orders";

/** WeChat Pay v3 notify — POST with signature headers + AES-GCM resource. */
export async function POST(request: NextRequest) {
  const body = await request.text();
  const cfg = getWechatConfig();
  const timestamp = request.headers.get("wechatpay-timestamp") || "";
  const nonce = request.headers.get("wechatpay-nonce") || "";
  const signature = request.headers.get("wechatpay-signature") || "";
  const ok = wechatVerifyCallback({ timestamp, nonce, body, signature, platformPublicKey: cfg.platformPublicKey });
  if (!ok) {
    return Response.json({ code: "FAIL", message: "签名错误" }, { status: 401 });
  }
  try {
    const json = JSON.parse(body);
    const resource = json.resource || {};
    const plain = wechatDecryptResource({
      ciphertext: resource.ciphertext || "",
      nonce: resource.nonce || "",
      associatedData: resource.associated_data || "",
      apiV3Key: cfg.apiV3Key,
    });
    if (!plain) return Response.json({ code: "FAIL", message: "解密失败" }, { status: 400 });
    const data = JSON.parse(plain);
    if (data.trade_state === "SUCCESS") {
      const result = await settleOrder({
        orderRef: String(data.out_trade_no ?? ""),
        provider: "wechat",
        amount: Number(data.amount?.total),
        providerRef: data.transaction_id,
      });
      if (result === "not_found" || result === "wrong_amount") {
        return Response.json({ code: "FAIL", message: result }, { status: 400 });
      }
    }
    return Response.json({ code: "SUCCESS", message: "成功" }, { status: 200 });
  } catch {
    return Response.json({ code: "FAIL", message: "解析失败" }, { status: 400 });
  }
}
