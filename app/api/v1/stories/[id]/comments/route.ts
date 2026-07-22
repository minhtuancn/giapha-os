import { NextRequest } from "next/server";
import { verifyAuth } from "@/utils/api/auth";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";

function jsonResponse(request: Request, data: unknown, status = 200) {
  return Response.json(data, { status, headers: getCorsHeaders(request, "GET, POST, OPTIONS") });
}

function errorResponse(request: Request, error: string, code: string, status: number) {
  return Response.json({ error, code }, { status, headers: getCorsHeaders(request, "GET, POST, OPTIONS") });
}

export async function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request, "GET, POST, OPTIONS") });
}

export async function GET(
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
    
    const { data: comments, error } = await db
      .from("story_comments")
      .select("*, author:profiles(id, role, linked_person_id)")
      .eq("story_id", id)
      .order("created_at", { ascending: true })
      .execute();

    if (error) throw error;

    return jsonResponse(request, { comments: comments || [] });
  } catch (error: any) {
    console.error("GET /api/v1/stories/[id]/comments error:", error);
    return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500);
  }
}

export async function POST(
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
      return errorResponse(request, "content is required", "BAD_REQUEST", 400);
    }

    const db = getDb(familyId);
    
    // Check if story exists
    const { data: story, error: storyError } = await db
      .from("stories")
      .select("id")
      .eq("id", id)
      .single();
      
    if (storyError || !story) {
      return errorResponse(request, "Story not found", "NOT_FOUND", 404);
    }

    const { data: comment, error } = await db
      .from("story_comments")
      .insert({
        story_id: id,
        content,
        author_id: auth.userId!,
      })
      .select("*, author:profiles(id, role, linked_person_id)")
      .single();

    if (error) throw error;

    return jsonResponse(request, comment, 201);
  } catch (error: any) {
    console.error("POST /api/v1/stories/[id]/comments error:", error);
    return errorResponse(request, error.message || "Internal server error", "INTERNAL_ERROR", 500);
  }
}
