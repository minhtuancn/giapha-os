import { NextRequest } from "next/server";
import { verifyAuth } from "@/utils/api/auth";
import { parseEventInput } from "./input";
import { tenantScope } from "@/utils/api/permissions";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";
import { parsePagination, buildPaginationMeta } from "@/lib/api/pagination";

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

    const db = getDb(tenantScope(auth));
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

export async function POST(request: NextRequest) {
  const auth = await verifyAuth(request);
  if (!auth.valid) {
    return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  }
  if (!auth.familyId) {
    return errorResponse(request, "Missing family context — include x-family-id", "FORBIDDEN", 403);
  }

  const input = parseEventInput(await request.json().catch(() => null));
  if (!input) return errorResponse(request, "A name and a valid date are required", "VALIDATION_ERROR", 400);

  const { data: event, error } = await getDb(tenantScope(auth))
    .from("custom_events")
    .insert({ ...input, family_id: auth.familyId, created_by: auth.userId })
    .select("*")
    .single();
  if (error) {
    console.error("Failed to create event:", error);
    return errorResponse(request, "Failed to create event", "DB_ERROR", 500);
  }
  return jsonResponse(request, { event }, 201);
}
