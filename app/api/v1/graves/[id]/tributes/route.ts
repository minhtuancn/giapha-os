import { NextRequest } from "next/server";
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

// GET /api/v1/graves/[id]/tributes?graveId=xxx — công khai, không cần auth
export async function GET(request: NextRequest) {
  const graveId = request.nextUrl.searchParams.get("graveId") || request.nextUrl.searchParams.get("id");
  if (!graveId) return errorResponse(request, "graveId required", "VALIDATION_ERROR", 400);
  try {
    const db = getDb();
    const { data, error } = await db
      .from("grave_tributes")
      .select("*")
      .eq("grave_id", graveId)
      .order("created_at", { ascending: false })
      .limit(50)
      .execute();
    if (error) return errorResponse(request, "Failed to fetch tributes", "DB_ERROR", 500);
    return jsonResponse(request, { tributes: data || [] });
  } catch {
    return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500);
  }
}

// POST /api/v1/graves/[id]/tributes — công khai, không cần auth
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const graveId = body.grave_id || request.nextUrl.searchParams.get("graveId") || request.nextUrl.searchParams.get("id");
    const kind = (body.kind || "incense").toString();
    const name = (body.name || "Khách viếng").toString().slice(0, 80);
    const message = (body.message || "").toString().slice(0, 500);
    if (!graveId) return errorResponse(request, "grave_id required", "VALIDATION_ERROR", 400);
    if (!["incense", "candle", "flower", "condolence"].includes(kind)) {
      return errorResponse(request, "Invalid kind", "VALIDATION_ERROR", 400);
    }
    const db = getDb();
    const { data, error } = await db
      .from("grave_tributes")
      .insert([{ grave_id: graveId, kind, name, message }])
      .select("*")
      .single();
    if (error) return errorResponse(request, "Failed to add tribute", "DB_ERROR", 500);
    return jsonResponse(request, { tribute: data }, 201);
  } catch {
    return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500);
  }
}
