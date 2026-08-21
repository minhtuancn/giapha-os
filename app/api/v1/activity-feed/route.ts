import { NextRequest } from "next/server";
import { verifyAuth } from "@/utils/api/auth";
import { getDb } from "@/lib/db";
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

export async function GET(request: NextRequest) {
  const familyId = request.headers ? request.headers.get("x-family-id") || undefined : undefined;
  const auth = await verifyAuth(request);
  if (!auth.valid) {
    return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  }
  // Tenant isolation: reject unscoped requests (would scan every family).
  if (!auth.familyId) {
    return errorResponse(request, "Missing family context — include x-family-id", "FORBIDDEN", 403);
  }

  try {
    const url = new URL(request.url);
    const limit = Math.min(parseInt(url.searchParams.get("limit") || "30"), 100);

    const db = getDb(familyId);
    // Feed rows are scoped to the caller family via the tenant adapter; join
    // subject person names for display.
    const { data: raw, error } = await db
      .from("activity_feed")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(limit)
      .execute();

    const activities = raw || [];
    if (activities.length > 0) {
      const personIds = [...new Set(activities
        .map((a: { subject_person_id?: string | null }) => a.subject_person_id)
        .filter(Boolean))];
      if (personIds.length > 0) {
        const { data: persons } = await db
          .from("persons")
          .select("id, full_name")
          .in("id", personIds)
          .execute();
        const personMap = new Map((persons ?? []).map((p: { id: string; full_name: string }) => [p.id, p.full_name]));
        for (const a of activities as Array<{ subject_person_id?: string | null; person_name?: string | null }>) {
          if (a.subject_person_id && personMap.has(a.subject_person_id)) {
            a.person_name = personMap.get(a.subject_person_id) ?? null;
          }
        }
      }
    }

    if (error) {
      console.error("DB error:", error);
      return errorResponse(request, "Failed to fetch activity feed", "DB_ERROR", 500);
    }

    return jsonResponse(request, { activities: activities || [] });
  } catch (err) {
    console.error("Error fetching activity feed:", err);
    return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500);
  }
}
