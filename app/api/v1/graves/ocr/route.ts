import { NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { extractGraveDetails } from "@/lib/ocr/extractGraveDetails";
import { getFamilyOcrProvider } from "@/lib/ocr/getOcrProvider";
import { getStorage } from "@/lib/storage";
import { verifyAuth } from "@/utils/api/auth";
import { getCorsHeaders } from "@/utils/api/cors";
import { checkRateLimit, getClientIp } from "@/utils/api/rateLimit";

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const OCR_RATE_LIMIT = { maxTokens: 10, refillRate: 10 / 60, windowMs: 60_000 };

type GravePhoto = {
  storage_path: string;
  mime_type?: string | null;
};

type OcrInput = {
  buffer: Buffer;
  mimeType: string;
};

function json(request: Request, data: unknown, status = 200) {
  return Response.json(data, { status, headers: getCorsHeaders(request, "POST, OPTIONS") });
}

function isImageMimeType(mimeType: string) {
  return mimeType.startsWith("image/");
}

async function readUploadedFile(file: File): Promise<OcrInput | null> {
  if (!isImageMimeType(file.type) || file.size > MAX_IMAGE_BYTES) return null;

  return { buffer: Buffer.from(await file.arrayBuffer()), mimeType: file.type };
}

async function readSavedPhoto(photo: GravePhoto): Promise<OcrInput | null> {
  const mimeType = photo.mime_type ?? "image/jpeg";
  if (!isImageMimeType(mimeType)) return null;

  const response = await fetch(getStorage().getPublicUrl("photos", photo.storage_path));
  if (!response.ok) return null;

  const buffer = Buffer.from(await response.arrayBuffer());
  if (buffer.length > MAX_IMAGE_BYTES) return null;

  return { buffer, mimeType };
}

export async function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request, "POST, OPTIONS") });
}

export async function POST(request: NextRequest) {
  const auth = await verifyAuth(request);
  if (!auth.valid) return json(request, { error: "Unauthorized" }, 401);
  if (auth.userRole !== "admin" && auth.userRole !== "editor") {
    return json(request, { error: "Forbidden" }, 403);
  }
  if (!auth.userId || !auth.familyId) return json(request, { error: "Forbidden" }, 403);

  const rateLimit = checkRateLimit(`grave-ocr:${auth.userId}:${getClientIp(request)}`, OCR_RATE_LIMIT);
  if (!rateLimit.allowed) {
    return json(request, { error: "Too many OCR requests", code: "RATE_LIMITED" }, 429);
  }

  try {
    const contentType = request.headers.get("content-type") ?? "";
    const isMultipart = contentType.startsWith("multipart/form-data");
    const isJson = contentType.startsWith("application/json");
    if (!isMultipart && !isJson) return json(request, { error: "Expected JSON or multipart form data" }, 400);

    let input: OcrInput | null = null;

    if (isMultipart) {
      const formData = await request.formData();
      const file = formData.get("file");
      if (!(file instanceof File) || formData.has("gravePhotoId")) {
        return json(request, { error: "Provide exactly one OCR input" }, 400);
      }
      input = await readUploadedFile(file);
    } else {
      const body = await request.json() as { gravePhotoId?: unknown };
      if (typeof body.gravePhotoId !== "string" || !body.gravePhotoId.trim() || Object.keys(body).length !== 1) {
        return json(request, { error: "Provide exactly one OCR input" }, 400);
      }

      const { data: photo } = await getDb()
        .from("grave_photos")
        .select("storage_path, mime_type, grave_records!inner(persons!inner(family_id))")
        .eq("id", body.gravePhotoId)
        .eq("grave_records.persons.family_id", auth.familyId)
        .single() as { data: GravePhoto | null };

      if (!photo) return json(request, { error: "Grave photo not found" }, 404);
      input = await readSavedPhoto(photo);
    }

    if (!input) return json(request, { error: "Invalid image" }, 400);

    const provider = await getFamilyOcrProvider(auth.familyId);
    if (!provider) return json(request, { error: "OCR is not configured" }, 400);

    const result = await provider.recognize(input);
    return json(request, {
      rawText: result.rawText,
      ...(result.confidence === undefined ? {} : { confidence: result.confidence }),
      suggested: extractGraveDetails(result.rawText),
    });
  } catch {
    return json(request, { error: "Failed to process grave marker image" }, 500);
  }
}
