/**
 * @swagger
 * /api/v1/persons:
 *   get:
 *     tags: [Persons]
 *     summary: Get all persons
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: family_id
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Filter by family ID
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 100
 *         description: Maximum number of persons to return
 *       - in: query
 *         name: order_by
 *         schema:
 *           type: string
 *           default: created_at
 *         description: Field to sort by
 *       - in: query
 *         name: order_direction
 *         schema:
 *           type: string
 *           enum: [asc, desc]
 *           default: asc
 *         description: Sort direction
 *     responses:
 *       200:
 *         description: List of persons
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 persons:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Person'
 *       401:
 *         description: Unauthorized
 *   post:
 *     tags: [Persons]
 *     summary: Create a new person
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CreatePerson'
 *     responses:
 *       201:
 *         description: Person created
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (member role) or plan limit reached
 */
import { completeDates } from "@/utils/completeDates";
import { logAudit } from "@/utils/auditLog";
import { CHILD_TYPES } from "@/lib/kinship/links";
import { NextRequest } from "next/server";
import { verifyAuth } from "@/utils/api/auth";
import { isFamilyEditor, tenantScope } from "@/utils/api/permissions";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";
import { checkMemberLimit, checkGenerationLimit } from "@/lib/plan";
import { parsePagination, toPage } from "@/lib/api/pagination";
import { rateLimitMiddleware, getClientIp } from "@/utils/api/rateLimit";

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
  const ip = getClientIp(request);
  const rateLimit = rateLimitMiddleware(`persons:${ip}`);
  if (!rateLimit.allowed) {
    return Response.json(
      { error: "Too many requests", code: "RATE_LIMITED" },
      {
        status: 429,
        headers: {
          "Retry-After": "60",
          "X-RateLimit-Remaining": String(rateLimit.remaining),
          ...getCorsHeaders(request, "GET, POST, OPTIONS"),
        },
      },
    );
  }

  const auth = await verifyAuth(request);
  if (!auth.valid) {
    return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  }

  try {
    const url = new URL(request.url);
    const SORTABLE_FIELDS = ["created_at", "full_name", "birth_year", "generation", "death_year", "birth_order"];
    const rawOrderBy = url.searchParams.get("order_by") || "created_at";
    const orderBy = SORTABLE_FIELDS.includes(rawOrderBy) ? rawOrderBy : "created_at";
    const orderDir = url.searchParams.get("order_direction") || "asc";

    const page = parsePagination({
      cursor: url.searchParams.get("cursor"),
      limit: url.searchParams.get("limit"),
    });

    const db = getDb(tenantScope(auth));
    const SAFE_FIELDS = "id, full_name, gender, birth_year, birth_month, birth_day, death_year, death_month, death_day, is_deceased, is_in_law, birth_order, generation, other_names, place_of_birth, avatar_url, note, birth_name, common_name, saint_name, religion, religious_title, civil_title, career_description, privacy_level, branch_id, marital_status, occupation_detail, company, position, education_level, school_name, hobbies, created_at, updated_at";
    const query = db.from("persons").select(SAFE_FIELDS);

    if (orderDir === "desc") {
      query.order(orderBy, { ascending: false });
    } else {
      query.order(orderBy, { ascending: true });
    }

    const { data: persons, error } = await query
      .order("id", { ascending: true })
      .range(page.offset, page.offset + page.limit)
      .execute();

    if (error) {
      console.error("DB error:", error);
      return errorResponse(request, "Failed to fetch persons", "DB_ERROR", 500);
    }

    const { data, pagination } = toPage(persons || [], page);

    return Response.json(
      { persons: data, pagination },
      {
        status: 200,
        headers: {
          ...getCorsHeaders(request, "GET, POST, OPTIONS"),
          "Cache-Control": "private, no-cache",
        },
      }
    );
  } catch (err) {
    console.error("Error fetching persons:", err);
    return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500);
  }
}

// Allowed fields for persons table
const ALLOWED_FIELDS = [
  "full_name", "gender", "birth_year", "birth_month", "birth_day", "birth_hour",
  "death_year", "death_month", "death_day",
  "lunar_birth_year", "lunar_birth_month", "lunar_birth_day", "lunar_birth_is_leap_month",
  "lunar_death_year", "lunar_death_month", "lunar_death_day", "lunar_death_is_leap_month",
  "is_deceased", "is_in_law", "birth_order", "generation",
  "other_names", "place_of_birth", "avatar_url", "note",
  "birth_name", "common_name", "saint_name",
  "religion", "religious_title", "civil_title",
  "career_description", "privacy_level", "branch_id",
  "marital_status", "national_id",
  "occupation_detail", "company", "position",
  "education_level", "school_name", "achievements",
  "hobbies", "last_words", "social_links",
  "address", "email",
];

function pickAllowed(body: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const key of ALLOWED_FIELDS) {
    if (key in body) {
      result[key] = body[key];
    }
  }
  return result;
}

export async function POST(request: NextRequest) {
  const auth = await verifyAuth(request);
  if (!auth.valid) {
    return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  }

  // Only admin and editor can create persons
  if (!isFamilyEditor(auth)) {
    return errorResponse(request, "Insufficient permissions", "FORBIDDEN", 403);
  }

  const { familyId } = auth;
  if (!familyId) {
    return errorResponse(request, "Missing family context — include x-family-id", "FORBIDDEN", 403);
  }
  const memberLimit = await checkMemberLimit(familyId);
  if (!memberLimit.allowed) {
    return errorResponse(request, `Member limit reached (${memberLimit.current}/${memberLimit.max}). Upgrade to Pro.`, "PLAN_LIMIT", 403);
  }

  try {
    const body = await request.json();
    const { full_name, gender } = body;

    if (
      !full_name ||
      !gender ||
      (typeof full_name === "string" && !full_name.trim())
    ) {
      return errorResponse(request, "Missing required fields: full_name, gender", "VALIDATION_ERROR", 400);
    }

    if (!["male", "female", "other"].includes(gender)) {
      return errorResponse(request, "Invalid gender value", "VALIDATION_ERROR", 400);
    }

    const personData = completeDates(pickAllowed(body));

    // Validate JSONB fields
    if (personData.social_links !== undefined && personData.social_links !== null) {
      if (typeof personData.social_links !== "object" || Array.isArray(personData.social_links)) {
        return errorResponse(request, "social_links must be an object", "VALIDATION_ERROR", 400);
      }
    }
    if (personData.achievements !== undefined && personData.achievements !== null) {
      if (!Array.isArray(personData.achievements)) {
        return errorResponse(request, "achievements must be an array", "VALIDATION_ERROR", 400);
      }
    }

    if (typeof personData.full_name === "string") {
      personData.full_name = (personData.full_name as string).trim();
    }

    if (personData.generation) {
      const genLimit = await checkGenerationLimit(personData.generation as number, familyId);
      if (!genLimit.allowed) {
        return errorResponse(request, `Generation limit reached (max ${genLimit.max}). Upgrade to Pro.`, "PLAN_LIMIT", 403);
      }
    }

    const db = getDb(tenantScope(auth));

    // Relatives chosen together with the new member, checked before anything is written.
    const parentIds = body.parent_ids ?? [];
    const spouseId = body.spouse_id ?? null;
    const childId = body.child_id ?? null;
    if (
      !Array.isArray(parentIds) ||
      parentIds.length > 2 ||
      ![...parentIds, ...(spouseId ? [spouseId] : []), ...(childId ? [childId] : [])].every((id) => typeof id === "string")
    ) {
      return errorResponse(request, "parent_ids must hold at most two ids, spouse_id and child_id one", "VALIDATION_ERROR", 400);
    }
    const relativeIds: string[] = [...parentIds, ...(spouseId ? [spouseId] : []), ...(childId ? [childId] : [])];
    if (new Set(relativeIds).size !== relativeIds.length) {
      return errorResponse(request, "The same person was chosen twice", "VALIDATION_ERROR", 400);
    }
    if (relativeIds.length > 0) {
      const { data: found } = await db.from("persons").select("id").in("id", relativeIds).execute();
      if ((found ?? []).length !== relativeIds.length) {
        return errorResponse(request, "Relative not found in this family", "NOT_FOUND", 404);
      }
    }
    if (childId) {
      const { data: known } = await db.from("relationships").select("id").eq("person_b", childId).in("type", CHILD_TYPES).execute();
      if ((known ?? []).length >= 2) {
        return errorResponse(request, "This member already has two parents", "CONFLICT", 409);
      }
    }

    const { data: newPerson, error } = await db
      .from("persons")
      .insert([personData])
      .select("*")
      .single();

    if (error) {
      console.error("DB error:", error);
      return errorResponse(request, "Failed to create person", "DB_ERROR", 500);
    }

    if (relativeIds.length > 0) {
      const { error: linkError } = await db
        .from("relationships")
        .insert([
          ...parentIds.map((id: string) => ({ person_a: id, person_b: newPerson.id, type: "biological_child" })),
          ...(spouseId ? [{ person_a: spouseId, person_b: newPerson.id, type: "marriage" }] : []),
          ...(childId ? [{ person_a: newPerson.id, person_b: childId, type: "biological_child" }] : []),
        ])
        .execute();
      if (linkError) {
        // Without its links the member would be added again on the next try.
        console.error("DB error linking the new person:", linkError);
        await db.from("relationships").delete().eq("person_b", newPerson.id).execute();
        await db.from("relationships").delete().eq("person_a", newPerson.id).execute();
        await db.from("persons").delete().eq("id", newPerson.id).execute();
        return errorResponse(request, "Failed to link the new person", "DB_ERROR", 500);
      }
    }

    await logAudit({ userId: auth.userId, familyId }, { personId: newPerson.id, personName: newPerson.full_name, action: "create" });

    // Fire member.created webhook (best-effort; never block the response).
    if (familyId && newPerson) {
      try {
        const { dispatchEvent } = await import("@/lib/webhooks/dispatcher");
        // Don't await — webhook delivery is fire-and-forget to keep latency low.
        void dispatchEvent(familyId, "member.created", newPerson);
      } catch (webhookErr) {
        console.error("[persons POST] webhook dispatch import failed:", webhookErr);
      }
    }

    return jsonResponse(request, { person: newPerson }, 201);
  } catch (err) {
    console.error("Error creating person:", err);
    return errorResponse(
      request,
      "Internal server error",
      "INTERNAL_ERROR",
      500
    );
  }
}
