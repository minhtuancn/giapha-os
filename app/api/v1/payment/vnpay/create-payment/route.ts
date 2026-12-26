import { NextRequest } from "next/server";
import { verifyAuth } from "@/utils/api/auth";
import { tenantScope } from "@/utils/api/permissions";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";
import { buildVnpayPaymentUrl, getVnpayConfig, isVnpayConfigured } from "@/lib/payment/vnpay";

const PRO_PRICE_VND = Number(process.env.PRO_PRICE_VND || 199000);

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
    // User must be a member of the family.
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

    const cfg = getVnpayConfig();
    if (!isVnpayConfigured(cfg)) {
      return Response.json(
        { error: "VNPay chưa được cấu hình. Vui lòng liên hệ quản trị viên.", code: "VNPAY_NOT_CONFIGURED" },
        { status: 503, headers: cors },
      );
    }

    // Order reference: familyId:plan:ts — the return/IPN handler parses it.
    const orderRef = familyId + ":pro:" + Date.now();
    const { url } = buildVnpayPaymentUrl({
      amountVnd: PRO_PRICE_VND,
      orderInfo: "Nang cap goi Pro cho gia pha (ma ho: " + familyId.slice(0, 8) + ")",
      orderRef,
      locale: "vn",
    });

    return Response.json(
      { paymentUrl: url, orderRef, amountVnd: PRO_PRICE_VND, familyId },
      { status: 200, headers: cors },
    );
  } catch {
    return Response.json({ error: "Internal server error" }, { status: 500, headers: cors });
  }
}

export async function OPTIONS(request: NextRequest) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request, "POST, OPTIONS") });
}
