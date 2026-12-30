import { compareBackup } from "@/lib/backup/compare";
import { readBackup } from "@/lib/backup/export";
import { BackupError, parseBackup, restoreBackup } from "@/lib/backup/restore";
import { getDb } from "@/lib/db";
import { verifyAuth } from "@/utils/api/auth";
import { getCorsHeaders } from "@/utils/api/cors";
import { isFamilyAdmin, tenantScope } from "@/utils/api/permissions";
import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { NextRequest, NextResponse } from "next/server";

const METHODS = "GET, POST, OPTIONS";

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, { status: 204, headers: getCorsHeaders(request, METHODS) });
}

async function requireAdmin(request: NextRequest) {
  const headers = getCorsHeaders(request, METHODS);
  const auth = await verifyAuth(request);
  if (!auth.valid || !auth.userId) return { denied: NextResponse.json({ error: "Unauthorized" }, { status: 401, headers }) };
  if (!auth.familyId || !isFamilyAdmin(auth)) return { denied: NextResponse.json({ error: "Forbidden" }, { status: 403, headers }) };
  return { headers, userId: auth.userId, db: getDb(tenantScope(auth)) };
}

/** GET /api/v1/backup?rootId= — everything recorded about the family, private details included. */
export async function GET(request: NextRequest) {
  const access = await requireAdmin(request);
  if (access.denied) return access.denied;
  try {
    const backup = await readBackup(access.db, { rootId: request.nextUrl.searchParams.get("rootId"), privateDetails: true });
    return NextResponse.json(backup, { headers: { ...access.headers, "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("Backup failed:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500, headers: access.headers });
  }
}

/**
 * POST /api/v1/backup — replaces the family's data with the file. Everything
 * happens in one transaction, so a bad file changes nothing. With ?check=1 only
 * says what would change.
 */
export async function POST(request: NextRequest) {
  const access = await requireAdmin(request);
  if (access.denied) return access.denied;
  const { db, headers, userId } = access;
  try {
    const rows = parseBackup(await request.json().catch(() => null));
    if (request.nextUrl.searchParams.has("check")) return NextResponse.json({ comparison: await compareBackup(db, rows) }, { headers });
    const restored = await db.transaction((tx) => restoreBackup(tx, rows, userId));
    revalidatePath("/dashboard", "layout");
    return NextResponse.json({ restored }, { headers });
  } catch (error) {
    const t = await getTranslations("backupErrors");
    if (error instanceof BackupError) {
      return NextResponse.json({ error: t(error.key, error.values) }, { status: 400, headers });
    }
    console.error("Restore failed, rolled back:", error);
    return NextResponse.json({ error: t("failed") }, { status: 500, headers });
  }
}
