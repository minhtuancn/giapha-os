import { NextRequest } from "next/server";
import { verifyAuth, hasFamilyAccess } from "@/utils/api/auth";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";
import { rateLimitMiddleware, getClientIp } from "@/utils/api/rateLimit";

function jsonResponse(request: Request, data: unknown, status = 200) {
  return Response.json(data, { status, headers: getCorsHeaders(request, "GET, POST, OPTIONS") });
}

function errorResponse(request: Request, error: string, code: string, status: number) {
  return Response.json({ error, code }, { status, headers: getCorsHeaders(request, "GET, POST, OPTIONS") });
}

export async function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request, "GET, POST, OPTIONS") });
}

export async function GET(request: NextRequest) {
  const familyId = request.headers ? request.headers.get("x-family-id") || undefined : undefined;
  const ip = getClientIp(request);
  const rateLimit = rateLimitMiddleware(`stories:${ip}`);
  if (!rateLimit.allowed) {
    return Response.json(
      { error: "Too many requests", code: "RATE_LIMITED" },
      {
        status: 429,
        headers: {
          "Retry-After": "60",
          "X-RateLimit-Remaining": String(rateLimit.remaining),
          ...getCorsHeaders(request, "GET, POST, OPTIONS"),
        },
      },
    );
  }

  const auth = await verifyAuth(request);
  if (!auth.valid) {
    return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  }

  try {
    const url = new URL(request.url);
    const personId = url.searchParams.get("person_id");

    if (!personId) {
      return errorResponse(request, "Missing person_id", "BAD_REQUEST", 400);
    }

    const db = getDb(familyId);

    // Tenant isolation: the person must belong to a family the caller can read.
    const { data: person } = await db
      .from("persons")
      .select("family_id")
      .eq("id", personId)
      .single();
    if (!person || !hasFamilyAccess(auth, (person as { family_id?: string | null }).family_id)) {
      return errorResponse(request, "Not a member of this family", "FORBIDDEN", 403);
    }

    const query = db
      .from("stories")
      .select("*, author:profiles(id, role, linked_person_id), comments:story_comments(count)")
      .eq("person_id", personId)
      .order("created_at", { ascending: false });

    const { data: stories, error } = await query.execute();

    if (error) {
      throw error;
    }

    return jsonResponse(request, { stories: stories || [] });
  } catch (error: any) {
    console.error("GET /api/v1/stories error:", error);
    return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500);
  }
}

export async function POST(request: NextRequest) {
  const familyId = request.headers ? request.headers.get("x-family-id") || undefined : undefined;
  const ip = getClientIp(request);
  const rateLimit = rateLimitMiddleware(`stories:post:${ip}`);
  if (!rateLimit.allowed) {
    return errorResponse(request, "Too many requests", "RATE_LIMITED", 429);
  }

  const auth = await verifyAuth(request);
  if (!auth.valid) {
    return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  }

  try {
    const body = await request.json();
    const { person_id, title, content } = body;

    if (!person_id || !content) {
      return errorResponse(request, "person_id and content are required", "BAD_REQUEST", 400);
    }

    const db = getDb(familyId);

    // Tenant isolation: only members of the person's family may post stories.
    const { data: person } = await db
      .from("persons")
      .select("family_id")
      .eq("id", person_id)
      .single();
    if (!person || !hasFamilyAccess(auth, (person as { family_id?: string | null }).family_id)) {
      return errorResponse(request, "Not a member of this family", "FORBIDDEN", 403);
    }

    const { data: story, error } = await db
      .from("stories")
      .insert({
        person_id,
        title: title || null,
        author_id: auth.userId!,
      })
      .select()
      .single();

    if (error) {
      throw error;
    }

    return jsonResponse(request, story, 201);
  } catch (error: any) {
    console.error("POST /api/v1/stories error:", error);
    return errorResponse(request, error.message || "Internal server error", "INTERNAL_ERROR", 500);
  }
}
