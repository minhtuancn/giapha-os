import { NextRequest, NextResponse } from "next/server";
import { verifyAuth } from "@/utils/api/auth";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";
import { findDuplicates, type PersonLite } from "@/utils/fuzzyMatch";

function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: getCorsHeaders(new Request("http://localhost"), "POST, OPTIONS") });
}

export async function OPTIONS() {
  const _unusedFamilyId = undefined; // TODO: add request param
  return new NextResponse(null, { status: 204, headers: getCorsHeaders(new Request("http://localhost"), "POST, OPTIONS") });
}

/** POST /api/v1/persons/find-duplicates — detect duplicate members */
export async function POST(req: NextRequest) {
  const familyId = req.headers ? req.headers.get("x-family-id") || undefined : undefined;
  const auth = await verifyAuth(req);
  if (!auth.valid) return json({ error: "Unauthorized" }, 401);
  if (!["owner", "admin", "editor"].includes(auth.userRole ?? "")) {
    return json({ error: "Forbidden" }, 403);
  }
  if (!auth.familyId) return json({ error: "No family context" }, 400);

  let threshold = 0.85;
  let limit = 500;

  try {
    const body = await req.json().catch(() => ({}));
    if (typeof body.threshold === "number") threshold = body.threshold;
    if (typeof body.limit === "number") limit = Math.min(body.limit, 1000);
  } catch {
    // Body is optional
  }

  try {
    const db = getDb(familyId);
    const { data: persons, error } = await db
      .from("persons")
      .select("id, full_name, birth_year, gender")
      .eq("family_id", auth.familyId)
      .limit(limit)
      .execute();

    if (error) {
      return json({ error: "Failed to fetch persons" }, 500);
    }

    const candidates = findDuplicates(
      (persons ?? []) as PersonLite[],
      threshold,
      limit,
    );

    return json({
      count: candidates.length,
      threshold,
      candidates,
    });
  } catch (e) {
    console.error("find-duplicates error:", e);
    return json({ error: "Internal server error" }, 500);
  }
}