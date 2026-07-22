import { NextRequest } from "next/server";
import { verifyAuth } from "@/utils/api/auth";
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

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const familyId = request.headers ? request.headers.get("x-family-id") || undefined : undefined;
  const auth = await verifyAuth(request);
  if (!auth.valid) {
    return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  }

  try {
    const { id } = await params;
    const db = getDb(familyId);
    
    // Check if person exists
    const { data: person, error: personError } = await db
      .from("persons")
      .select("id")
      .eq("id", id)
      .single();
      
    if (personError || !person) {
      return errorResponse(request, "Person not found", "NOT_FOUND", 404);
    }

    // Check if already verified
    const { data: existing, error: _checkError } = await db
      .from("person_verifications")
      .select("id")
      .eq("person_id", id)
      .eq("verifier_id", auth.userId!)
      .single();

    if (existing) {
      // Toggle off: unverify
      const { error: deleteError } = await db
        .from("person_verifications")
        .delete()
        .eq("id", existing.id)
        .execute();
        
      if (deleteError) throw deleteError;
      return jsonResponse(request, { verified: false });
    } else {
      // Toggle on: verify
      const { error: insertError } = await db
        .from("person_verifications")
        .insert({
          person_id: id,
          verifier_id: auth.userId!
        })
        .execute();
        
      if (insertError) throw insertError;
      return jsonResponse(request, { verified: true });
    }
  } catch (error: any) {
    console.error("POST /api/v1/persons/[id]/verify error:", error);
    return errorResponse(request, error.message || "Internal server error", "INTERNAL_ERROR", 500);
  }
}
