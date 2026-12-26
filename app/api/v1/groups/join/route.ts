import { NextRequest } from "next/server";
import { verifyAuth, hasFamilyAccess } from "@/utils/api/auth";
import { tenantScope } from "@/utils/api/permissions";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";

function errorResponse(request: Request, error: string, code: string, status: number) {
  return Response.json({ error, code }, { status, headers: getCorsHeaders(request, "POST, OPTIONS") });
}

export async function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request, "POST, OPTIONS") });
}

// POST /api/v1/groups/join — join a group with an invite code.
// Caller must be a member of the group family (groups are family-scoped).
export async function POST(request: NextRequest) {
  const auth = await verifyAuth(request);
  if (!auth.valid) return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  try {
    const body = await request.json();
    const code = (body.invite_code || "").toString().trim().toUpperCase();
    if (!code) return errorResponse(request, "invite_code required", "VALIDATION_ERROR", 400);
    const db = getDb(tenantScope(auth));
    const { data: group } = await db.from("groups").select("id, family_id, name").eq("invite_code", code).maybeSingle();
    if (!group || !hasFamilyAccess(auth, (group as { family_id: string }).family_id)) {
      return errorResponse(request, "Invalid invite code", "NOT_FOUND", 404);
    }
    const groupId = (group as { id: string }).id;
    const { data: existing } = await db
      .from("group_members")
      .select("id")
      .eq("group_id", groupId)
      .eq("user_id", auth.userId!)
      .maybeSingle();
    if (existing) return Response.json({ ok: true, already: true }, { status: 200, headers: getCorsHeaders(request, "POST, OPTIONS") });
    const { error } = await db
      .from("group_members")
      .insert([{ group_id: groupId, user_id: auth.userId!, role: "member" }])
      .execute();
    if (error) return errorResponse(request, "Failed to join group", "DB_ERROR", 500);
    // Notify the group owner that a new member joined via invite code.
    void (async () => {
      try {
        const { data: ownerRows } = await db
          .from("group_members")
          .select("user_id")
          .eq("group_id", groupId)
          .eq("role", "owner")
          .execute();
        for (const o of ownerRows ?? []) {
          if ((o as { user_id: string }).user_id === auth.userId!) continue;
          await db.from("notifications").insert([{
            user_id: (o as { user_id: string }).user_id,
            title: "Thành viên mới trong nhóm",
            body: `Có thành viên vừa tham gia nhóm ${(group as { name: string }).name} qua mã mời.`,
            type: "group",
            link: "/dashboard/groups",
          }]).execute();
        }
      } catch { /* non-fatal */ }
    })();
    return Response.json({ ok: true, name: (group as { name: string }).name }, { status: 201, headers: getCorsHeaders(request, "POST, OPTIONS") });
  } catch {
    return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500);
  }
}
