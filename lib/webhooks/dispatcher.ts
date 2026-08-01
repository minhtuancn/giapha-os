// lib/webhooks/dispatcher.ts
//
// Dispatcher for outbound webhook calls. When an event fires, we look up
// active subscriptions for the family, then POST the payload to each URL
// with an HMAC-SHA256 signature header. Each attempt is logged to
// webhook_deliveries for audit and retry.
//
// This module is safe to import from server-side code (Server Actions,
// API routes, cron jobs). It does not run in the browser.

import { getDb } from "@/lib/db";
import {
  WEBHOOK_DELIVERY_ID_HEADER,
  WEBHOOK_SIGNATURE_HEADER,
  WEBHOOK_TIMESTAMP_HEADER,
  signPayload,
  decryptSecret,
} from "./signature";

export type WebhookEventType =
  | "member.created"
  | "member.updated"
  | "member.deleted"
  | "relationship.created"
  | "relationship.deleted"
  | "event.created"
  | "event.updated"
  | "event.deleted"
  | "reminder.sent"
  | "grave.created"
  | "grave.updated";

export interface WebhookEventPayload<T = unknown> {
  /** Event type, e.g. "member.created" */
  event: WebhookEventType;
  /** ISO timestamp the event occurred at */
  timestamp: string;
  /** ID of the family that owns the event */
  family_id: string;
  /** Free-form data the event cares about */
  data: T;
}

export interface DispatchResult {
  webhook_id: string;
  status: "ok" | "failed" | "skipped";
  status_code?: number;
  error?: string;
  duration_ms: number;
}

export interface DispatchOptions {
  /**
   * Override the outbound HTTP fetch (useful for testing). Should have the
   * same shape as the global `fetch`.
   */
  fetcher?: typeof fetch;
  /**
   * Per-delivery timeout in ms. Defaults to 10s.
   */
  timeout_ms?: number;
  /**
   * Skip writing the webhook_deliveries audit row (useful for high-volume
   * tests). Defaults to false.
   */
  skip_audit_log?: boolean;
}

/**
 * Dispatch a single event to all matching webhooks for a family.
 *
 * Failures are recorded but do not throw — webhook delivery should not
 * break the user-facing operation that triggered the event.
 */
export async function dispatchEvent(
  familyId: string,
  event: WebhookEventType,
  data: unknown,
  options: DispatchOptions = {},
): Promise<DispatchResult[]> {
  const db = getDb(familyId);

  // Find all active webhooks subscribed to this event for this family.
  // We filter in JS because `events` is a Postgres TEXT[] and Prisma's
  // array `has` filter would over-match (it'd return webhooks whose events
  // list contains the value, which is what we want, but we want explicit
  // JS-level control for clarity).
  const { data: webhooks, error } = await db
    .from("webhooks")
    .select("id, url, events, is_active, secret_hash")
    .eq("family_id", familyId)
    .eq("is_active", true)
    .execute();

  if (error || !webhooks) {
    console.error("[webhooks] Failed to fetch subscriptions:", error);
    return [];
  }

  const matching = webhooks.filter(
    (w) => Array.isArray(w.events) && w.events.includes(event),
  );

  if (matching.length === 0) return [];

  const payload: WebhookEventPayload = {
    event,
    timestamp: new Date().toISOString(),
    family_id: familyId,
    data,
  };

  const body = JSON.stringify(payload);
  const timestamp = payload.timestamp;
  const fetcher = options.fetcher ?? fetch;
  const timeout = options.timeout_ms ?? 10_000;

  const results: DispatchResult[] = [];

  // Dispatch sequentially to avoid hammering receivers. Parallel dispatch
  // can be added later if needed.
  for (const wh of matching) {
    const startedAt = Date.now();
    let status: number | undefined;
    let responseBody: string | undefined;
    let errorMsg: string | undefined;

    // Decrypt the webhook secret for signing
    let signingKey: string;
    try {
      signingKey = decryptSecret(wh.secret_hash);
    } catch (err) {
      errorMsg = `Failed to decrypt webhook secret: ${err instanceof Error ? err.message : String(err)}`;
      results.push({
        webhook_id: wh.id,
        status: "failed",
        status_code: 0,
        error: errorMsg,
        duration_ms: Date.now() - startedAt,
      });
      continue;
    }
    const signature = signPayload(signingKey, timestamp, body);
    const deliveryId = `${wh.id}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);

    try {
      const res = await fetcher(wh.url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          [WEBHOOK_SIGNATURE_HEADER]: `sha256=${signature}`,
          [WEBHOOK_TIMESTAMP_HEADER]: timestamp,
          [WEBHOOK_DELIVERY_ID_HEADER]: deliveryId,
          "User-Agent": "giapha-os-webhook/1.0",
        },
        body,
        signal: controller.signal,
      });
      status = res.status;
      // Cap the body we capture to avoid bloating the audit log.
      responseBody = (await res.text()).slice(0, 4_096);
    } catch (err) {
      errorMsg = err instanceof Error ? err.message : String(err);
    } finally {
      clearTimeout(timer);
    }

    const duration = Date.now() - startedAt;
    const success = status !== undefined && status >= 200 && status < 300;

    results.push({
      webhook_id: wh.id,
      status: success ? "ok" : "failed",
      status_code: status,
      error: errorMsg,
      duration_ms: duration,
    });

    if (!options.skip_audit_log) {
      // Best-effort audit log; never block the dispatch loop on it.
      void db
        .from("webhook_deliveries")
        .insert({
          webhook_id: wh.id,
          event_type: event,
          payload: payload as unknown as Record<string, unknown>,
          response_status: status ?? null,
          response_body: responseBody ?? null,
          error_message: errorMsg ?? null,
          duration_ms: duration,
          attempt_count: 1,
        })
        .execute()
        .catch((auditErr) => {
          console.error("[webhooks] Failed to write audit log:", auditErr);
        });

      // Update lastSuccessAt / lastFailureAt on the webhook row.
      void db
        .from("webhooks")
        .update({
          last_success_at: success ? new Date().toISOString() : undefined,
          last_failure_at: !success ? new Date().toISOString() : undefined,
        })
        .eq("id", wh.id)
        .execute()
        .catch((updateErr) => {
          console.error("[webhooks] Failed to update webhook row:", updateErr);
        });
    }
  }

  return results;
}

/**
 * All known event types. Useful for the admin UI to show available options.
 */
export const WEBHOOK_EVENT_TYPES: WebhookEventType[] = [
  "member.created",
  "member.updated",
  "member.deleted",
  "relationship.created",
  "relationship.deleted",
  "event.created",
  "event.updated",
  "event.deleted",
  "reminder.sent",
  "grave.created",
  "grave.updated",
];
