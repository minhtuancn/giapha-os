/**
 * PATCH /api/v1/persons/:id/birth-order
 *
 * Update birth_order of this person's children to reorder them.
 * Accepts a sorted list of child IDs in the new order, and assigns
 * birth_order values 1, 2, 3, ... based on their position in the array.
 *
 * Body: { childIds: string[] }  — ordered list of child person IDs
 *
 * Only admin/editor can reorder children.
 */
import { NextRequest, NextResponse } from "next/server";
import { verifyAuth } from "@/utils/api/auth";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, {
    status: 204,
    headers: getCorsHeaders(req, "PATCH, OPTIONS"),
  });
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const familyId = req.headers ? req.headers.get("x-family-id") || undefined : undefined;
  const auth = await verifyAuth(req);
  if (!auth.valid) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers: getCorsHeaders(req, "PATCH, OPTIONS") },
    );
  }
  if (!["owner", "admin", "editor"].includes(auth.userRole ?? "")) {
    return NextResponse.json(
      { error: "Forbidden" },
      { status: 403, headers: getCorsHeaders(req, "PATCH, OPTIONS") },
    );
  }

  const { id: parentId } = await params;

  let body: { childIds?: string[] };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload" },
      { status: 400, headers: getCorsHeaders(req, "PATCH, OPTIONS") },
    );
  }

  if (!Array.isArray(body.childIds)) {
    return NextResponse.json(
      { error: "childIds array is required" },
      { status: 400, headers: getCorsHeaders(req, "PATCH, OPTIONS") },
    );
  }

  if (body.childIds.length === 0) {
    return NextResponse.json(
      { updated: 0 },
      { status: 200, headers: getCorsHeaders(req, "PATCH, OPTIONS") },
    );
  }

  try {
    const db = getDb(familyId);

    // Verify that each child in the list is actually a child of this parent
    const childRelations = await db
      .from("relationships")
      .select("person_b")
      .eq("person_a", parentId)
      .in("type", ["biological_child", "adopted_child"])
      .execute();

    const validChildIds = new Set((childRelations.data ?? []).map((r: { person_b: string }) => r.person_b));

    const updates: Promise<unknown>[] = [];
    body.childIds.forEach((childId, index) => {
      if (!validChildIds.has(childId)) return;
      updates.push(
        db
          .from("persons")
          .update({ birth_order: index + 1 })
          .eq("id", childId)
          .execute(),
      );
    });

    const results = await Promise.all(updates);
    const updated = results.filter(
      (r): r is { error: null | undefined } => !((r as { error?: unknown }).error),
    ).length;

    return NextResponse.json(
      { updated, total: body.childIds.length },
      { status: 200, headers: getCorsHeaders(req, "PATCH, OPTIONS") },
    );
  } catch (err) {
    console.error("[persons/:id/birth-order] Error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500, headers: getCorsHeaders(req, "PATCH, OPTIONS") },
    );
  }
}