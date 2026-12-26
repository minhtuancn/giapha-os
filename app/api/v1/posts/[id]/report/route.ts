import { NextRequest } from "next/server";
import { verifyAuth, hasFamilyAccess } from "@/utils/api/auth";
import { tenantScope } from "@/utils/api/permissions";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";

function errorResponse(request: Request, error: string, code: string, status: number) { return Response.json({ error, code }, { status, headers: getCorsHeaders(request, "POST, OPTIONS") }); }
export async function OPTIONS(request: Request) { return new Response(null, { status: 204, headers: getCorsHeaders(request, "POST, OPTIONS") }); }

// POST /api/v1/posts/[id]/report — report a post for family admin review.
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await verifyAuth(request);
  if (!auth.valid) return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  try {
    const { id } = await params; const body = await request.json();
    const reason = (body.reason || "").toString().trim();
    if (!reason || reason.length > 500) return errorResponse(request, "Reason required", "VALIDATION_ERROR", 400);
    const db = getDb(tenantScope(auth));
    const { data: post } = await db.from("posts").select("family_id").eq("id", id).maybeSingle();
    if (!post || !hasFamilyAccess(auth, (post as { family_id?: string }).family_id)) return errorResponse(request, "Not a member of this family", "FORBIDDEN", 403);
    const { error } = await db.from("post_reports").insert([{ post_id: id, reporter_id: auth.userId!, reason }]).execute();
    if (error) return errorResponse(request, "Already reported or failed", "DB_ERROR", 500);
    return Response.json({ ok: true }, { status: 201, headers: getCorsHeaders(request, "POST, OPTIONS") });
  } catch { return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500); }
}
