import { NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { readRespects } from "@/lib/graves/visit";
import { getCorsHeaders } from "@/utils/api/cors";
import { checkRateLimit, getClientIp } from "@/utils/api/rateLimit";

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
      .select("id, kind, offering, name, message, created_at")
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

// POST /api/v1/graves/[id]/tributes — public only for graves with public_memorial=true
export async function POST(request: NextRequest, { params }: { params: Promise<{ graveId: string }> }) {
  try {
    if (!checkRateLimit(`tribute:${getClientIp(request)}`, { maxTokens: 12, refillRate: 0.1, windowMs: 60_000 }).allowed) {
      return errorResponse(request, "Too many requests", "RATE_LIMITED", 429);
    }
    const body = await request.json().catch(() => null);
    const { graveId } = await params;
    const respects = readRespects(body);
    if (!graveId || !respects) return errorResponse(request, "Invalid tribute", "VALIDATION_ERROR", 400);
    const name = (typeof body.name === "string" ? body.name.trim().slice(0, 80) : "") || "Khách viếng";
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
      .insert([{ grave_id: graveId, name, ...respects }])
      .select("id, kind, offering, name, message, created_at")
      .single();
    if (error) return errorResponse(request, "Failed to add tribute", "DB_ERROR", 500);
    return jsonResponse(request, { tribute: data }, 201);
  } catch {
    return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500);
  }
}
