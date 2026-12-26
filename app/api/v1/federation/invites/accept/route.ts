import { NextRequest } from "next/server";
import { verifyAuth } from "@/utils/api/auth";
import { isFamilyAdmin } from "@/utils/api/permissions";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";

function jsonResponse(request: Request, data: unknown, status = 200) {
  return Response.json(data, { status, headers: getCorsHeaders(request, "POST, OPTIONS") });
}

function errorResponse(request: Request, error: string, code: string, status: number) {
  return Response.json({ error, code }, { status, headers: getCorsHeaders(request, "POST, OPTIONS") });
}

export async function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request, "POST, OPTIONS") });
}

export async function POST(request: NextRequest) {
  const auth = await verifyAuth(request);
  if (!auth.valid) return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  if (!isFamilyAdmin(auth)) return errorResponse(request, "Forbidden: admin only", "FORBIDDEN", 403);
  if (!auth.familyId) return errorResponse(request, "Forbidden: family context required", "FORBIDDEN", 403);
  const targetFamilyId = auth.familyId;

  try {
    const body = await request.json();
    const { code, target_person_id } = body;

    if (!code || !target_person_id) {
      return errorResponse(request, "code and target_person_id are required", "BAD_REQUEST", 400);
    }

    const db = getDb(); // use global db to access links

    // 1. Find the invite link
    const { data: link, error: findError } = await db
      .from("family_links")
      .select("*")
      .eq("invite_code", code)
      .eq("status", "pending")
      .single();

    if (findError || !link) {
      return errorResponse(request, "Invalid or expired invite code", "NOT_FOUND", 404);
    }

    if (link.source_family_id === targetFamilyId) {
      return errorResponse(request, "Cannot accept an invite from your own family", "BAD_REQUEST", 400);
    }

    // 2. Verify target_person_id belongs to target_family_id
    const { data: person, error: personError } = await db
      .from("persons")
      .select("id")
      .eq("id", target_person_id)
      .eq("family_id", targetFamilyId)
      .single();

    if (personError || !person) {
      return errorResponse(request, "Target person not found in your family", "NOT_FOUND", 404);
    }

    // 3. Update the link status
    const { data: updatedLink, error: updateError } = await db
      .from("family_links")
      .update({
        target_family_id: targetFamilyId,
        target_person_id,
        status: "active",
        updated_at: new Date().toISOString()
      })
      .eq("id", link.id)
      .select()
      .single();

    if (updateError) throw updateError;

    return jsonResponse(request, { link: updatedLink }, 200);
  } catch (err: any) {
    console.error("POST /federation/invites/accept error:", err);
    return errorResponse(request, err.message || "Internal server error", "INTERNAL_ERROR", 500);
  }
}
