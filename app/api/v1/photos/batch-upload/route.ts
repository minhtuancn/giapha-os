import { NextRequest, NextResponse } from "next/server";
import { verifyAuth } from "@/utils/api/auth";
import { getStorage } from "@/lib/storage";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";
import sharp from "sharp";

export const runtime = "nodejs";

const MAX_FILES = 10;
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, {
    status: 204,
    headers: getCorsHeaders(request, "POST, OPTIONS"),
  });
}

async function hasAuthorizedPersons(personIds: string[], familyId: string): Promise<boolean> {
  const db = getDb(familyId);
  const uniquePersonIds = [...new Set(personIds)];
  const { data: persons, error: personsError } = await db
    .from("persons")
    .select("id, branch_id")
    .in("id", uniquePersonIds)
    .execute();

  if (personsError || !persons || !uniquePersonIds.every((personId) => persons.some((person) => person.id === personId))) return false;

  const branchIds = [...new Set(persons.map((person) => person.branch_id).filter(Boolean))] as string[];
  if (branchIds.length === 0) return false;

  const { data: branches, error: branchesError } = await db
    .from("branches")
    .select("id")
    .in("id", branchIds)
    .eq("family_id", familyId)
    .execute();

  return !branchesError && branches?.length === branchIds.length;
}

export async function POST(request: NextRequest) {
  const familyId = request.headers ? request.headers.get("x-family-id") || undefined : undefined;
  const auth = await verifyAuth(request);
  if (!auth.valid) {
    return NextResponse.json(
      { error: auth.error ?? "Unauthorized", code: "UNAUTHORIZED" },
      { status: 401, headers: getCorsHeaders(request, "POST, OPTIONS") }
    );
  }
  if (!["owner", "admin", "editor"].includes(auth.userRole ?? "") || !auth.familyId) {
    return NextResponse.json(
      { error: "Forbidden", code: "FORBIDDEN" },
      { status: 403, headers: getCorsHeaders(request, "POST, OPTIONS") }
    );
  }

  try {
    const formData = await request.formData();
    const files = formData.getAll("files") as File[];
    const personIdsRaw = formData.get("personIds");

    if (!personIdsRaw) {
      return NextResponse.json(
        { error: "Missing personIds", code: "MISSING_PERSON_IDS" },
        { status: 400, headers: getCorsHeaders(request, "POST, OPTIONS") }
      );
    }

    let personIds: string[];
    try {
      personIds = JSON.parse(personIdsRaw as string);
    } catch {
      return NextResponse.json(
        { error: "Invalid personIds JSON", code: "INVALID_PERSON_IDS" },
        { status: 400, headers: getCorsHeaders(request, "POST, OPTIONS") }
      );
    }

    if (!Array.isArray(files) || files.length === 0) {
      return NextResponse.json(
        { error: "No files provided", code: "MISSING_FILES" },
        { status: 400, headers: getCorsHeaders(request, "POST, OPTIONS") }
      );
    }

    if (files.length > MAX_FILES) {
      return NextResponse.json(
        { error: `Tối đa ${MAX_FILES} ảnh mỗi lần upload`, code: "TOO_MANY_FILES" },
        { status: 400, headers: getCorsHeaders(request, "POST, OPTIONS") }
      );
    }

    if (files.length !== personIds.length) {
      return NextResponse.json(
        { error: "Số lượng file và personIds phải bằng nhau", code: "COUNT_MISMATCH" },
        { status: 400, headers: getCorsHeaders(request, "POST, OPTIONS") }
      );
    }
    if (!personIds.every((personId) => typeof personId === "string" && personId.length > 0)) {
      return NextResponse.json(
        { error: "Invalid personIds", code: "INVALID_PERSON_IDS" },
        { status: 400, headers: getCorsHeaders(request, "POST, OPTIONS") }
      );
    }
    if (!(await hasAuthorizedPersons(personIds, auth.familyId))) {
      return NextResponse.json(
        { error: "Person not found", code: "PERSON_NOT_FOUND" },
        { status: 404, headers: getCorsHeaders(request, "POST, OPTIONS") }
      );
    }

    const storage = getStorage();
    const db = getDb(familyId);
    const created: unknown[] = [];
    const errors: { index: number; error: string }[] = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const personId = personIds[i];

      // Validate type
      if (!ALLOWED_TYPES.includes(file.type)) {
        errors.push({ index: i, error: `File ${i + 1}: định dạng không hỗ trợ (${file.type})` });
        continue;
      }

      // Validate size
      if (file.size > MAX_FILE_SIZE) {
        errors.push({ index: i, error: `File ${i + 1}: quá lớn (max 10 MB)` });
        continue;
      }

      try {
        const buffer = Buffer.from(await file.arrayBuffer());

        // Resize to max 1200px for gallery display
        const resized = await sharp(buffer)
          .resize(1200, 1200, { fit: "inside", withoutEnlargement: true })
          .jpeg({ quality: 85 })
          .toBuffer();

        const filename = `${personId}-${Date.now()}-${i}.jpg`;
        const { url, error: uploadError } = await storage.upload(
          "photos",
          `${personId}/${filename}`,
          resized
        );

        if (uploadError) {
          errors.push({ index: i, error: `File ${i + 1}: upload thất bại` });
          continue;
        }

        const { data, error: dbError } = await db
          .from("person_photos")
          .insert({
            person_id: personId,
            storage_path: url ?? `${personId}/${filename}`,
            caption: file.name,
            uploaded_by: auth.userId,
          })
          .select("id, person_id, storage_path, caption, created_at")
          .single();

        if (dbError) {
          errors.push({ index: i, error: `File ${i + 1}: lỗi DB (${dbError})` });
          continue;
        }

        created.push(data);
      } catch (err) {
        errors.push({
          index: i,
          error: `File ${i + 1}: ${err instanceof Error ? err.message : "unknown error"}`,
        });
      }
    }

    return NextResponse.json(
      {
        success: created.length > 0,
        created: created.length,
        total: files.length,
        photos: created,
        errors,
      },
      { status: created.length > 0 ? 200 : 207, headers: getCorsHeaders(request, "POST, OPTIONS") }
    );
  } catch (err) {
    console.error("Batch photo upload error:", err);
    return NextResponse.json(
      { error: "Internal server error", code: "INTERNAL_ERROR" },
      { status: 500, headers: getCorsHeaders(request, "POST, OPTIONS") }
    );
  }
}
