import { NextRequest } from "next/server";
import { verifyAuth } from "@/utils/api/auth";
import { isFamilyAdmin } from "@/utils/api/permissions";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";

function jsonResponse(request: Request, data: unknown, status = 200) {
  return Response.json(data, { status, headers: getCorsHeaders(request, "DELETE, OPTIONS") });
}

function errorResponse(request: Request, error: string, code: string, status: number) {
  return Response.json({ error, code }, { status, headers: getCorsHeaders(request, "DELETE, OPTIONS") });
}

export async function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request, "DELETE, OPTIONS") });
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await verifyAuth(request);
  if (!auth.valid) return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  if (!isFamilyAdmin(auth)) return errorResponse(request, "Forbidden: admin only", "FORBIDDEN", 403);
  if (!auth.familyId) return errorResponse(request, "Forbidden: family context required", "FORBIDDEN", 403);
  
  const familyId = auth.familyId;

  try {
    const { id } = await params;
    const db = getDb(); // global scope

    // Check if link exists and belongs to family
    const { data: link, error: findError } = await db
      .from("family_links")
      .select("*")
      .eq("id", id)
      .single();

    if (findError || !link) {
      return errorResponse(request, "Link not found", "NOT_FOUND", 404);
    }

    if (link.source_family_id !== familyId && link.target_family_id !== familyId) {
      return errorResponse(request, "Forbidden: link does not belong to your family", "FORBIDDEN", 403);
    }

    // Delete link
    const { error: deleteError } = await db
      .from("family_links")
      .delete()
      .eq("id", id)
      .execute();

    if (deleteError) throw deleteError;

    return jsonResponse(request, { success: true }, 200);
  } catch (err: any) {
    console.error("DELETE /federation/links/[id] error:", err);
    return errorResponse(request, err.message || "Internal server error", "INTERNAL_ERROR", 500);
  }
}
