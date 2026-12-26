// app/api/v1/webhooks/[id]/deliveries/route.ts
//
// GET /api/v1/webhooks/[id]/deliveries — list recent delivery attempts for a webhook (admin)
// Used for debugging and audit. Limited to last 100 deliveries.

import { NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { verifyAuth } from "@/utils/api/auth";
import { isFamilyAdmin, tenantScope } from "@/utils/api/permissions";
import { getCorsHeaders } from "@/utils/api/cors";

function jsonResponse(request: Request, data: unknown, status = 200) {
  return Response.json(data, { status, headers: getCorsHeaders(request, "GET, OPTIONS") });
}

function errorResponse(request: Request, error: string, code: string, status: number) {
  return Response.json({ error, code }, { status, headers: getCorsHeaders(request, "GET, OPTIONS") });
}

export async function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request, "GET, OPTIONS") });
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await verifyAuth(request);
  if (!auth.valid) return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  if (!isFamilyAdmin(auth)) return errorResponse(request, "Admin only", "FORBIDDEN", 403);

  const { id } = await params;
  const url = new URL(request.url);
  const limit = Math.min(parseInt(url.searchParams.get("limit") ?? "50"), 100);

  try {
    const db = getDb(tenantScope(auth));
    const { data, error } = await db
      .from("webhook_deliveries")
      .select(
        "id, webhook_id, event_type, response_status, response_body, error_message, duration_ms, attempt_count, created_at",
      )
      .eq("webhook_id", id)
      .order("created_at", { ascending: false })
      .limit(limit)
      .execute();

    if (error) return errorResponse(request, "DB error", "DB_ERROR", 500);
    return jsonResponse(request, { deliveries: data ?? [] });
  } catch (err) {
    console.error("[webhooks/[id]/deliveries GET] error:", err);
    return errorResponse(request, "Internal error", "INTERNAL_ERROR", 500);
  }
}
