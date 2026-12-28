import type { NextRequest } from "next/server";
import { quotaOf } from "@/lib/assistant/quota";
import { getDb } from "@/lib/db";
import { requireFamilyContext } from "@/utils/api/auth";
import { getCorsHeaders } from "@/utils/api/cors";

const METHODS = "GET, OPTIONS";

export async function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request, METHODS) });
}

/** GET /api/v1/ai/conversations → the caller's own talks in this family, newest first. */
export async function GET(request: NextRequest) {
  const headers = getCorsHeaders(request, METHODS);
  const caller = await requireFamilyContext(request);
  if ("error" in caller) return Response.json({ error: caller.error.message, code: "FORBIDDEN" }, { status: caller.error.status, headers });
  const [{ data, error }, quota] = await Promise.all([
    getDb(caller.familyId)
      .from("assistant_conversations")
      .select("id, title, updated_at")
      .eq("user_id", caller.auth.userId!)
      .order("updated_at", { ascending: false })
      .limit(50)
      .execute(),
    quotaOf(caller.familyId),
  ]);
  if (error) return Response.json({ error: "Failed to fetch conversations", code: "DB_ERROR" }, { status: 500, headers });
  return Response.json({ conversations: data ?? [], quota }, { headers });
}
