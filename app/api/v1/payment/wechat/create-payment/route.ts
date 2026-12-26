import { NextRequest } from "next/server";
import { verifyAuth } from "@/utils/api/auth";
import { tenantScope } from "@/utils/api/permissions";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";
import { getWechatConfig, isWechatConfigured, wechatAuthHeader } from "@/lib/payment/wechat";

const PRO_PRICE_CNY_FEN = Number(process.env.PRO_PRICE_CNY_FEN || 4500); // fen (45.00 CNY)

/**
 * WeChat Pay v3 — Native payment: creates a prepay transaction via the
 * merchant API and returns a QR code_url. Requires real merchant keys.
 */
export async function POST(request: NextRequest) {
  const cors = getCorsHeaders(request, "POST, OPTIONS");
  const auth = await verifyAuth(request);
  if (!auth.valid) {
    return Response.json({ error: "Unauthorized" }, { status: 401, headers: cors });
  }
  try {
    const body = await request.json();
    const familyId = (body?.family_id as string) || undefined;
    if (!familyId) {
      return Response.json({ error: "family_id is required" }, { status: 400, headers: cors });
    }
    const db = getDb(tenantScope(auth));
    const { data: membership } = await db
      .from("family_members")
      .select("family_id, role")
      .eq("user_id", auth.userId)
      .eq("family_id", familyId)
      .maybeSingle();
    if (!membership) {
      return Response.json({ error: "Forbidden" }, { status: 403, headers: cors });
    }
    const cfg = getWechatConfig();
    if (!isWechatConfigured(cfg)) {
      return Response.json(
        { error: "WeChat Pay chưa được cấu hình. Vui lòng liên hệ quản trị viên.", code: "WECHAT_NOT_CONFIGURED" },
        { status: 503, headers: cors },
      );
    }
    const outTradeNo = familyId + ":pro:" + Date.now();
    const bodyPayload = JSON.stringify({
      appid: cfg.appId,
      mchid: cfg.mchId,
      description: "Nâng cấp gói Pro cho gia phả",
      out_trade_no: outTradeNo,
      notify_url: cfg.notifyUrl,
      amount: { total: PRO_PRICE_CNY_FEN, currency: "CNY" },
    });
    const authHeader = wechatAuthHeader({
      method: "POST",
      urlPath: "/v3/pay/transactions/native",
      body: bodyPayload,
      mchId: cfg.mchId,
      serial: cfg.merchantSerial,
      privateKey: cfg.merchantPrivateKey,
    });
    const upstream = await fetch("https://api.mch.weixin.qq.com/v3/pay/transactions/native", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: authHeader,
        "User-Agent": "giapha-os",
      },
      body: bodyPayload,
    });
    const up = await upstream.json().catch(() => ({}));
    if (!upstream.ok || !up.code_url) {
      return Response.json(
        { error: "WeChat Pay API error: " + (up.message || upstream.status), code: "WECHAT_API_ERROR" },
        { status: 502, headers: cors },
      );
    }
    return Response.json({ qrCodeUrl: up.code_url, orderRef: outTradeNo, familyId }, { status: 200, headers: cors });
  } catch {
    return Response.json({ error: "Internal server error" }, { status: 500, headers: cors });
  }
}

export async function OPTIONS(request: NextRequest) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request, "POST, OPTIONS") });
}
