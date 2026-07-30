import { NextRequest } from "next/server";
import { verifyAuth } from "@/utils/api/auth";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";

const ALLOWED_METHODS = "GET, OPTIONS";

function jsonResponse(request: Request, data: unknown, status = 200) {
  return Response.json(data, { status, headers: getCorsHeaders(request, ALLOWED_METHODS) });
}

function errorResponse(request: Request, error: string, code: string, status: number) {
  return Response.json({ error, code }, { status, headers: getCorsHeaders(request, ALLOWED_METHODS) });
}

export async function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request, ALLOWED_METHODS) });
}

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const isDemo = url.searchParams.get("is_demo") === "true";
  
  if (isDemo) {
    try {
      const db = getDb();
      const { data: demoFamilies, error } = await db
        .from("families")
        .select("*")
        .eq("is_demo", true)
        .limit(10)
        .execute();
      
      if (error) throw new Error(error);
      return jsonResponse(request, { families: demoFamilies || [] });
    } catch (err) {
      console.error("Error fetching demo families:", err);
      return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500);
    }
  }

  const auth = await verifyAuth(request);
  if (!auth.valid) {
    return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  }

  try {
    const db = getDb(); // We don't scope by familyId because we are querying cross-family for the user

    // Find all family memberships for this user
    const membersRes = await db
      .from("family_members")
      .select("*")
      .eq("user_id", auth.userId!)
      .execute();

    if (membersRes.error) {
      throw new Error(membersRes.error);
    }
    
    const familyIds = membersRes.data?.map(m => m.family_id) || [];
    let families = [];
    
    if (familyIds.length > 0) {
      const famRes = await db.from("families").select("*").in("id", familyIds).execute();
      if (famRes.error) throw new Error(famRes.error);
      
      families = famRes.data?.map(f => {
        const membership = membersRes.data?.find(m => m.family_id === f.id);
        return {
          ...f,
          user_role: membership?.role || "member"
        };
      }) || [];
    }

    return jsonResponse(request, { families });
  } catch (err) {
    console.error("Error fetching families:", err);
    return errorResponse(
      request,
      err instanceof Error ? err.message : "Internal Server Error",
      "INTERNAL_ERROR",
      500
    );
  }
}
