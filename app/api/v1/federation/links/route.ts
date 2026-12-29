import { SAME_PERSON } from "@/lib/family/kin";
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
  if (!auth.valid) return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  if (!auth.familyId) return errorResponse(request, "Forbidden: family context required", "FORBIDDEN", 403);
  const familyId = auth.familyId;

  try {
    const db = getDb(); // Need global db to query both source and target sides

    // Get all links where current family is either source or target
    const { data: links, error } = await db
      .from("family_links")
      .select("*, source_family:families!source_family_links(id, name, slug), target_family:families!target_family_links(id, name, slug), source_person:persons!source_person_links(id, full_name), target_person:persons!target_person_links(id, full_name)")
      .or(`source_family_id.eq.${familyId},target_family_id.eq.${familyId}`)
      .order("created_at", { ascending: false })
      .execute();

    if (error) throw error;

    // Nobody agreed on a "same person" link with the other family: only who belongs to both learns of it.
    const shown = (links ?? [])
      .filter((link: any) => link.connection_type !== SAME_PERSON || [link.source_family_id, link.target_family_id].every((id) => auth.familyIds?.includes(id)))
      .map((link: any) => ({ ...link, outgoing: link.source_family_id === familyId }));
    return jsonResponse(request, { links: shown }, 200);
  } catch (err: any) {
    console.error("GET /federation/links error:", err);
    return errorResponse(request, err.message || "Internal server error", "INTERNAL_ERROR", 500);
  }
}
