import { NextRequest } from "next/server";
import { verifyAuth } from "@/utils/api/auth";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";

function jsonResponse(request: Request, data: unknown, status = 200) {
  return Response.json(data, { status, headers: getCorsHeaders(request, "GET, POST, OPTIONS") });
}

function errorResponse(request: Request, error: string, code: string, status: number) {
  return Response.json({ error, code }, { status, headers: getCorsHeaders(request, "GET, POST, OPTIONS") });
}

export async function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request, "GET, POST, OPTIONS") });
}

async function getAuthorizedGrave(graveId: string, familyId: string | undefined) {
  const db = getDb(familyId);
  const { data: grave } = await db
    .from("grave_records")
    .select("person_id")
    .eq("id", graveId)
    .single();

  if (!grave) return { db, authorized: false };

  const { data: person } = await db
    .from("persons")
    .select("branch_id")
    .eq("id", grave.person_id)
    .single();

  const { data: branch } = person
    ? await db
      .from("branches")
      .select("family_id")
      .eq("id", person.branch_id)
      .single()
    : { data: null };

  return { db, authorized: Boolean(branch && familyId && branch.family_id === familyId) };
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ graveId: string }> }
) {
  const _familyId = request.headers ? request.headers.get("x-family-id") || undefined : undefined;
  const auth = await verifyAuth(request);
  if (!auth.valid) {
    return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  }
  if (auth.userRole !== "admin" && auth.userRole !== "editor") {
    return errorResponse(request, "Grave record not found", "NOT_FOUND", 404);
  }

  try {
    const { graveId } = await params;
    const url = new URL(request.url);
    const limit = Math.min(parseInt(url.searchParams.get("limit") || "100"), 1000);

    const { db, authorized } = await getAuthorizedGrave(graveId, auth.familyId);
    if (!authorized) {
      return errorResponse(request, "Grave record not found", "NOT_FOUND", 404);
    }

    const { data: photos, error } = await db
      .from("grave_photos")
      .select("*")
      .eq("grave_id", graveId)
      .limit(limit)
      .execute();

    if (error) {
      console.error("DB error:", error);
      return errorResponse(request, "Failed to fetch grave photos", "DB_ERROR", 500);
    }

    return jsonResponse(request, { photos: photos || [] });
  } catch (err) {
    console.error("Error fetching grave photos:", err);
    return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500);
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ graveId: string }> }
) {
  const _familyId = request.headers ? request.headers.get("x-family-id") || undefined : undefined;
  const auth = await verifyAuth(request);
  if (!auth.valid) {
    return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  }
  const isAdminLevel = auth.userRole === "admin" || auth.userRole === "editor" || auth.profileRole === "admin" || auth.profileRole === "editor";
  if (!isAdminLevel) {
    return errorResponse(request, "Insufficient permissions", "FORBIDDEN", 403);
  }

  try {
    const { graveId } = await params;
    const body = await request.json();
    const { storage_path, caption, photo_tag, is_panorama } = body;

    if (!storage_path) {
      return errorResponse(request, "Missing required field: storage_path", "VALIDATION_ERROR", 400);
    }

    const { db, authorized } = await getAuthorizedGrave(graveId, auth.familyId);
    if (!authorized) {
      return errorResponse(request, "Grave record not found", "NOT_FOUND", 404);
    }

    const { data: photo, error } = await db
      .from("grave_photos")
      .insert([{
        grave_id: graveId,
        storage_path,
        caption: caption || null,
        photo_tag: photo_tag || null,
        is_panorama: is_panorama || false,
        uploaded_by: auth.userId || null,
      }])
      .select()
      .single();

    if (error) {
      console.error("DB error:", error);
      return errorResponse(request, "Failed to create grave photo", "DB_ERROR", 500);
    }

    return jsonResponse(request, { photo }, 201);
  } catch (err) {
    console.error("Error creating grave photo:", err);
    return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500);
  }
}
