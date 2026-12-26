import { NextRequest } from "next/server";
import { verifyAuth } from "@/utils/api/auth";
import { isFamilyAdmin, tenantScope } from "@/utils/api/permissions";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";
import crypto from "crypto";

function jsonResponse(request: Request, data: unknown, status = 200) {
  return Response.json(data, { status, headers: getCorsHeaders(request, "GET, POST, OPTIONS") });
}

function errorResponse(request: Request, error: string, code: string, status: number) {
  return Response.json({ error, code }, { status, headers: getCorsHeaders(request, "GET, POST, OPTIONS") });
}

export async function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request, "GET, POST, OPTIONS") });
}

function generateInviteCode(): string {
  // Generates something like LINK-A8F9-2X3B
  const rand = crypto.randomBytes(4).toString("hex").toUpperCase();
  return `LINK-${rand.substring(0, 4)}-${rand.substring(4, 8)}`;
}

export async function POST(request: NextRequest) {
  const auth = await verifyAuth(request);
  if (!auth.valid) return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  if (!isFamilyAdmin(auth)) return errorResponse(request, "Forbidden: admin only", "FORBIDDEN", 403);
  if (!auth.familyId) return errorResponse(request, "Forbidden: family context required", "FORBIDDEN", 403);
  const familyId = auth.familyId;

  try {
    const body = await request.json();
    const { source_person_id, connection_type } = body;

    if (!source_person_id || !connection_type) {
      return errorResponse(request, "source_person_id and connection_type are required", "BAD_REQUEST", 400);
    }

    const db = getDb(tenantScope(auth));
    
    // Verify person belongs to family
    const { data: person } = await db.from("persons").select("id").eq("id", source_person_id).eq("family_id", familyId).single();
    if (!person) {
      return errorResponse(request, "Person not found in this family", "NOT_FOUND", 404);
    }

    const inviteCode = generateInviteCode();

    const { data: link, error } = await db
      .from("family_links")
      .insert({
        source_family_id: familyId,
        source_person_id,
        connection_type,
        invite_code: inviteCode,
        status: "pending"
      })
      .select()
      .single();

    if (error) throw error;

    return jsonResponse(request, { link }, 201);
  } catch (err: any) {
    console.error("POST /federation/invites error:", err);
    return errorResponse(request, err.message || "Internal server error", "INTERNAL_ERROR", 500);
  }
}

export async function GET(request: NextRequest) {
  // Public endpoint but you need the code
  try {
    const url = new URL(request.url);
    const code = url.searchParams.get("code");

    if (!code) {
      return errorResponse(request, "Missing code", "BAD_REQUEST", 400);
    }

    // Bypass family filter because we are querying globally for an invite code
    const db = getDb(); 

    const { data: link, error } = await db
      .from("family_links")
      .select("*, source_person:persons!source_person_links(full_name, birth_year), source_family:families!source_family_links(name)")
      .eq("invite_code", code)
      .eq("status", "pending")
      .single();

    if (error || !link) {
      return errorResponse(request, "Invalid or expired invite code", "NOT_FOUND", 404);
    }

    return jsonResponse(request, { link });
  } catch (err: any) {
    console.error("GET /federation/invites error:", err);
    return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500);
  }
}
