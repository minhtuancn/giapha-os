import { NextRequest } from "next/server";
import { verifyAuth } from "@/utils/api/auth";
import { isFamilyAdmin, tenantScope } from "@/utils/api/permissions";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";

function errorResponse(request: Request, error: string, code: string, status: number) { return Response.json({ error, code }, { status, headers: getCorsHeaders(request, "GET, PATCH, OPTIONS") }); }
export async function OPTIONS(request: Request) { return new Response(null, { status: 204, headers: getCorsHeaders(request, "GET, PATCH, OPTIONS") }); }

export async function GET(request: NextRequest) {
  const auth = await verifyAuth(request);
  if (!auth.valid || !isFamilyAdmin(auth)) return errorResponse(request, "Insufficient permissions", "FORBIDDEN", 403);
  const status = request.nextUrl.searchParams.get("status") || "open";
  try {
    const db = getDb(tenantScope(auth));
    let query = db.from("post_reports").select("*, post:posts(id, content, family_id), reporter:profiles(id, role, linked_person_id)").order("created_at", { ascending: false });
    if (status !== "all") query = query.eq("status", status);
    const { data, error } = await query.execute();
    if (error) return errorResponse(request, "Failed to fetch reports", "DB_ERROR", 500);
    // Reports carry no family: the scoped `post` embed is null for other families.
    return Response.json({ reports: (data || []).filter((report) => report.post) }, { status: 200, headers: getCorsHeaders(request, "GET, PATCH, OPTIONS") });
  } catch { return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500); }
}

export async function PATCH(request: NextRequest) {
  const auth = await verifyAuth(request);
  if (!auth.valid || !isFamilyAdmin(auth)) return errorResponse(request, "Insufficient permissions", "FORBIDDEN", 403);
  const id = request.nextUrl.searchParams.get("id");
  if (!id) return errorResponse(request, "id required", "VALIDATION_ERROR", 400);
  try {
    const body = await request.json();
    const status = body.status === "resolved" || body.status === "dismissed" ? body.status : null;
    if (!status) return errorResponse(request, "status must be resolved or dismissed", "VALIDATION_ERROR", 400);
    const db = getDb(tenantScope(auth));
    const { data: report } = await db.from("post_reports").select("post_id").eq("id", id).maybeSingle();
    const { data: post } = report
      ? await db.from("posts").select("id").eq("id", report.post_id).maybeSingle()
      : { data: null };
    if (!post) return errorResponse(request, "Report not found", "NOT_FOUND", 404);
    const { data, error } = await db.from("post_reports").update({ status }).eq("id", id).select("*").single();
    if (error) return errorResponse(request, "Failed to update report", "DB_ERROR", 500);
    return Response.json({ report: data }, { status: 200, headers: getCorsHeaders(request, "GET, PATCH, OPTIONS") });
  } catch { return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500); }
}
