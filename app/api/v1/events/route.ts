import { NextRequest } from "next/server";
import { verifyAuth } from "@/utils/api/auth";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";
import { parsePagination, buildPaginationMeta } from "@/lib/api/pagination";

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

  try {
    const url = new URL(request.url);
    const { limit, cursorCreatedAt, cursorId } = parsePagination({
      cursor: url.searchParams.get("cursor") || undefined,
      limit: parseInt(url.searchParams.get("limit") || "50"),
    });

    const db = getDb(familyId);
    let query = db.from("custom_events").select("*");

    if (cursorCreatedAt && cursorId) {
      query = query.or(`created_at.lt.${cursorCreatedAt},and(created_at.eq.${cursorCreatedAt},id.lt.${cursorId})`);
    }

    const { data: events, error } = await query
      .order("created_at", { ascending: false })
      .limit(limit + 1)
      .execute();

    if (error) {
      console.error("DB error:", error);
      return errorResponse(request, "Failed to fetch events", "DB_ERROR", 500);
    }

    const pagination = buildPaginationMeta(events || [], limit);
    const data = pagination.hasMore ? (events || []).slice(0, limit) : (events || []);

    return jsonResponse(request, { events: data, pagination });
  } catch (err) {
    console.error("Error fetching events:", err);
    return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500);
  }
}
