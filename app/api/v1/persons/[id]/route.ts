import { completeDates } from "@/utils/completeDates";
import { changesOf } from "@/lib/history/changes";
import { passOn } from "@/lib/family/kin";
import { logAudit } from "@/utils/auditLog";
import { NextRequest } from "next/server";
import { verifyAuth, hasFamilyAccess } from "@/utils/api/auth";
import { isFamilyEditor, tenantScope } from "@/utils/api/permissions";
import { validateApiKey } from "@/utils/validateApiKey";
import { getDb } from "@/lib/db";
import { getStorage } from "@/lib/storage";
import { findStoredFile } from "@/lib/storage/stored-file";
import { getCorsHeaders } from "@/utils/api/cors";

function jsonResponse(request: Request, data: unknown, status = 200) {
  return Response.json(data, { status, headers: getCorsHeaders(request, "GET, PATCH, DELETE, OPTIONS") });
}

function errorResponse(request: Request, error: string, code: string, status: number) {
  return Response.json({ error, code }, { status, headers: getCorsHeaders(request, "GET, PATCH, DELETE, OPTIONS") });
}

export async function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request, "GET, PATCH, DELETE, OPTIONS") });
}

// Allowed fields for update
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

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const familyId = request.headers ? request.headers.get("x-family-id") || undefined : undefined;
  // Support both API key and JWT auth
  const apiKeyAuth = await validateApiKey(request);
  const auth = apiKeyAuth.valid ? null : await verifyAuth(request);
  if (!apiKeyAuth.valid && !auth?.valid) {
    return errorResponse(request, auth?.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  }
  // Tenant isolation: API-key callers must scope to a family (the key is a
  // global credential and must not read arbitrary families without context).
  if (apiKeyAuth.valid && !familyId) {
    return errorResponse(request, "Missing family context — include x-family-id", "FORBIDDEN", 403);
  }

  try {
    const { id } = await params;
    const db = getDb(auth ? tenantScope(auth) : familyId);

    const { data: person, error } = await db
      .from("persons")
      .select("*")
      .eq("id", id)
      .single();

    if (error || !person) {
      return errorResponse(request, "Person not found", "NOT_FOUND", 404);
    }

    // Tenant isolation: only members of the person's family may read it.
    if (auth && !hasFamilyAccess(auth, (person as { family_id?: string | null }).family_id)) {
      return errorResponse(request, "Not a member of this family", "FORBIDDEN", 403);
    }

    return jsonResponse(request, { person });
  } catch (err) {
    console.error("Error fetching person:", err);
    return errorResponse(
      request,
      "Internal server error",
      "INTERNAL_ERROR",
      500
    );
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await verifyAuth(request);
  if (!auth.valid) {
    return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  }

  const { familyId } = auth;
  const isAdminLevel = isFamilyEditor(auth);
  if (!isAdminLevel) {
    return errorResponse(request, "Insufficient permissions", "FORBIDDEN", 403);
  }

  try {
    const { id } = await params;
    const db = getDb(tenantScope(auth));

    // Tenant isolation: the person must belong to a family the caller can edit.
    const { data: existing } = await db
      .from("persons")
      .select("*")
      .eq("id", id)
      .single();
    if (!existing || !hasFamilyAccess(auth, (existing as { family_id?: string | null }).family_id)) {
      return errorResponse(request, "Not a member of this family", "FORBIDDEN", 403);
    }

    const body = await request.json();
    const updateData = completeDates(pickAllowed(body));

    // Validate JSONB fields
    if (updateData.social_links !== undefined && updateData.social_links !== null) {
      if (typeof updateData.social_links !== "object" || Array.isArray(updateData.social_links)) {
        return errorResponse(request, "social_links must be an object", "VALIDATION_ERROR", 400);
      }
    }
    if (updateData.achievements !== undefined && updateData.achievements !== null) {
      if (!Array.isArray(updateData.achievements)) {
        return errorResponse(request, "achievements must be an array", "VALIDATION_ERROR", 400);
      }
    }

    if (Object.keys(updateData).length === 0) {
      return errorResponse(request, "No valid fields to update", "VALIDATION_ERROR", 400);
    }

    if (typeof updateData.full_name === "string") {
      updateData.full_name = (updateData.full_name as string).trim();
    }

    const { data: updated, error } = await db
      .from("persons")
      .update(updateData)
      .eq("id", id)
      .select("*")
      .single();

    if (error) {
      console.error("DB error:", error);
      return errorResponse(request, "Failed to update person", "DB_ERROR", 500);
    }

    if (!updated) {
      return errorResponse(request, "Person not found", "NOT_FOUND", 404);
    }

    const changes = changesOf(existing, updated);
    if (changes.length) await logAudit({ userId: auth.userId, familyId: updated.family_id }, { personId: id, personName: updated.full_name, action: "update", changes });
    await passOn(auth, existing, updated);

    // Fire member.updated webhook (best-effort)
    if (familyId && updated) {
      try {
        const { dispatchEvent } = await import("@/lib/webhooks/dispatcher");
        void dispatchEvent(familyId, "member.updated", updated);
      } catch (webhookErr) {
        console.error("[persons PATCH] webhook dispatch import failed:", webhookErr);
      }
    }

    return jsonResponse(request, updated);
  } catch (err) {
    console.error("Error updating person:", err);
    return errorResponse(
      request,
      "Internal server error",
      "INTERNAL_ERROR",
      500
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await verifyAuth(request);
  if (!auth.valid) {
    return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  }
  const { familyId } = auth;
  const isAdminLevel = isFamilyEditor(auth);
  if (!isAdminLevel) {
    return errorResponse(request, "Insufficient permissions", "FORBIDDEN", 403);
  }

  const { id } = await params;

  try {
    const db = getDb(tenantScope(auth));

    // Tenant isolation: the person must belong to a family the caller can edit.
    const { data: existing } = await db
      .from("persons")
      .select("family_id, full_name")
      .eq("id", id)
      .single();
    if (!existing || !hasFamilyAccess(auth, (existing as { family_id?: string | null }).family_id)) {
      return errorResponse(request, "Not a member of this family", "FORBIDDEN", 403);
    }

    // Data-safety guard: refuse deletion while the person still has
    // relationships (parent/child/spouse/sibling...). Cascading delete of
    // relationships would silently destroy family-tree links — the UI shows
    // a clear message and the user must remove relationships first.
    const { data: linked } = await db
      .from("relationships")
      .select("id")
      .or(`person_a.eq.${id},person_b.eq.${id}`)
      .limit(1)
      .execute();
    if (linked && linked.length > 0) {
      return errorResponse(
        request,
        "Không thể xóa. Người này còn quan hệ gia đình — hãy gỡ quan hệ trước.",
        "HAS_RELATIONSHIPS",
        409,
      );
    }

    // Cleanup avatar from storage if it exists
    try {
      const { data: person } = await db
        .from("persons")
        .select("avatar_url")
        .eq("id", id)
        .single();

      const storage = getStorage();
      const avatar = findStoredFile(storage, person?.avatar_url);
      // The same person in another family may show the same picture.
      const { data: others } = avatar ? await getDb((auth.familyIds ?? []).filter((other) => other !== existing.family_id)).from("persons").select("id").eq("avatar_url", person.avatar_url).limit(1).execute() : { data: null };
      if (avatar && !others?.length) await storage.delete(avatar.bucket, [avatar.path]);
    } catch (err) {
      console.error("Failed to cleanup avatar from storage:", err);
    }

    // Delete relationships first (both directions)
    const [{ error: relA }, { error: relB }] = await Promise.all([
      db.from("relationships").delete().eq("person_a", id).execute(),
      db.from("relationships").delete().eq("person_b", id).execute(),
    ]);
    if (relA) console.error("Error deleting relationships (person_a):", relA);
    if (relB) console.error("Error deleting relationships (person_b):", relB);

    // Delete person
    const { error } = await db
      .from("persons")
      .delete()
      .eq("id", id)
      .execute();

    if (error) {
      return errorResponse(request, "Failed to delete person", "DB_ERROR", 500);
    }

    await logAudit({ userId: auth.userId, familyId: existing.family_id }, { personId: id, personName: existing.full_name, action: "delete" });

    // Fire member.deleted webhook (best-effort)
    if (familyId) {
      try {
        const { dispatchEvent } = await import("@/lib/webhooks/dispatcher");
        void dispatchEvent(familyId, "member.deleted", { id });
      } catch (webhookErr) {
        console.error("[persons DELETE] webhook dispatch import failed:", webhookErr);
      }
    }

    return new Response(null, { status: 204, headers: getCorsHeaders(request, "GET, PATCH, DELETE, OPTIONS") });
  } catch {
    return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500);
  }
}
