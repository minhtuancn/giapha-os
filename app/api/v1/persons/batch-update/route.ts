import { NextRequest } from "next/server";
import { requireFamilyContext } from "@/utils/api/auth";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";

function jsonResponse(request: Request, data: unknown, status = 200) {
  return Response.json(data, { status, headers: getCorsHeaders(request, "PATCH, OPTIONS") });
}

function errorResponse(request: Request, error: string, code: string, status: number) {
  return Response.json({ error, code }, { status, headers: getCorsHeaders(request, "PATCH, OPTIONS") });
}

export async function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request, "PATCH, OPTIONS") });
}

export async function PATCH(request: NextRequest) {
  const familyContext = await requireFamilyContext(request);
  if ("error" in familyContext) {
    const { message, status } = familyContext.error;
    return errorResponse(
      request,
      message,
      status === 401 ? "UNAUTHORIZED" : "FORBIDDEN",
      status,
    );
  }

  const { familyId, auth } = familyContext;
  const isAdminLevel =
    auth.userRole === "owner" ||
    auth.userRole === "admin" ||
    auth.userRole === "editor" ||
    auth.profileRole === "admin" ||
    auth.profileRole === "editor";

  if (!isAdminLevel) {
    return errorResponse(request, "Insufficient permissions", "FORBIDDEN", 403);
  }

  try {
    const body = await request.json();
    const { updates } = body;

    if (!Array.isArray(updates) || updates.length === 0) {
      return errorResponse(
        request,
        "Invalid request: updates must be a non-empty array",
        "VALIDATION_ERROR",
        400,
      );
    }

    for (const update of updates) {
      if (typeof update !== "object" || update === null) {
        return errorResponse(
          request,
          "Each update must be an object",
          "VALIDATION_ERROR",
          400,
        );
      }
      if (!update.id || typeof update.id !== "string") {
        return errorResponse(
          request,
          "Each update must have a non-empty string 'id' field",
          "VALIDATION_ERROR",
          400,
        );
      }
      if (
        "generation" in update &&
        update.generation !== undefined &&
        update.generation !== null &&
        (typeof update.generation !== "number" ||
          !Number.isInteger(update.generation) ||
          update.generation < 0)
      ) {
        return errorResponse(
          request,
          "Each update's 'generation' must be null, undefined, or a non-negative integer",
          "VALIDATION_ERROR",
          400,
        );
      }
      if (
        "birth_order" in update &&
        update.birth_order !== undefined &&
        update.birth_order !== null &&
        (typeof update.birth_order !== "number" ||
          !Number.isInteger(update.birth_order) ||
          update.birth_order < 0)
      ) {
        return errorResponse(
          request,
          "Each update's 'birth_order' must be null, undefined, or a non-negative integer",
          "VALIDATION_ERROR",
          400,
        );
      }
    }

    // requireFamilyContext guarantees this client is scoped to an authorized family.
    const db = getDb(familyId);
    let successCount = 0;
    const errors: Array<{ id: string; error: string }> = [];

    // Process updates in chunks of 20 (same as LineageManager).
    const CHUNK_SIZE = 20;
    for (let i = 0; i < updates.length; i += CHUNK_SIZE) {
      const chunk = updates.slice(i, i + CHUNK_SIZE);

      const updatePromises = chunk.map(async (update: Record<string, any>) => {
        const { id, ...updateData } = update;

        // Only allow generation and birth_order fields.
        const safeUpdate: Record<string, any> = {};
        if ("generation" in updateData && updateData.generation !== undefined) {
          safeUpdate.generation = updateData.generation;
        }
        if ("birth_order" in updateData && updateData.birth_order !== undefined) {
          safeUpdate.birth_order = updateData.birth_order;
        }

        if (Object.keys(safeUpdate).length === 0) {
          return { id, success: false, error: "No updatable fields provided" };
        }

        const { error } = await db
          .from("persons")
          .update(safeUpdate)
          .eq("id", id)
          .execute();

        if (error) {
          return { id, success: false, error };
        }
        return { id, success: true };
      });

      const results = await Promise.all(updatePromises);
      for (const result of results) {
        if (result.success) {
          successCount++;
        } else {
          errors.push({ id: result.id, error: result.error || "Unknown error" });
        }
      }
    }

    return jsonResponse(request, {
      updated: successCount,
      total: updates.length,
      errors: errors.length > 0 ? errors : undefined,
    });
  } catch (err) {
    console.error("Error batch updating persons:", err);
    return errorResponse(
      request,
      err instanceof Error ? err.message : "Internal server error",
      "INTERNAL_ERROR",
      500,
    );
  }
}
