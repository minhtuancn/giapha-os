import { NextRequest } from "next/server";
import { verifyAuth } from "@/utils/api/auth";
import { isFamilyEditor, tenantScope } from "@/utils/api/permissions";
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

export async function GET(request: NextRequest) {
  const auth = await verifyAuth(request);
  if (!auth.valid) {
    return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  }

  try {
    const url = new URL(request.url);
    const limit = Math.min(parseInt(url.searchParams.get("limit") || "100"), 10000);
    const orderBy = url.searchParams.get("order_by") || "display_order";

    const db = getDb(tenantScope(auth));
    const { data: branches, error } = await db
      .from("branches")
      .select("*")
      .order(orderBy, { ascending: true })
      .limit(limit)
      .execute();

    if (error) {
      console.error("DB error:", error);
      return errorResponse(request, "Failed to fetch branches", "DB_ERROR", 500);
    }

    return Response.json(
      { branches: branches || [] },
      {
        status: 200,
        headers: {
          ...getCorsHeaders(request, "GET, POST, OPTIONS"),
          "Cache-Control": "private, no-cache",
        },
      }
    );
  } catch (err) {
    console.error("Error fetching branches:", err);
    return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500);
  }
}

export async function POST(request: NextRequest) {
  const auth = await verifyAuth(request);
  if (!auth.valid) return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  if (!isFamilyEditor(auth)) return errorResponse(request, "Insufficient permissions", "FORBIDDEN", 403);

  try {
    const body = await request.json();
    const name = typeof body.name === "string" ? body.name.trim().slice(0, 120) : "";
    if (!name) return errorResponse(request, "Branch name required", "VALIDATION_ERROR", 400);

    const db = getDb(tenantScope(auth));
    const { data, error } = await db.from("branches").insert([{
      name,
      description: body.description || null,
      display_order: body.display_order || 0,
      color: body.color || null,
      icon: body.icon || null,
      root_person_id: body.root_person_id || null,
    }]).select("*").single();

    if (error) return errorResponse(request, "Failed to create branch", "DB_ERROR", 500);
    return jsonResponse(request, { branch: data }, 201);
  } catch {
    return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500);
  }
}
