import { NextRequest } from "next/server";
import { verifyAuth } from "@/utils/api/auth";
import { tenantScope, isPlatformAdmin } from "@/utils/api/permissions";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";

function errorResponse(request: Request, error: string, code: string, status: number) {
  return Response.json({ error, code }, { status, headers: getCorsHeaders(request, "POST, OPTIONS") });
}

export async function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request, "POST, OPTIONS") });
}

// POST /api/v1/groups/[slug]/invite — owner/admin generates (or regenerates)
// the group invite code.
export async function POST(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const auth = await verifyAuth(request);
  if (!auth.valid) return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  try {
    const { slug } = await params;
    const db = getDb(tenantScope(auth));
    // The slug param carries the GROUP ID here (see groups/[slug]/posts).
    const { data: membership } = await db
      .from("group_members")
      .select("role")
      .eq("group_id", slug)
      .eq("user_id", auth.userId!)
      .maybeSingle();
    const role = (membership as { role?: string } | null)?.role ?? "";
    if (role !== "owner" && role !== "admin" && !isPlatformAdmin(auth)) {
      return errorResponse(request, "Insufficient permissions", "FORBIDDEN", 403);
    }
    const code = Array.from({ length: 8 }, () =>
      "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[Math.floor(Math.random() * 32)],
    ).join("");
    const { data, error } = await db
      .from("groups")
      .update({ invite_code: code })
      .eq("id", slug)
      .select("id, name, invite_code")
      .single();
    if (error) return errorResponse(request, "Failed to generate code", "DB_ERROR", 500);
    return Response.json({ group: data }, { status: 200, headers: getCorsHeaders(request, "POST, OPTIONS") });
  } catch {
    return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500);
  }
}
