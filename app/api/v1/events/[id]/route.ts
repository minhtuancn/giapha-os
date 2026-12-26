import { NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { verifyAuth } from "@/utils/api/auth";
import { getCorsHeaders } from "@/utils/api/cors";
import { isFamilyEditor, tenantScope } from "@/utils/api/permissions";
import { parseEventInput } from "../input";

type Context = { params: Promise<{ id: string }> };

function headers(request: Request) {
  return getCorsHeaders(request, "PATCH, DELETE, OPTIONS");
}

function errorResponse(request: Request, error: string, code: string, status: number) {
  return Response.json({ error, code }, { status, headers: headers(request) });
}

export async function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: headers(request) });
}

/** Editors may change any event of the family, others only the ones they created. */
async function authorize(request: NextRequest, { params }: Context) {
  const auth = await verifyAuth(request);
  if (!auth.valid) {
    return { denied: errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401) };
  }
  const { id } = await params;
  const db = getDb(tenantScope(auth));
  const { data: event } = await db.from("custom_events").select("id, created_by").eq("id", id).maybeSingle();
  if (!event) return { denied: errorResponse(request, "Event not found", "NOT_FOUND", 404) };
  if (!isFamilyEditor(auth) && event.created_by !== auth.userId) {
    return { denied: errorResponse(request, "Insufficient permissions", "FORBIDDEN", 403) };
  }
  return { db, id };
}

export async function PATCH(request: NextRequest, context: Context) {
  const { denied, db, id } = await authorize(request, context);
  if (denied) return denied;

  const input = parseEventInput(await request.json().catch(() => null));
  if (!input) return errorResponse(request, "A name and a valid date are required", "VALIDATION_ERROR", 400);

  const { data: event, error } = await db
    .from("custom_events")
    .update({ ...input, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select("*")
    .single();
  if (error) return errorResponse(request, "Failed to update event", "DB_ERROR", 500);
  return Response.json({ event }, { headers: headers(request) });
}

export async function DELETE(request: NextRequest, context: Context) {
  const { denied, db, id } = await authorize(request, context);
  if (denied) return denied;

  const { error } = await db.from("custom_events").delete().eq("id", id).execute();
  if (error) return errorResponse(request, "Failed to delete event", "DB_ERROR", 500);
  return Response.json({ success: true }, { headers: headers(request) });
}
