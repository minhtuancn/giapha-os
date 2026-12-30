import { BACKUP_TABLES, FILE_PREFIX } from "@/lib/backup/tables";
import { getDb } from "@/lib/db";
import { getStorage } from "@/lib/storage";
import { isSafeFile, type StoredFile } from "@/lib/storage/stored-file";
import { verifyAuth } from "@/utils/api/auth";
import { getCorsHeaders } from "@/utils/api/cors";
import { isFamilyAdmin, tenantScope } from "@/utils/api/permissions";
import { NextRequest, NextResponse } from "next/server";
import sharp from "sharp";

const METHODS = "GET, PUT, OPTIONS";
const MAX_BYTES = 25 * 1024 * 1024;

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, { status: 204, headers: getCorsHeaders(request, METHODS) });
}

/** The file named by ?file=storage://bucket/path, if a row of the caller's family uses it. */
async function findFile(request: NextRequest): Promise<{ file: StoredFile } | { status: number }> {
  const auth = await verifyAuth(request);
  if (!auth.valid) return { status: 401 };
  if (!auth.familyId || !isFamilyAdmin(auth)) return { status: 403 };
  const name = request.nextUrl.searchParams.get("file") ?? "";
  const [bucket, ...path] = name.replace(FILE_PREFIX, "").split("/");
  const file = { bucket, path: path.join("/") };
  if (!name.startsWith(FILE_PREFIX) || !isSafeFile(file)) return { status: 400 };

  const db = getDb(tenantScope(auth));
  const url = getStorage().getPublicUrl(file.bucket, file.path);
  const uses = await Promise.all(
    BACKUP_TABLES.filter((definition) => definition.file).map(({ table, file: column }) =>
      db.from(table).select("id").eq(column!, url).limit(1).execute(),
    ),
  );
  if (uses.some(({ data }) => data?.length)) return { file };
  const lists = await Promise.all(BACKUP_TABLES.filter((definition) => definition.files).map(async ({ table, files }) => ((await db.from(table).select(files!).execute()).data ?? []).flatMap((row: Record<string, unknown>) => row[files!])));
  return lists.flat().includes(url) ? { file } : { status: 404 };
}

/** One stored picture, for the browser to put in the backup. */
export async function GET(request: NextRequest) {
  const headers = getCorsHeaders(request, METHODS);
  const found = await findFile(request);
  if ("status" in found) return NextResponse.json({ error: "File not available" }, { status: found.status, headers });
  try {
    const { body } = await getStorage().download(found.file.bucket, found.file.path, { maxBytes: MAX_BYTES });
    return new NextResponse(body, {
      headers: { ...headers, "Content-Type": "application/octet-stream", "Cache-Control": "private, no-store" },
    });
  } catch {
    return NextResponse.json({ error: "File not available" }, { status: 404, headers });
  }
}

/** Puts a picture from a backup back. A file that is already there is never replaced. */
export async function PUT(request: NextRequest) {
  const headers = getCorsHeaders(request, METHODS);
  const found = await findFile(request);
  if ("status" in found) return NextResponse.json({ error: "File not accepted" }, { status: found.status, headers });
  const { bucket, path } = found.file;
  const storage = getStorage();

  const existing = await storage.download(bucket, path).catch(() => null);
  if (existing) {
    await existing.body.cancel().catch(() => {});
    return NextResponse.json({ stored: false }, { headers });
  }
  const buffer = Buffer.from(await request.arrayBuffer());
  if (buffer.length > MAX_BYTES) return NextResponse.json({ error: "File too large" }, { status: 413, headers });
  const image = await sharp(buffer).metadata().catch(() => null);
  if (!image || image.format === "svg") return NextResponse.json({ error: "Not an image" }, { status: 400, headers });

  const { error } = await storage.upload(bucket, path, buffer);
  if (error) return NextResponse.json({ error: "Upload failed" }, { status: 500, headers });
  return NextResponse.json({ stored: true }, { headers });
}
