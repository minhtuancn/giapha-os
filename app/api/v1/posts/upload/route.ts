import { NextRequest, NextResponse } from "next/server";
import { verifyAuth } from "@/utils/api/auth";
import { getStorage } from "@/lib/storage";
import { getCorsHeaders } from "@/utils/api/cors";
import { rateLimitMiddleware, getClientIp } from "@/utils/api/rateLimit";
import sharp from "sharp";

export const runtime = "nodejs";

const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_SIZE = 10 * 1024 * 1024; // 10 MB

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, { status: 204, headers: getCorsHeaders(request, "POST, OPTIONS") });
}

// POST /api/v1/posts/upload — upload an image for a post (returns URL).
// Validates MIME, resizes to max 1600px, stores under posts/ prefix.
export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  const rl = rateLimitMiddleware(`post-upload:${ip}`, { maxTokens: 10, refillRate: 0.17, windowMs: 60_000 });
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many uploads", code: "RATE_LIMITED" }, { status: 429, headers: { "Retry-After": "60", ...getCorsHeaders(request, "POST, OPTIONS") } });
  }
  const auth = await verifyAuth(request);
  if (!auth.valid) return NextResponse.json({ error: auth.error ?? "Unauthorized", code: "UNAUTHORIZED" }, { status: 401 });
  try {
    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    if (!file) return NextResponse.json({ error: "No file provided", code: "MISSING_FILE" }, { status: 400 });
    if (!ALLOWED_TYPES.has(file.type)) return NextResponse.json({ error: "Only JPEG/PNG/WebP allowed", code: "INVALID_TYPE" }, { status: 400 });
    if (file.size > MAX_SIZE) return NextResponse.json({ error: "File too large (max 10MB)", code: "FILE_TOO_LARGE" }, { status: 400 });
    const buffer = Buffer.from(await file.arrayBuffer());
    // Normalize orientation + cap dimensions.
    const optimized = await sharp(buffer).rotate().resize(1600, 1600, { fit: "inside", withoutEnlargement: true }).jpeg({ quality: 82 }).toBuffer();
    const storage = getStorage();
    const filename = `posts/${auth.userId}-${Date.now()}.jpg`;
    const { url, error } = await storage.upload("gallery", filename, optimized);
    if (error || !url) return NextResponse.json({ error: error ?? "Upload failed", code: "UPLOAD_FAILED" }, { status: 500 });
    return NextResponse.json({ url }, { status: 201, headers: getCorsHeaders(request, "POST, OPTIONS") });
  } catch {
    return NextResponse.json({ error: "Internal server error", code: "INTERNAL_ERROR" }, { status: 500 });
  }
}
