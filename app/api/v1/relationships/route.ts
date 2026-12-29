import { logLink } from "@/utils/auditLog";
import { NextRequest } from "next/server";
import { verifyAuth, hasFamilyAccess } from "@/utils/api/auth";
import { isFamilyEditor, tenantScope } from "@/utils/api/permissions";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";
import { CHILD_TYPES, makesLoop } from "@/lib/kinship/links";

function jsonResponse(request: Request, data: unknown, status = 200) {
  return Response.json(data, { status, headers: getCorsHeaders(request, "GET, POST, DELETE, OPTIONS") });
}

function errorResponse(request: Request, error: string, code: string, status: number) {
  return Response.json({ error, code }, { status, headers: getCorsHeaders(request, "GET, POST, DELETE, OPTIONS") });
}

export async function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request, "GET, POST, DELETE, OPTIONS") });
}

export async function GET(request: NextRequest) {
  const auth = await verifyAuth(request);
  if (!auth.valid) {
    return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  }
  if (!auth.familyId) {
    return errorResponse(request, "Missing family context — include x-family-id", "FORBIDDEN", 403);
  }

  try {
    const url = new URL(request.url);
    const limit = Math.min(parseInt(url.searchParams.get("limit") || "100"), 10000);

    const db = getDb(tenantScope(auth));
    const { data: relationships, error } = await db
      .from("relationships")
      .select("*")
      .limit(limit)
      .execute();

    if (error) {
      console.error("DB error:", error);
      return errorResponse(request, "Failed to fetch relationships", "DB_ERROR", 500);
    }

    return Response.json(
      { relationships: relationships || [] },
      {
        status: 200,
        headers: {
          ...getCorsHeaders(request, "GET, POST, DELETE, OPTIONS"),
          "Cache-Control": "private, no-cache",
        },
      }
    );
  } catch (err) {
    console.error("Error fetching relationships:", err);
    return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500);
  }
}

export async function POST(request: NextRequest) {
  const auth = await verifyAuth(request);
  if (!auth.valid) {
    return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  }
  if (!auth.familyId) {
    return errorResponse(request, "Missing family context — include x-family-id", "FORBIDDEN", 403);
  }
  const isAdminLevel = isFamilyEditor(auth);
  if (!isAdminLevel) {
    return errorResponse(request, "Insufficient permissions", "FORBIDDEN", 403);
  }

  try {
    const body = await request.json();
    const {
      person_a,
      person_b,
      type,
      note,
      marriage_order,
      marriage_start_year,
      marriage_end_year,
    } = body;

    // Validation
    if (!person_a || !person_b || !type) {
      return errorResponse(
        request,
        "Missing required fields: person_a, person_b, type",
        "VALIDATION_ERROR",
        400
      );
    }

    if (person_a === person_b) {
      return errorResponse(
        request,
        "A person cannot have a relationship with themselves",
        "VALIDATION_ERROR",
        400
      );
    }

    const db = getDb(tenantScope(auth));

    // Verify both persons exist
    const [{ data: personA }, { data: personB }] = await Promise.all([
      db.from("persons").select("id").eq("id", person_a).single(),
      db.from("persons").select("id").eq("id", person_b).single(),
    ]);

    if (!personA || !personB) {
      return errorResponse(
        request,
        "One or both persons not found",
        "NOT_FOUND",
        404
      );
    }

    // Nobody may become their own ancestor, however many generations apart
    if (CHILD_TYPES.includes(type)) {
      const { data: links, error: linksError } = await db
        .from("relationships")
        .select("type, person_a, person_b")
        .in("type", CHILD_TYPES)
        .execute();
      if (linksError) {
        console.error("DB error:", linksError);
        return errorResponse(request, "Failed to check relationships", "DB_ERROR", 500);
      }
      if (makesLoop(person_a, person_b, links ?? [])) {
        return errorResponse(request, "Circular relationship detected", "CIRCULAR_RELATIONSHIP", 400);
      }
    }

    // Check if relationship already exists (kiểm tra cả hai chiều)
    // For marriage relationships, allow multiple entries with different marriage_order
    const [{ data: fwd }, { data: rev }] = await Promise.all([
      db.from("relationships").select("id, marriage_order").eq("person_a", person_a).eq("person_b", person_b).maybeSingle(),
      db.from("relationships").select("id, marriage_order").eq("person_a", person_b).eq("person_b", person_a).maybeSingle(),
    ]);
    const existingRel = fwd ?? rev;

    if (existingRel) {
      // Allow multiple marriages with different marriage_order between the same pair
      if (type === "marriage" && marriage_order !== undefined && existingRel.marriage_order !== marriage_order) {
        // OK — different marriage order, this is a distinct marriage
      } else {
        return errorResponse(
          request,
          "Relationship between these persons already exists",
          "CONFLICT",
          409
        );
      }
    }

    // Create relationship
    const relationshipData: Record<string, any> = {
      person_a,
      person_b,
      type,
    };

    if (note) relationshipData.note = note;
    if (marriage_order !== undefined) relationshipData.marriage_order = marriage_order;
    if (marriage_start_year !== undefined) relationshipData.marriage_start_year = marriage_start_year;
    if (marriage_end_year !== undefined) relationshipData.marriage_end_year = marriage_end_year;

    const { data: newRel, error } = await db
      .from("relationships")
      .insert([relationshipData])
      .select()
      .single();

    if (error) {
      console.error("DB error:", error);
      return errorResponse(
        request,
        "Failed to create relationship",
        "DB_ERROR",
        500
      );
    }

    await logLink({ userId: auth.userId, familyId: auth.familyId }, { person_a, person_b, type }, "added");
    return jsonResponse(request, { relationship: newRel }, 201);
  } catch (err) {
    console.error("Error creating relationship:", err);
    return errorResponse(
      request,
      err instanceof Error ? err.message : "Internal server error",
      "INTERNAL_ERROR",
      500
    );
  }
}

export async function DELETE(request: NextRequest) {
  const auth = await verifyAuth(request);
  if (!auth.valid) {
    return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  }
  if (!auth.familyId) {
    return errorResponse(request, "Missing family context — include x-family-id", "FORBIDDEN", 403);
  }
  const isAdminLevel = isFamilyEditor(auth);
  if (!isAdminLevel) {
    return errorResponse(request, "Insufficient permissions", "FORBIDDEN", 403);
  }

  try {
    const url = new URL(request.url);
    const id = url.searchParams.get("id");

    if (!id) {
      return errorResponse(
        request,
        "Missing required query parameter: id",
        "VALIDATION_ERROR",
        400
      );
    }

    const db = getDb(tenantScope(auth));

    // Verify relationship exists and belongs to the caller family
    const { data: rel } = await db
      .from("relationships")
      .select("id, family_id, person_a, person_b, type")
      .eq("id", id)
      .single();

    if (!rel) {
      return errorResponse(request, "Relationship not found", "NOT_FOUND", 404);
    }
    if (!hasFamilyAccess(auth, (rel as { family_id?: string | null }).family_id)) {
      return errorResponse(request, "Not a member of this family", "FORBIDDEN", 403);
    }

    // Delete relationship
    const { error } = await db
      .from("relationships")
      .delete()
      .eq("id", id)
      .execute();

    if (error) {
      console.error("DB error:", error);
      return errorResponse(request, "Failed to delete relationship", "DB_ERROR", 500);
    }

    await logLink({ userId: auth.userId, familyId: rel.family_id }, rel, "removed");
    return new Response(null, { status: 204, headers: getCorsHeaders(request, "GET, POST, DELETE, OPTIONS") });
  } catch (err) {
    console.error("Error deleting relationship:", err);
    return errorResponse(
      request,
      err instanceof Error ? err.message : "Internal server error",
      "INTERNAL_ERROR",
      500
    );
  }
}
