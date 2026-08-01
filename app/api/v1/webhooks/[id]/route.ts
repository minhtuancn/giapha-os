// app/api/v1/webhooks/[id]/route.ts
//
// GET    /api/v1/webhooks/[id]  — read one webhook (admin)
// PATCH  /api/v1/webhooks/[id]  — update url / events / active / description (admin)
// DELETE /api/v1/webhooks/[id]  — delete webhook (admin)

import { NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { verifyAuth } from "@/utils/api/auth";
import { getCorsHeaders } from "@/utils/api/cors";
import { WEBHOOK_EVENT_TYPES, type WebhookEventType } from "@/lib/webhooks/dispatcher";

function jsonResponse(request: Request, data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: getCorsHeaders(request, "GET, PATCH, DELETE, OPTIONS"),
  });
}

function errorResponse(request: Request, error: string, code: string, status: number) {
  return Response.json({ error, code }, {
    status,
    headers: getCorsHeaders(request, "GET, PATCH, DELETE, OPTIONS"),
  });
}

export async function OPTIONS(request: Request) {
  return new Response(null, {
    status: 204,
    headers: getCorsHeaders(request, "GET, PATCH, DELETE, OPTIONS"),
  });
}

function isValidEvent(value: string): value is WebhookEventType {
  return (WEBHOOK_EVENT_TYPES as readonly string[]).includes(value);
}

const SAFE_COLUMNS =
  "id, family_id, url, events, is_active, description, created_at, updated_at, last_success_at, last_failure_at";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const familyId = request.headers?.get("x-family-id") || undefined;
  const auth = await verifyAuth(request);
  if (!auth.valid) return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  if (auth.userRole !== "admin") return errorResponse(request, "Admin only", "FORBIDDEN", 403);

  const { id } = await params;

  try {
    const db = getDb(familyId);
    const { data, error } = await db
      .from("webhooks")
      .select(SAFE_COLUMNS)
      .eq("id", id)
      .single();

    if (error || !data) return errorResponse(request, "Not found", "NOT_FOUND", 404);
    return jsonResponse(request, { webhook: data });
  } catch (err) {
    console.error("[webhooks/[id] GET] error:", err);
    return errorResponse(request, "Internal error", "INTERNAL_ERROR", 500);
  }
}

interface UpdateWebhookBody {
  url?: unknown;
  events?: unknown;
  is_active?: unknown;
  description?: unknown;
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const familyId = request.headers?.get("x-family-id") || undefined;
  const auth = await verifyAuth(request);
  if (!auth.valid) return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  if (auth.userRole !== "admin") return errorResponse(request, "Admin only", "FORBIDDEN", 403);

  const { id } = await params;

  let body: UpdateWebhookBody;
  try {
    body = (await request.json()) as UpdateWebhookBody;
  } catch {
    return errorResponse(request, "Invalid JSON", "INVALID_JSON", 400);
  }

  const updates: Record<string, unknown> = {};
  if (typeof body.url === "string") {
    try {
      const u = new URL(body.url);
      if (u.protocol !== "http:" && u.protocol !== "https:") {
        return errorResponse(request, "url must be http(s)", "INVALID_URL", 400);
      }
      updates.url = body.url;
    } catch {
      return errorResponse(request, "url invalid", "INVALID_URL", 400);
    }
  }
  if (Array.isArray(body.events)) {
    const events = body.events.filter(
      (e): e is WebhookEventType => typeof e === "string" && isValidEvent(e),
    );
    if (events.length === 0) return errorResponse(request, "no valid events", "INVALID_EVENTS", 400);
    updates.events = events;
  }
  if (typeof body.is_active === "boolean") updates.is_active = body.is_active;
  if (typeof body.description === "string") updates.description = body.description.slice(0, 500);

  if (Object.keys(updates).length === 0) {
    return errorResponse(request, "no fields to update", "EMPTY_UPDATE", 400);
  }

  try {
    const db = getDb(familyId);
    const { data, error } = await db
      .from("webhooks")
      .update(updates)
      .eq("id", id)
      .select(SAFE_COLUMNS)
      .single();

    if (error || !data) {
      console.error("[webhooks/[id] PATCH] update failed:", error);
      return errorResponse(request, "Update failed", "DB_ERROR", 500);
    }
    return jsonResponse(request, { webhook: data });
  } catch (err) {
    console.error("[webhooks/[id] PATCH] error:", err);
    return errorResponse(request, "Internal error", "INTERNAL_ERROR", 500);
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const familyId = request.headers?.get("x-family-id") || undefined;
  const auth = await verifyAuth(request);
  if (!auth.valid) return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  if (auth.userRole !== "admin") return errorResponse(request, "Admin only", "FORBIDDEN", 403);

  const { id } = await params;

  try {
    const db = getDb(familyId);
    const { error } = await db.from("webhooks").delete().eq("id", id).execute();

    if (error) {
      console.error("[webhooks/[id] DELETE] failed:", error);
      return errorResponse(request, "Delete failed", "DB_ERROR", 500);
    }
    return jsonResponse(request, { deleted: true });
  } catch (err) {
    console.error("[webhooks/[id] DELETE] error:", err);
    return errorResponse(request, "Internal error", "INTERNAL_ERROR", 500);
  }
}
