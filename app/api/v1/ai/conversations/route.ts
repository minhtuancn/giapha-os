import type { NextRequest } from "next/server";
import { contextFor } from "@/lib/assistant/chat";
import { forget, memoriesOf } from "@/lib/assistant/memory";
import { quotaOf } from "@/lib/assistant/quota";
import { suggestionsFor } from "@/lib/assistant/suggestions";
import { getDb } from "@/lib/db";
import { requireFamilyContext } from "@/utils/api/auth";
import { getCorsHeaders } from "@/utils/api/cors";
import { isFamilyEditor } from "@/utils/api/permissions";

const METHODS = "GET, DELETE, OPTIONS";

export async function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request, METHODS) });
}

/** GET /api/v1/ai/conversations → the caller's own talks in this family, newest first, what is remembered for them and what they could ask. */
export async function GET(request: NextRequest) {
  const headers = getCorsHeaders(request, METHODS);
  const caller = await requireFamilyContext(request);
  if ("error" in caller) return Response.json({ error: caller.error.message, code: "FORBIDDEN" }, { status: caller.error.status, headers });
  const db = getDb(caller.familyId);
  const viewing = new URL(request.url).searchParams.get("viewing");
  const canEdit = isFamilyEditor(caller.auth);
  const [{ data, error }, quota, memories, suggestions] = await Promise.all([
    db
      .from("assistant_conversations")
      .select("id, title, updated_at")
      .eq("user_id", caller.auth.userId!)
      .order("updated_at", { ascending: false })
      .limit(50)
      .execute(),
    quotaOf(caller.familyId),
    memoriesOf(db, caller.auth.userId!),
    contextFor({ familyId: caller.familyId, userId: caller.auth.userId!, canEdit, viewing }).then(suggestionsFor).catch((cause) => {
      console.error("[assistant] no suggestions:", cause);
      return [];
    }),
  ]);
  if (error) return Response.json({ error: "Failed to fetch conversations", code: "DB_ERROR" }, { status: 500, headers });
  return Response.json({ conversations: data ?? [], quota, memories, suggestions, can_edit: canEdit }, { headers });
}

/** DELETE /api/v1/ai/conversations?memory=<id> → the assistant forgets one thing it was asked to remember. */
export async function DELETE(request: NextRequest) {
  const headers = getCorsHeaders(request, METHODS);
  const caller = await requireFamilyContext(request);
  if ("error" in caller) return Response.json({ error: caller.error.message, code: "FORBIDDEN" }, { status: caller.error.status, headers });
  const id = new URL(request.url).searchParams.get("memory");
  if (!id) return Response.json({ error: "memory is required", code: "VALIDATION_ERROR" }, { status: 400, headers });
  if (!(await forget(getDb(caller.familyId), caller.auth.userId!, id))) return Response.json({ error: "Failed to delete", code: "DB_ERROR" }, { status: 500, headers });
  return Response.json({ ok: true }, { headers });
}
