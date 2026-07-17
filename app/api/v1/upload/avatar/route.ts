import { NextRequest, NextResponse } from "next/server";
import { verifyAuth } from "@/utils/api/auth";
import { getStorage } from "@/lib/storage";
import { getCorsHeaders } from "@/utils/api/cors";
import { rateLimitMiddleware, getClientIp } from "@/utils/api/rateLimit";
import sharp from "sharp";

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, { status: 204, headers: getCorsHeaders(request, "POST, OPTIONS") });
}

export async function POST(request: NextRequest) {
  // Rate limit: 10 uploads per minute per IP
  const ip = getClientIp(request);
  const rl = rateLimitMiddleware(`avatar:${ip}`, { maxTokens: 10, refillRate: 0.17, windowMs: 60_000 });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many upload requests", code: "RATE_LIMITED" },
      { status: 429, headers: { "Retry-After": "60", ...getCorsHeaders(request, "POST, OPTIONS") } }
    );
  }

  const auth = await verifyAuth(request);
  if (!auth.valid) {
    return NextResponse.json(
      { error: auth.error ?? "Unauthorized", code: "UNAUTHORIZED" },
      { status: 401, headers: getCorsHeaders(request, "POST, OPTIONS") }
    );
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json(
        { error: "No file provided", code: "MISSING_FILE" },
        { status: 400, headers: getCorsHeaders(request, "POST, OPTIONS") }
      );
    }

    if (!file.type.startsWith("image/")) {
      return NextResponse.json(
        { error: "File must be an image", code: "INVALID_TYPE" },
        { status: 400, headers: getCorsHeaders(request, "POST, OPTIONS") }
      );
    }

    const MAX_SIZE = 5 * 1024 * 1024; // 5 MB
    if (file.size > MAX_SIZE) {
      return NextResponse.json(
        { error: "File too large (max 5 MB)", code: "FILE_TOO_LARGE" },
        { status: 413, headers: getCorsHeaders(request, "POST, OPTIONS") }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const resized = await sharp(buffer)
      .resize(600, 600, { fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 85 })
      .toBuffer();

    const filename = `${auth.userId}-${Date.now()}.jpg`;
    const storage = getStorage();
    const { url, error } = await storage.upload("avatars", filename, resized);

    if (error) {
      return NextResponse.json(
        { error: "Upload failed", code: "UPLOAD_ERROR" },
        { status: 500, headers: getCorsHeaders(request, "POST, OPTIONS") }
      );
    }

    return NextResponse.json({ url }, { status: 200, headers: getCorsHeaders(request, "POST, OPTIONS") });
  } catch (err) {
    console.error("Avatar upload error:", err);
    return NextResponse.json(
      { error: "Internal server error", code: "INTERNAL_ERROR" },
      { status: 500, headers: getCorsHeaders(request, "POST, OPTIONS") }
    );
  }
}
