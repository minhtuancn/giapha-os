import { NextRequest } from "next/server";
import { verifyAuth } from "@/utils/api/auth";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";

function jsonResponse(request: Request, data: unknown, status = 200) {
  return Response.json(data, { status, headers: getCorsHeaders(request, "GET, POST, PUT, DELETE, OPTIONS") });
}

function errorResponse(request: Request, error: string, code: string, status: number) {
  return Response.json({ error, code }, { status, headers: getCorsHeaders(request, "GET, POST, PUT, DELETE, OPTIONS") });
}

export async function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request, "GET, POST, PUT, DELETE, OPTIONS") });
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const familyId = request.headers ? request.headers.get("x-family-id") || undefined : undefined;
  const auth = await verifyAuth(request);
  if (!auth.valid) {
    return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  }

  try {
    const { id } = await params;
    const body = await request.json();
    const { content } = body;

    if (!content) {
      return errorResponse(request, "Content is required", "BAD_REQUEST", 400);
    }

    const db = getDb(familyId);
    
    // Check permission
    const { data: existing, error: checkError } = await db
      .from("story_comments")
      .select("author_id")
      .eq("id", id)
      .single();
      
    if (checkError || !existing) {
      return errorResponse(request, "Comment not found", "NOT_FOUND", 404);
    }

    const isAdminLevel = auth.userRole === "admin" || auth.profileRole === "admin";
    if (existing.author_id !== auth.userId! && !isAdminLevel) {
      return errorResponse(request, "Forbidden", "FORBIDDEN", 403);
    }

    const { data: comment, error } = await db
      .from("story_comments")
      .update({
        content,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select()
      .single();

    if (error) throw error;

    return jsonResponse(request, comment);
  } catch (error: any) {
    console.error("PUT /api/v1/story-comments/[id] error:", error);
    return errorResponse(request, error.message || "Internal server error", "INTERNAL_ERROR", 500);
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const familyId = request.headers ? request.headers.get("x-family-id") || undefined : undefined;
  const auth = await verifyAuth(request);
  if (!auth.valid) {
    return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  }

  try {
    const { id } = await params;
    const db = getDb(familyId);
    
    // Check permission
    const { data: existing, error: checkError } = await db
      .from("story_comments")
      .select("author_id")
      .eq("id", id)
      .single();
      
    if (checkError || !existing) {
      return errorResponse(request, "Comment not found", "NOT_FOUND", 404);
    }

    const isAdminLevel = auth.userRole === "admin" || auth.profileRole === "admin";
    if (existing.author_id !== auth.userId! && !isAdminLevel) {
      return errorResponse(request, "Forbidden", "FORBIDDEN", 403);
    }

    const { error } = await db.from("story_comments").delete().eq("id", id).execute();
    if (error) throw error;

    return jsonResponse(request, { success: true });
  } catch (error: any) {
    console.error("DELETE /api/v1/story-comments/[id] error:", error);
    return errorResponse(request, error.message || "Internal server error", "INTERNAL_ERROR", 500);
  }
}
