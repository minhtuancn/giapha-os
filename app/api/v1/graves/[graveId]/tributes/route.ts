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

// GET /api/v1/graves/[id]/tributes — public only for graves with public_memorial=true
export async function GET(request: NextRequest, { params }: { params: Promise<{ graveId: string }> }) {
  const { graveId } = await params;
  if (!graveId) return errorResponse(request, "graveId required", "VALIDATION_ERROR", 400);
  try {
    const db = getDb();
    // Privacy: only public memorial graves expose tributes to anonymous callers.
    const { data: grave } = await db
      .from("grave_records")
      .select("id, public_memorial")
      .eq("id", graveId)
      .maybeSingle();
    if (!grave || !(grave as { public_memorial?: boolean }).public_memorial) {
      return errorResponse(request, "Not found", "NOT_FOUND", 404);
    }
    const { data, error } = await db
      .from("grave_tributes")
      .select("*")
      .eq("graveId", graveId)
      .order("createdAt", { ascending: false })
      .limit(50)
      .execute();
    if (error) return errorResponse(request, "Failed to fetch tributes", "DB_ERROR", 500);
    return jsonResponse(request, { tributes: data || [] });
  } catch {
    return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500);
  }
}

// POST /api/v1/graves/[id]/tributes — public only for graves with public_memorial=true
export async function POST(request: NextRequest, { params }: { params: Promise<{ graveId: string }> }) {
  try {
    const body = await request.json();
    const { graveId } = await params;
    const kind = (body.kind || "incense").toString();
    const name = (body.name || "Khách viếng").toString().slice(0, 80);
    const message = (body.message || "").toString().slice(0, 500);
    if (!graveId) return errorResponse(request, "grave_id required", "VALIDATION_ERROR", 400);
    if (!["incense", "candle", "flower", "condolence"].includes(kind)) {
      return errorResponse(request, "Invalid kind", "VALIDATION_ERROR", 400);
    }
    const db = getDb();
    // Privacy: only public memorial graves accept anonymous tributes.
    const { data: grave } = await db
      .from("grave_records")
      .select("id, public_memorial")
      .eq("id", graveId)
      .maybeSingle();
    if (!grave || !(grave as { public_memorial?: boolean }).public_memorial) {
      return errorResponse(request, "Not found", "NOT_FOUND", 404);
    }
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
