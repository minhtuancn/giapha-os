import { NextRequest } from "next/server";
import { verifyAuth } from "@/utils/api/auth";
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
  { params }: { params: Promise<{ graveId: string; photoId: string }> }
) {
  const familyId = request.headers ? request.headers.get("x-family-id") || undefined : undefined;
  const auth = await verifyAuth(request);
  if (!auth.valid) {
    return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  }
  const isAdminLevel = auth.userRole === "owner" || auth.userRole === "admin" || auth.userRole === "editor" || auth.profileRole === "admin" || auth.profileRole === "editor";
  if (!isAdminLevel) {
    return errorResponse(request, "Insufficient permissions", "FORBIDDEN", 403);
  }

  try {
    const { graveId, photoId } = await params;

    const db = getDb(familyId);

    // Verify photo exists and belongs to this grave
    const { data: photo } = await db
      .from("grave_photos")
      .select("id")
      .eq("id", photoId)
      .eq("grave_id", graveId)
      .single();

    if (!photo) {
      return errorResponse(request, "Photo not found", "NOT_FOUND", 404);
    }

    const { error } = await db
      .from("grave_photos")
      .delete()
      .eq("id", photoId)
      .execute();

    if (error) {
      console.error("DB error:", error);
      return errorResponse(request, "Failed to delete photo", "DB_ERROR", 500);
    }

    return jsonResponse(request, { success: true });
  } catch (err) {
    console.error("Error deleting grave photo:", err);
    return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500);
  }
}
