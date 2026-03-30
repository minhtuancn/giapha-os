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
  const auth = await verifyAuth(request);
  if (!auth.valid) {
    return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  }

  try {
    const url = new URL(request.url);
    const limit = Math.min(parseInt(url.searchParams.get("limit") || "100"), 10000);

    const db = getDb();
    const { data: events, error } = await db
      .from("custom_events")
      .select("*")
      .order("event_date", { ascending: true })
      .limit(limit)
      .execute();

    if (error) {
      console.error("DB error:", error);
      return errorResponse(request, "Failed to fetch events", "DB_ERROR", 500);
    }

    return jsonResponse(request, { events: events || [] });
  } catch (err) {
    console.error("Error fetching events:", err);
    return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500);
  }
}
