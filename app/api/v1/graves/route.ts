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
    const withGps = url.searchParams.get("with_gps") === "true";
    const personId = url.searchParams.get("person_id");
    const cemeteryName = url.searchParams.get("cemetery_name");

    const db = getDb();
    let query = db.from("grave_records").select("*").limit(limit);

    if (withGps) {
      // Filter rows that have GPS coordinates (not null)
      query = query.neq("gps_lat", null).neq("gps_lng", null);
    }

    if (personId) {
      query = query.eq("person_id", personId);
    }

    if (cemeteryName) {
      query = query.ilike("cemetery_name", `%${cemeteryName}%`);
    }

    const { data: graves, error } = await query.execute();

    if (error) {
      console.error("DB error:", error);
      return errorResponse(request, "Failed to fetch graves", "DB_ERROR", 500);
    }

    // Join with persons to get names for the map
    if (graves && graves.length > 0) {
      const personIds = [...new Set(graves.map((g: { person_id: string }) => g.person_id))];
      const { data: persons } = await db
        .from("persons")
        .select("id, full_name, is_deceased, death_year")
        .in("id", personIds)
        .execute();

      const personMap = new Map((persons || []).map((p: { id: string; full_name: string; is_deceased: boolean; death_year: number | null }) => [p.id, p]));

      const enriched = graves.map((g: Record<string, unknown>) => {
        const person = personMap.get(g.person_id as string);
        return {
          ...g,
          full_name: person?.full_name ?? null,
          is_deceased: person?.is_deceased ?? null,
          death_year: person?.death_year ?? null,
        };
      });

      return jsonResponse(request, { graves: enriched });
    }

    return jsonResponse(request, { graves: graves || [] });
  } catch (err) {
    console.error("Error fetching graves:", err);
    return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500);
  }
}
