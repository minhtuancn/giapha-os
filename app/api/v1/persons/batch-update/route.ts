import { NextRequest } from "next/server";
import { verifyAuth } from "@/utils/api/auth";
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
  const familyId = request.headers ? request.headers.get("x-family-id") || undefined : undefined;
  const auth = await verifyAuth(request);
  if (!auth.valid) {
    return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  }
  const isAdminLevel = auth.userRole === "owner" || auth.userRole === "admin" || auth.userRole === "editor" || auth.profileRole === "admin" || auth.profileRole === "editor";
  if (!isAdminLevel) {
    return errorResponse(request, "Insufficient permissions", "FORBIDDEN", 403);
  }

  try {
    const body = await request.json();
    const { updates } = body;

    // Validation
    if (!Array.isArray(updates) || updates.length === 0) {
      return errorResponse(
        request,
        "Invalid request: updates must be a non-empty array",
        "VALIDATION_ERROR",
        400
      );
    }

    // Validate each update has required fields
    for (const update of updates) {
      if (!update.id) {
        return errorResponse(
          request,
          "Each update must have an 'id' field",
          "VALIDATION_ERROR",
          400
        );
      }
    }

    const db = getDb(familyId);
    let successCount = 0;
    const errors: Array<{ id: string; error: string }> = [];

    // Process updates in chunks of 20 (same as LineageManager)
    const CHUNK_SIZE = 20;
    for (let i = 0; i < updates.length; i += CHUNK_SIZE) {
      const chunk = updates.slice(i, i + CHUNK_SIZE);

      // Update each person individually for flexibility
      const updatePromises = chunk.map(async (update: Record<string, any>) => {
        const { id, ...updateData } = update;

        // Only allow generation and birth_order fields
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
      500
    );
  }
}
