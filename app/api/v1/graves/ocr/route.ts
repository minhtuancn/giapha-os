import { NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { extractGraveDetails } from "@/lib/ocr/extractGraveDetails";
import { getFamilyOcrProvider } from "@/lib/ocr/getOcrProvider";
import { getStorage } from "@/lib/storage";
import { StorageObjectTooLargeError } from "@/lib/storage/types";
import { verifyAuth } from "@/utils/api/auth";
import { getCorsHeaders } from "@/utils/api/cors";
import { checkRateLimit, getClientIp } from "@/utils/api/rateLimit";

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const OCR_RATE_LIMIT = { maxTokens: 10, refillRate: 10 / 60, windowMs: 60_000 };

type GravePhoto = { storage_path: string; grave_id: string };
type GraveRecord = { person_id: string };
type Person = { branch_id: string | null };
type Branch = { family_id: string };
type OcrInput = { buffer: Buffer; mimeType: string };

function json(request: Request, data: unknown, status = 200) {
  return Response.json(data, { status, headers: getCorsHeaders(request, "POST, OPTIONS") });
}

function isAllowedImageMimeType(mimeType: string | undefined): mimeType is "image/jpeg" | "image/png" | "image/webp" {
  return mimeType === "image/jpeg" || mimeType === "image/png" || mimeType === "image/webp";
}

function detectImageMimeType(buffer: Buffer): "image/jpeg" | "image/png" | "image/webp" | null {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image/jpeg";
  }
  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return "image/png";
  }
  if (buffer.length >= 12 && buffer.subarray(0, 4).toString("ascii") === "RIFF" && buffer.subarray(8, 12).toString("ascii") === "WEBP") {
    return "image/webp";
  }
  return null;
}

async function readStream(body: ReadableStream<Uint8Array>): Promise<Buffer | null> {
  const reader = body.getReader();
  const chunks: Buffer[] = [];
  let length = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > MAX_IMAGE_BYTES) return null;
      chunks.push(Buffer.from(value));
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks, length);
}

async function readUploadedFile(file: File): Promise<OcrInput | null> {
  if (!isAllowedImageMimeType(file.type) || file.size > MAX_IMAGE_BYTES) return null;
  const buffer = Buffer.from(await file.arrayBuffer());
  const detectedMimeType = detectImageMimeType(buffer);
  if (detectedMimeType !== file.type) return null;
  return { buffer, mimeType: detectedMimeType };
}

async function findFamilyPhoto(gravePhotoId: string, familyId: string): Promise<GravePhoto | null> {
  const db = getDb(familyId);
  const { data: photo, error: photoError } = await db.from("grave_photos").select("storage_path, grave_id").eq("id", gravePhotoId).single() as { data: GravePhoto | null; error?: string };
  if (photoError || !photo) return null;

  const { data: grave, error: graveError } = await db.from("grave_records").select("person_id").eq("id", photo.grave_id).single() as { data: GraveRecord | null; error?: string };
  if (graveError || !grave) return null;

  const { data: person, error: personError } = await db.from("persons").select("branch_id").eq("id", grave.person_id).single() as { data: Person | null; error?: string };
  if (personError || !person?.branch_id) return null;

  const { data: branch, error: branchError } = await db.from("branches").select("family_id").eq("id", person.branch_id).single() as { data: Branch | null; error?: string };
  if (branchError || !branch || branch.family_id !== familyId) return null;

  return photo;
}

async function readSavedPhoto(photo: GravePhoto): Promise<OcrInput | null> {
  const object = await getStorage().download("grave-photos", photo.storage_path, { maxBytes: MAX_IMAGE_BYTES });
  if ((object.contentType !== undefined && !isAllowedImageMimeType(object.contentType)) || (object.contentLength !== undefined && object.contentLength > MAX_IMAGE_BYTES)) {
    return null;
  }

  const buffer = await readStream(object.body);
  if (!buffer) return null;
  const detectedMimeType = detectImageMimeType(buffer);
  if (!detectedMimeType) return null;
  return { buffer, mimeType: detectedMimeType };
}

export async function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request, "POST, OPTIONS") });
}

export async function POST(request: NextRequest) {
  const _familyId = request.headers ? request.headers.get("x-family-id") || undefined : undefined;
  const auth = await verifyAuth(request);
  if (!auth.valid) return json(request, { error: "Unauthorized" }, 401);
  if (auth.userRole !== "admin" && auth.userRole !== "editor") return json(request, { error: "Forbidden" }, 403);
  if (!auth.userId || !auth.familyId) return json(request, { error: "Forbidden" }, 403);

  const rateLimit = checkRateLimit(`grave-ocr:${auth.userId}:${getClientIp(request)}`, OCR_RATE_LIMIT);
  if (!rateLimit.allowed) return json(request, { error: "Too many OCR requests", code: "RATE_LIMITED" }, 429);

  try {
    const contentType = request.headers.get("content-type") ?? "";
    const isMultipart = contentType.startsWith("multipart/form-data");
    const isJson = contentType.startsWith("application/json");
    if (!isMultipart && !isJson) return json(request, { error: "Expected JSON or multipart form data" }, 400);

    let input: OcrInput | null;
    if (isMultipart) {
      const formData = await request.formData();
      const file = formData.get("file");
      if (!(file instanceof File) || formData.has("gravePhotoId")) return json(request, { error: "Provide exactly one OCR input" }, 400);
      input = await readUploadedFile(file);
    } else {
      const body = await request.json() as { gravePhotoId?: unknown };
      if (typeof body.gravePhotoId !== "string" || !body.gravePhotoId.trim() || Object.keys(body).length !== 1) {
        return json(request, { error: "Provide exactly one OCR input" }, 400);
      }
      const photo = await findFamilyPhoto(body.gravePhotoId, auth.familyId);
      if (!photo) return json(request, { error: "Grave photo not found" }, 404);
      try {
        input = await readSavedPhoto(photo);
      } catch (error) {
        if (error instanceof StorageObjectTooLargeError || (error as { code?: string }).code === "STORAGE_OBJECT_TOO_LARGE") {
          return json(request, { error: "Invalid image" }, 400);
        }
        return json(request, { error: "Unable to read grave photo" }, 502);
      }
    }

    if (!input) return json(request, { error: "Invalid image" }, 400);
    const provider = await getFamilyOcrProvider(auth.familyId);
    if (!provider) return json(request, { error: "OCR is not configured" }, 400);

    let result;
    try {
      result = await provider.recognize(input);
    } catch {
      return json(request, { error: "OCR provider is unavailable" }, 502);
    }
    return json(request, {
      rawText: result.rawText,
      ...(result.confidence === undefined ? {} : { confidence: result.confidence }),
      suggested: extractGraveDetails(result.rawText),
    });
  } catch {
    return json(request, { error: "Failed to process grave marker image" }, 500);
  }
}
