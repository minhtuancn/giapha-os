import { NextRequest, NextResponse } from "next/server";
import { verifyAuth } from "@/utils/api/auth";
import { getDb } from "@/lib/db";
import { getStorage } from "@/lib/storage";
import { getCorsHeaders } from "@/utils/api/cors";
import sharp from "sharp";

export const runtime = "nodejs";

const MAX_SIZE = 20 * 1024 * 1024; // 20 MB
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, {
    status: 204,
    headers: getCorsHeaders(request, "GET, POST, DELETE, OPTIONS"),
  });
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
  { params }: { params: Promise<{ graveId: string }> },
) {
  const auth = await verifyAuth(request);
  if (!auth.valid) {
    return NextResponse.json(
      { error: auth.error ?? "Unauthorized", code: "UNAUTHORIZED" },
      {
        status: 401,
        headers: getCorsHeaders(request, "GET, POST, DELETE, OPTIONS"),
      },
    );
  }
  if (auth.userRole !== "admin" && auth.userRole !== "editor" && auth.profileRole !== "admin" && auth.profileRole !== "editor") {
    return NextResponse.json(
      { error: "Grave record not found", code: "NOT_FOUND" },
      {
        status: 404,
        headers: getCorsHeaders(request, "GET, POST, DELETE, OPTIONS"),
      },
    );
  }

  try {
    const { graveId } = await params;
    const url = new URL(request.url);
    const limit = Math.min(parseInt(url.searchParams.get("limit") || "100"), 1000);

    const { db, authorized } = await getAuthorizedGrave(graveId, auth.familyId);
    if (!authorized) {
      return NextResponse.json(
        { error: "Grave record not found", code: "NOT_FOUND" },
        {
          status: 404,
          headers: getCorsHeaders(request, "GET, POST, DELETE, OPTIONS"),
        },
      );
    }

    const { data: photos, error } = await db
      .from("grave_photos")
      .select("id, grave_id, storage_path, caption, photo_tag, is_panorama, created_at")
      .eq("grave_id", graveId)
      .order("created_at", { ascending: false })
      .limit(limit)
      .execute();

    if (error) {
      console.error("DB error:", error);
      return NextResponse.json(
        { error: "Failed to fetch grave photos", code: "DB_ERROR" },
        {
          status: 500,
          headers: getCorsHeaders(request, "GET, POST, DELETE, OPTIONS"),
        },
      );
    }

    return NextResponse.json(
      { photos: photos || [] },
      {
        status: 200,
        headers: {
          ...getCorsHeaders(request, "GET, POST, DELETE, OPTIONS"),
          "Cache-Control": "private, max-age=30, stale-while-revalidate=60",
        },
      },
    );
  } catch (err) {
    console.error("Error fetching grave photos:", err);
    return NextResponse.json(
      { error: "Internal server error", code: "INTERNAL_ERROR" },
      {
        status: 500,
        headers: getCorsHeaders(request, "GET, POST, DELETE, OPTIONS"),
      },
    );
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ graveId: string }> },
) {
  const auth = await verifyAuth(request);
  if (!auth.valid) {
    return NextResponse.json(
      { error: auth.error ?? "Unauthorized", code: "UNAUTHORIZED" },
      {
        status: 401,
        headers: getCorsHeaders(request, "GET, POST, DELETE, OPTIONS"),
      },
    );
  }
  const isAdminLevel = auth.userRole === "owner" || auth.userRole === "admin" || auth.userRole === "editor" || auth.profileRole === "admin" || auth.profileRole === "editor";
  if (!isAdminLevel) {
    return NextResponse.json(
      { error: "Insufficient permissions", code: "FORBIDDEN" },
      {
        status: 403,
        headers: getCorsHeaders(request, "GET, POST, DELETE, OPTIONS"),
      },
    );
  }

  try {
    const { graveId } = await params;
    const contentType = request.headers.get("content-type") || "";

    // Authorize once at the start — re-used for both upload paths
    const { db, authorized } = await getAuthorizedGrave(graveId, auth.familyId);
    if (!authorized) {
      return NextResponse.json(
        { error: "Grave record not found", code: "NOT_FOUND" },
        {
          status: 404,
          headers: getCorsHeaders(request, "GET, POST, DELETE, OPTIONS"),
        },
      );
    }

    let storagePath: string;
    let caption: string | null = null;
    let photoTag: string | null = null;
    let isPanorama = false;

    if (contentType.includes("multipart/form-data")) {
      // Multipart upload path — server stores the file
      const formData = await request.formData();
      const file = formData.get("file") as File | null;

      if (!file) {
        return NextResponse.json(
          { error: "No file provided", code: "MISSING_FILE" },
          {
            status: 400,
            headers: getCorsHeaders(request, "GET, POST, DELETE, OPTIONS"),
          },
        );
      }

      if (!ALLOWED_TYPES.includes(file.type)) {
        return NextResponse.json(
          { error: "File type not allowed", code: "INVALID_TYPE" },
          {
            status: 400,
            headers: getCorsHeaders(request, "GET, POST, DELETE, OPTIONS"),
          },
        );
      }

      if (file.size > MAX_SIZE) {
        return NextResponse.json(
          { error: `File too large (max ${MAX_SIZE / 1024 / 1024} MB)`, code: "FILE_TOO_LARGE" },
          {
            status: 413,
            headers: getCorsHeaders(request, "GET, POST, DELETE, OPTIONS"),
          },
        );
      }

      caption = (formData.get("caption") as string | null) || file.name || null;
      photoTag = (formData.get("photo_tag") as string | null) || null;
      isPanorama = formData.get("is_panorama") === "true";

      const buffer = Buffer.from(await file.arrayBuffer());
      const ext = file.name.split(".").pop() || "jpg";
      const filename = `${graveId}-${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
      const folder = isPanorama ? "grave-photos/panorama" : "grave-photos";
      storagePath = `${folder}/${graveId}/${filename}`;

      // Panoramas are stored as-is (need full resolution); gallery photos resized.
      const processed = isPanorama
        ? buffer
        : await sharp(buffer)
          .resize(1600, 1600, { fit: "inside", withoutEnlargement: true })
          .jpeg({ quality: 85 })
          .toBuffer();

      const storage = getStorage();
      const { url, error: uploadError } = await storage.upload(
        "grave-photos",
        storagePath,
        processed,
      );

      if (uploadError || !url) {
        console.error("Storage upload error:", uploadError);
        return NextResponse.json(
          { error: "Upload failed", code: "UPLOAD_ERROR" },
          {
            status: 500,
            headers: getCorsHeaders(request, "GET, POST, DELETE, OPTIONS"),
          },
        );
      }
      storagePath = url;
    } else {
      // Legacy JSON path — caller already uploaded via client storage
      const body = await request.json();
      storagePath = body.storage_path;
      caption = body.caption ?? null;
      photoTag = body.photo_tag ?? null;
      isPanorama = Boolean(body.is_panorama);

      if (!storagePath) {
        return NextResponse.json(
          { error: "Missing required field: storage_path", code: "VALIDATION_ERROR" },
          {
            status: 400,
            headers: getCorsHeaders(request, "GET, POST, DELETE, OPTIONS"),
          },
        );
      }
    }

    const { data: photo, error } = await db
      .from("grave_photos")
      .insert([{
        grave_id: graveId,
        storage_path: storagePath,
        caption,
        photo_tag: photoTag,
        is_panorama: isPanorama,
        uploaded_by: auth.userId || null,
      }])
      .select("id, grave_id, storage_path, caption, photo_tag, is_panorama, created_at")
      .single();

    if (error) {
      console.error("DB error:", error);
      return NextResponse.json(
        { error: "Failed to create grave photo", code: "DB_ERROR" },
        {
          status: 500,
          headers: getCorsHeaders(request, "GET, POST, DELETE, OPTIONS"),
        },
      );
    }

    return NextResponse.json(
      { photo },
      {
        status: 201,
        headers: getCorsHeaders(request, "GET, POST, DELETE, OPTIONS"),
      },
    );
  } catch (err) {
    console.error("Error creating grave photo:", err);
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Internal server error",
        code: "INTERNAL_ERROR",
      },
      {
        status: 500,
        headers: getCorsHeaders(request, "GET, POST, DELETE, OPTIONS"),
      },
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ graveId: string }> },
) {
  const auth = await verifyAuth(request);
  if (!auth.valid) {
    return NextResponse.json(
      { error: auth.error ?? "Unauthorized", code: "UNAUTHORIZED" },
      {
        status: 401,
        headers: getCorsHeaders(request, "GET, POST, DELETE, OPTIONS"),
      },
    );
  }
  const isAdminLevel = auth.userRole === "owner" || auth.userRole === "admin" || auth.userRole === "editor" || auth.profileRole === "admin" || auth.profileRole === "editor";
  if (!isAdminLevel) {
    return NextResponse.json(
      { error: "Insufficient permissions", code: "FORBIDDEN" },
      {
        status: 403,
        headers: getCorsHeaders(request, "GET, POST, DELETE, OPTIONS"),
      },
    );
  }

  try {
    const { graveId } = await params;
    const url = new URL(request.url);
    const photoId = url.searchParams.get("photoId");

    if (!photoId) {
      return NextResponse.json(
        { error: "Missing photoId parameter", code: "MISSING_FIELD" },
        {
          status: 400,
          headers: getCorsHeaders(request, "GET, POST, DELETE, OPTIONS"),
        },
      );
    }

    const { db, authorized } = await getAuthorizedGrave(graveId, auth.familyId);
    if (!authorized) {
      return NextResponse.json(
        { error: "Grave record not found", code: "NOT_FOUND" },
        {
          status: 404,
          headers: getCorsHeaders(request, "GET, POST, DELETE, OPTIONS"),
        },
      );
    }

    // Verify the photo belongs to this grave before deleting
    const { data: photo } = await db
      .from("grave_photos")
      .select("id")
      .eq("id", photoId)
      .eq("grave_id", graveId)
      .maybeSingle();

    if (!photo) {
      return NextResponse.json(
        { error: "Photo not found", code: "NOT_FOUND" },
        {
          status: 404,
          headers: getCorsHeaders(request, "GET, POST, DELETE, OPTIONS"),
        },
      );
    }

    const { error } = await db
      .from("grave_photos")
      .delete()
      .eq("id", photoId)
      .execute();

    if (error) {
      console.error("DB error:", error);
      return NextResponse.json(
        { error: "Failed to delete grave photo", code: "DB_ERROR" },
        {
          status: 500,
          headers: getCorsHeaders(request, "GET, POST, DELETE, OPTIONS"),
        },
      );
    }

    return new NextResponse(null, {
      status: 204,
      headers: getCorsHeaders(request, "GET, POST, DELETE, OPTIONS"),
    });
  } catch (err) {
    console.error("Error deleting grave photo:", err);
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Internal server error",
        code: "INTERNAL_ERROR",
      },
      {
        status: 500,
        headers: getCorsHeaders(request, "GET, POST, DELETE, OPTIONS"),
      },
    );
  }
}
