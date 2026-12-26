import { NextRequest } from "next/server";
import { verifyAuth } from "@/utils/api/auth";
import { tenantScope } from "@/utils/api/permissions";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";
import { buildAlipayPayUrl, getAlipayConfig, isAlipayConfigured } from "@/lib/payment/alipay";

const PRO_PRICE_CNY = process.env.PRO_PRICE_CNY || "45.00";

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
    const cfg = getAlipayConfig();
    if (!isAlipayConfigured(cfg)) {
      return Response.json(
        { error: "Alipay chưa được cấu hình. Vui lòng liên hệ quản trị viên.", code: "ALIPAY_NOT_CONFIGURED" },
        { status: 503, headers: cors },
      );
    }
    const outTradeNo = familyId + ":pro:" + Date.now();
    const { url } = buildAlipayPayUrl({
      subject: "Nâng cấp gói Pro cho gia phả",
      outTradeNo,
      totalAmount: PRO_PRICE_CNY,
    });
    return Response.json({ paymentUrl: url, orderRef: outTradeNo, amountCny: PRO_PRICE_CNY, familyId }, { status: 200, headers: cors });
  } catch {
    return Response.json({ error: "Internal server error" }, { status: 500, headers: cors });
  }
}

export async function OPTIONS(request: NextRequest) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request, "POST, OPTIONS") });
}
