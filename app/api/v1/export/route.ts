import { readBackup } from "@/lib/backup/export";
import { verifyAuth } from "@/utils/api/auth";
import { tenantScope } from "@/utils/api/permissions";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";
import { NextRequest, NextResponse } from "next/server";

/**
 * GET /api/v1/export?rootId=xxx
 * Export family tree data as JSON.
 * If rootId is provided, exports subtree from that person downward.
 * Otherwise exports all data.
 */
export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: getCorsHeaders(req, "GET, OPTIONS") });
}

export async function GET(req: NextRequest) {
  const auth = await verifyAuth(req);
  if (!auth.valid) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: getCorsHeaders(req, "GET, OPTIONS") });
  }

  // Chỉ admin, editor, owner mới được xuất dữ liệu
  if (!["admin", "editor", "owner"].includes(auth.userRole ?? "")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403, headers: getCorsHeaders(req, "GET, OPTIONS") });
  }

  try {
    const backup = await readBackup(getDb(tenantScope(auth)), {
      rootId: req.nextUrl.searchParams.get("rootId"),
      privateDetails: false,
    });
    return NextResponse.json(backup, { headers: getCorsHeaders(req, "GET, OPTIONS") });
  } catch (error) {
    console.error("Export failed:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500, headers: getCorsHeaders(req, "GET, OPTIONS") });
  }
}
