import { validateApiKey } from "@/utils/validateApiKey";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";
import { NextRequest } from "next/server";

function jsonResponse(request: Request, data: unknown, status = 200) {
  return Response.json(data, { status, headers: getCorsHeaders(request) });
}

function errorResponse(request: Request, error: string, code: string, status: number) {
  return Response.json({ error, code }, { status, headers: getCorsHeaders(request) });
}

export async function OPTIONS(request: NextRequest) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request) });
}

export async function GET(request: NextRequest) {
  const familyId = request.headers ? request.headers.get("x-family-id") || undefined : undefined;
  const auth = await validateApiKey(request);
  if (!auth.valid) {
    return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  }
  // Tenant isolation: without a family context the query would scan every
  // family — require the API-key client to scope its request.
  if (!familyId) {
    return errorResponse(request, "Missing family context — include x-family-id", "FORBIDDEN", 403);
  }

  const { searchParams } = new URL(request.url);
  const page = Math.max(1, parseInt(searchParams.get("page") ?? "1", 10));
  const limit = Math.min(
    200,
    Math.max(1, parseInt(searchParams.get("limit") ?? "50", 10)),
  );
  const generation = searchParams.get("generation");
  const gender = searchParams.get("gender");
  const search = searchParams.get("search");

  const db = getDb(familyId);

  // Count query
  let countQuery = db
    .from("persons")
    .select("id", { count: "exact", head: true });

  if (generation) {
    countQuery = countQuery.eq("generation", parseInt(generation, 10));
  }
  if (gender) {
    countQuery = countQuery.eq("gender", gender);
  }
  if (search) {
    countQuery = countQuery.ilike("full_name", `%${search}%`);
  }

  const { count, error: countError } = await countQuery.execute();

  if (countError) {
    return errorResponse(request, "Failed to fetch members", "DB_ERROR", 500);
  }

  // Data query
  let query = db
    .from("persons")
    .select(
      "id, full_name, birth_year, death_year, gender, generation, is_deceased, is_in_law, avatar_url",
    )
    .order("generation", { ascending: true })
    .order("birth_year", { ascending: true, nullsFirst: false })
    .range((page - 1) * limit, page * limit - 1);

  if (generation) {
    query = query.eq("generation", parseInt(generation, 10));
  }
  if (gender) {
    query = query.eq("gender", gender);
  }
  if (search) {
    query = query.ilike("full_name", `%${search}%`);
  }

  const { data, error } = await query.execute();

  if (error) {
    return errorResponse(request, "Failed to fetch members", "DB_ERROR", 500);
  }

  return jsonResponse(request, {
    data: data ?? [],
    total: count ?? 0,
    page,
    limit,
  });
}
