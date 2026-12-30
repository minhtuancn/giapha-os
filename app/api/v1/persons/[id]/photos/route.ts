import { NextRequest, NextResponse } from "next/server";
import { verifyAuth } from "@/utils/api/auth";
import { isFamilyEditor, tenantScope } from "@/utils/api/permissions";
import { getDb } from "@/lib/db";
import { getStorage } from "@/lib/storage";
import { storedPath } from "@/lib/storage/stored-file";
import { getCorsHeaders } from "@/utils/api/cors";
import { rateLimitMiddleware, getClientIp } from "@/utils/api/rateLimit";
import sharp from "sharp";

export const runtime = "nodejs";

const MAX_SIZE = 10 * 1024 * 1024; // 10 MB
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, {
    status: 204,
    headers: getCorsHeaders(request, "GET, POST, DELETE, OPTIONS"),
  });
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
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

  try {
    const { id } = await params;
    const url = new URL(request.url);
    const limit = Math.min(parseInt(url.searchParams.get("limit") || "100"), 1000);

    const db = getDb(tenantScope(auth));
    const { data: rows, error } = await db
      .from("person_photos")
      .select("id, person_id, storage_path, caption, created_at")
      .eq("person_id", id)
      .order("created_at", { ascending: false })
      .limit(limit)
      .execute();

    if (error) {
      console.error("DB error:", error);
      return NextResponse.json(
        { error: "Failed to fetch photos", code: "DB_ERROR" },
        {
          status: 500,
          headers: getCorsHeaders(request, "GET, POST, DELETE, OPTIONS"),
        },
      );
    }

    return NextResponse.json(
      { photos: rows || [] },
      {
        status: 200,
        headers: {
          ...getCorsHeaders(request, "GET, POST, DELETE, OPTIONS"),
          "Cache-Control": "private, no-cache",
        },
      },
    );
  } catch (err) {
    console.error("Person photo fetch error:", err);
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
  { params }: { params: Promise<{ id: string }> },
) {
  const ip = getClientIp(request);
  const rl = rateLimitMiddleware(`person-photo:${ip}`, {
    maxTokens: 20,
    refillRate: 0.33,
    windowMs: 60_000,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many upload requests", code: "RATE_LIMITED" },
      {
        status: 429,
        headers: getCorsHeaders(request, "GET, POST, DELETE, OPTIONS"),
      }
    );
  }

  const auth = await verifyAuth(request);
  if (!auth.valid) {
    return NextResponse.json(
      { error: auth.error ?? "Unauthorized", code: "UNAUTHORIZED" },
      {
        status: 401,
        headers: getCorsHeaders(request, "GET, POST, DELETE, OPTIONS"),
      }
    );
  }

  if (!isFamilyEditor(auth)) {
    return NextResponse.json(
      { error: "Insufficient permissions", code: "FORBIDDEN" },
      { status: 403, headers: getCorsHeaders(request, "GET, POST, DELETE, OPTIONS") }
    );
  }

  try {
    const { id } = await params;
    const formData = await request.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json(
        { error: "No file provided", code: "MISSING_FILE" },
        {
          status: 400,
          headers: getCorsHeaders(request, "GET, POST, DELETE, OPTIONS"),
        }
      );
    }

    if (!ALLOWED_TYPES.includes(file.type)) {
      return NextResponse.json(
        { error: "File type not allowed", code: "INVALID_TYPE" },
        {
          status: 400,
          headers: getCorsHeaders(request, "GET, POST, DELETE, OPTIONS"),
        }
      );
    }

    if (file.size > MAX_SIZE) {
      return NextResponse.json(
        { error: "File too large (max 10 MB)", code: "FILE_TOO_LARGE" },
        {
          status: 413,
          headers: getCorsHeaders(request, "GET, POST, DELETE, OPTIONS"),
        }
      );
    }

    // Verify person belongs to an accessible family
    const db = getDb(tenantScope(auth));
    const { data: person, error: personError } = await db
      .from("persons")
      .select("id")
      .eq("id", id)
      .single();

    if (personError || !person) {
      return NextResponse.json(
        { error: "Person not found", code: "NOT_FOUND" },
        {
          status: 404,
          headers: getCorsHeaders(request, "GET, POST, DELETE, OPTIONS"),
        }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const ext = file.name.split(".").pop() || "jpg";
    const filename = `${id}-${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
    const storagePath = `${id}/${filename}`;

    // Resize to max 1200px for gallery display
    const resized = await sharp(buffer)
      .resize(1200, 1200, { fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 85 })
      .toBuffer();

    const storage = getStorage();
    const { url, error: uploadError } = await storage.upload(
      "photos",
      storagePath,
      resized
    );

    if (uploadError || !url) {
      return NextResponse.json(
        { error: "Upload failed", code: "UPLOAD_ERROR" },
        {
          status: 500,
          headers: getCorsHeaders(request, "GET, POST, DELETE, OPTIONS"),
        }
      );
    }

    const { data: photo, error: dbError } = await db
      .from("person_photos")
      .insert({
        person_id: id,
        storage_path: url,
        caption: file.name,
        uploaded_by: auth.userId,
      })
      .select("id, person_id, storage_path, caption, created_at")
      .single();

    if (dbError) {
      return NextResponse.json(
        { error: "Failed to save photo record", code: "DB_ERROR" },
        {
          status: 500,
          headers: getCorsHeaders(request, "GET, POST, DELETE, OPTIONS"),
        }
      );
    }

    return NextResponse.json({ photo }, { status: 201, headers: getCorsHeaders(request, "GET, POST, DELETE, OPTIONS") });
  } catch (err) {
    console.error("Person photo upload error:", err);
    return NextResponse.json(
      { error: "Internal server error", code: "INTERNAL_ERROR" },
      {
        status: 500,
        headers: getCorsHeaders(request, "GET, POST, DELETE, OPTIONS"),
      }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await verifyAuth(request);
  if (!auth.valid) {
    return NextResponse.json(
      { error: auth.error ?? "Unauthorized", code: "UNAUTHORIZED" },
      { status: 401, headers: getCorsHeaders(request, "GET, POST, DELETE, OPTIONS") }
    );
  }

  if (!isFamilyEditor(auth)) {
    return NextResponse.json(
      { error: "Insufficient permissions", code: "FORBIDDEN" },
      { status: 403, headers: getCorsHeaders(request, "GET, POST, DELETE, OPTIONS") }
    );
  }

  const { id } = await params;

  try {
    const url = new URL(request.url);
    const photoId = url.searchParams.get("photoId");

    if (!photoId) {
      return NextResponse.json(
        { error: "Missing photoId parameter", code: "MISSING_FIELD" },
        { status: 400, headers: getCorsHeaders(request, "GET, POST, DELETE, OPTIONS") }
      );
    }

    const db = getDb(tenantScope(auth));

    // Get the photo to find its storage path for cleanup
    const { data: photo, error: fetchError } = await db
      .from("person_photos")
      .select("id, storage_path, person_id")
      .eq("id", photoId)
      .eq("person_id", id)
      .single();

    if (fetchError || !photo) {
      return NextResponse.json(
        { error: "Photo not found", code: "NOT_FOUND" },
        { status: 404, headers: getCorsHeaders(request, "GET, POST, DELETE, OPTIONS") }
      );
    }

    // Delete from storage
    const storage = getStorage();
    const { error: storageError } = await storage.delete("photos", [storedPath(storage, photo.storage_path)]);
    if (storageError) console.error("Storage delete error:", storageError);

    // Delete DB record
    const { error: dbError } = await db
      .from("person_photos")
      .delete()
      .eq("id", photoId)
      .execute();

    if (dbError) {
      return NextResponse.json(
        { error: "Failed to delete photo record", code: "DB_ERROR" },
        { status: 500, headers: getCorsHeaders(request, "GET, POST, DELETE, OPTIONS") }
      );
    }

    return new NextResponse(null, {
      status: 204,
      headers: getCorsHeaders(request, "GET, POST, DELETE, OPTIONS"),
    });
  } catch (err) {
    console.error("Person photo delete error:", err);
    return NextResponse.json(
      { error: "Internal server error", code: "INTERNAL_ERROR" },
      { status: 500, headers: getCorsHeaders(request, "GET, POST, DELETE, OPTIONS") }
    );
  }
}
