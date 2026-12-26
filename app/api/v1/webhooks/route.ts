// app/api/v1/webhooks/route.ts
//
// GET  /api/v1/webhooks                  — list family's webhooks (admin)
// POST /api/v1/webhooks                  — create new webhook (admin)
//
// Returns only safe fields (never the secret_hash).

import { NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { verifyAuth } from "@/utils/api/auth";
import { isFamilyAdmin, tenantScope } from "@/utils/api/permissions";
import { getCorsHeaders } from "@/utils/api/cors";
import {
  WEBHOOK_EVENT_TYPES,
  type WebhookEventType,
} from "@/lib/webhooks/dispatcher";
import { generateWebhookSecret, encryptSecret } from "@/lib/webhooks/signature";

function jsonResponse(request: Request, data: unknown, status = 200) {
  return Response.json(data, { status, headers: getCorsHeaders(request, "GET, POST, OPTIONS") });
}

function errorResponse(request: Request, error: string, code: string, status: number) {
  return Response.json({ error, code }, { status, headers: getCorsHeaders(request, "GET, POST, OPTIONS") });
}

export async function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request, "GET, POST, OPTIONS") });
}

export async function GET(request: NextRequest) {
  const auth = await verifyAuth(request);
  if (!auth.valid) return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  if (!isFamilyAdmin(auth)) return errorResponse(request, "Admin only", "FORBIDDEN", 403);

  try {
    const db = getDb(tenantScope(auth));
    const { data, error } = await db
      .from("webhooks")
      .select("id, family_id, url, events, is_active, description, created_at, updated_at, last_success_at, last_failure_at")
      .order("created_at", { ascending: false })
      .limit(200)
      .execute();

    if (error) return errorResponse(request, "DB error", "DB_ERROR", 500);

    return jsonResponse(request, {
      webhooks: data ?? [],
      available_events: WEBHOOK_EVENT_TYPES,
    });
  } catch (err) {
    console.error("[webhooks/GET] error:", err);
    return errorResponse(request, "Internal error", "INTERNAL_ERROR", 500);
  }
}

interface CreateWebhookBody {
  url?: unknown;
  events?: unknown;
  description?: unknown;
  is_active?: unknown;
}

function isValidUrl(value: string): boolean {
  try {
    const u = new URL(value);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

function isValidEvent(value: string): value is WebhookEventType {
  return (WEBHOOK_EVENT_TYPES as readonly string[]).includes(value);
}

export async function POST(request: NextRequest) {
  const familyId = request.headers?.get("x-family-id") || undefined;
  const auth = await verifyAuth(request);
  if (!auth.valid) return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  if (!isFamilyAdmin(auth)) return errorResponse(request, "Admin only", "FORBIDDEN", 403);
  if (!familyId) return errorResponse(request, "x-family-id required", "MISSING_FAMILY", 400);

  let body: CreateWebhookBody;
  try {
    body = (await request.json()) as CreateWebhookBody;
  } catch {
    return errorResponse(request, "Invalid JSON", "INVALID_JSON", 400);
  }

  const url = typeof body.url === "string" ? body.url.trim() : "";
  if (!url) return errorResponse(request, "url required", "MISSING_URL", 400);
  if (!isValidUrl(url)) return errorResponse(request, "url must be http(s)", "INVALID_URL", 400);

  if (!Array.isArray(body.events) || body.events.length === 0) {
    return errorResponse(request, "events must be a non-empty array", "MISSING_EVENTS", 400);
  }
  const events = body.events.filter(
    (e): e is WebhookEventType => typeof e === "string" && isValidEvent(e),
  );
  if (events.length === 0) {
    return errorResponse(request, "no valid event types provided", "INVALID_EVENTS", 400);
  }

  const description = typeof body.description === "string" ? body.description.slice(0, 500) : "";
  const isActive = body.is_active === false ? false : true;

  // Generate a fresh secret — returned ONCE in the response.
  const secret = generateWebhookSecret();
  const secretHash = encryptSecret(secret);

  try {
    const db = getDb(tenantScope(auth));
    const { data, error } = await db
      .from("webhooks")
      .insert({
        family_id: familyId,
        url,
        secret_hash: secretHash,
        events,
        is_active: isActive,
        description,
        created_by: auth.userId,
      })
      .select("id, family_id, url, events, is_active, description, created_at")
      .single();

    if (error || !data) {
      console.error("[webhooks/POST] insert failed:", error);
      return errorResponse(request, "Failed to create webhook", "DB_ERROR", 500);
    }

    return jsonResponse(
      request,
      {
        webhook: data,
        // Returned ONCE. The user must store it. We never expose it again.
        secret,
        secret_notice:
          "Store this secret now. It will not be shown again. Use it to verify the X-Webhook-Signature header on each delivery.",
      },
      201,
    );
  } catch (err) {
    console.error("[webhooks/POST] error:", err);
    return errorResponse(request, "Internal error", "INTERNAL_ERROR", 500);
  }
}
