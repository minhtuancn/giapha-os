import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { timingSafeEqual } from "crypto";
import { sendTelegramMessage } from "@/utils/bot/telegram";
import { sendEmail, buildReminderEmailHtml } from "@/utils/email/resend";
import { getCorsHeaders } from "@/utils/api/cors";

/**
 * POST /api/v1/notifications/send
 * Internal endpoint to send notifications via all available channels
 * (email, Telegram, push). Called from cron jobs and event handlers.
 *
 * Auth: x-cron-secret header must match CRON_SECRET env var.
 *
 * Request body:
 *   {
 *     type: "birthday" | "death_anniversary" | "custom_event",
 *     person_id?: string,
 *     person_name: string,
 *     event_date: string,       // YYYY-MM-DD or DD/MM
 *     event_description?: string
 *   }
 *
 * Legacy body format (still supported):
 *   {
 *     user_id: string,
 *     notification_type: string,
 *     title: string,
 *     body: string,
 *     data?: Record<string, string>
 *   }
 */

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function buildReminderEmail(
  type: "birthday" | "death_anniversary" | "custom_event",
  personName: string,
  eventDate: string,
  description?: string,
): { subject: string; html: string } {
  const familyName = process.env.FAMILY_NAME ?? "Gia Pha";
  const dashboardUrl =
    process.env.NEXT_PUBLIC_APP_URL ?? "https://giapha-os-rose.vercel.app";

  let subject: string;
  switch (type) {
    case "birthday":
      subject = `Sap den sinh nhat ${personName} (${eventDate})`;
      break;
    case "death_anniversary":
      subject = `Sap den ngay gio ${personName} (${eventDate})`;
      break;
    case "custom_event":
      subject = `Nhac nho: ${description ?? personName} (${eventDate})`;
      break;
  }

  const html = buildReminderEmailHtml({
    familyName,
    type,
    personName,
    daysUntil: 0, // exact offset unknown at this layer
    dateLabel: eventDate,
    dashboardUrl,
  });

  return { subject, html };
}

function buildTelegramMessage(
  type: "birthday" | "death_anniversary" | "custom_event",
  personName: string,
  eventDate: string,
  description?: string,
): string {
  switch (type) {
    case "birthday":
      return `🎂 <b>Sinh nhật:</b> ${personName} (${eventDate})`;
    case "death_anniversary":
      return `🕯️ <b>Ngày giỗ:</b> ${personName} (${eventDate})`;
    case "custom_event":
      return `📅 <b>Nhắc nhở:</b> ${description ?? personName} (${eventDate})`;
  }
}

// ---------------------------------------------------------------------------
// Main handler
// ---------------------------------------------------------------------------

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, { status: 204, headers: getCorsHeaders(request, "POST, OPTIONS") });
}

export async function POST(request: NextRequest) {
  const familyId = request.headers ? request.headers.get("x-family-id") || undefined : undefined;
  try {
    // ── Auth ────────────────────────────────────────────────────────────
    const cronToken = request.headers.get("x-cron-secret") || "";
    const cronSecret = process.env.CRON_SECRET || "";

    try {
      if (!timingSafeEqual(Buffer.from(cronToken), Buffer.from(cronSecret))) {
        return NextResponse.json(
          { error: "Unauthorized", code: "UNAUTHORIZED" },
          { status: 401, headers: getCorsHeaders(request, "POST, OPTIONS") },
        );
      }
    } catch {
      return NextResponse.json(
        { error: "Unauthorized", code: "UNAUTHORIZED" },
        { status: 401, headers: getCorsHeaders(request, "POST, OPTIONS") },
      );
    }

    // ── Parse body ─────────────────────────────────────────────────────
    let body: Record<string, unknown>;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON", code: "INVALID_JSON" },
        { status: 400, headers: getCorsHeaders(request, "POST, OPTIONS") },
      );
    }

    // Detect legacy vs new payload format
    const isLegacy = "user_id" in body && "title" in body;

    if (isLegacy) {
      return handleLegacy(body, request);
    }

    const {
      type,
      person_id,
      person_name,
      event_date,
      event_description,
    } = body as {
      type: "birthday" | "death_anniversary" | "custom_event";
      person_id?: string;
      person_name: string;
      event_date: string;
      event_description?: string;
    };

    if (!type || !person_name || !event_date) {
      return NextResponse.json(
        { error: "Missing required fields: type, person_name, event_date", code: "MISSING_FIELDS" },
        { status: 400, headers: getCorsHeaders(request, "POST, OPTIONS") },
      );
    }

    const db = getDb(familyId);

    // ── Check notification_settings.enabled ─────────────────────────────
    const { data: settings } = await db
      .from("notification_settings")
      .select("enabled")
      .order("updated_at", { ascending: false })
      .limit(1)
      .single();

    if (settings && settings.enabled === false) {
      return NextResponse.json(
        { sent_email: 0, sent_telegram: 0, sent_push: 0, total: 0, skipped: "notifications_disabled" },
        { status: 200, headers: getCorsHeaders(request, "POST, OPTIONS") },
      );
    }

    // ── Dedup check via notification_log ─────────────────────────────────
    if (person_id) {
      const { data: existing } = await db
        .from("notification_log")
        .select("id")
        .eq("person_id", person_id)
        .eq("event_type", type)
        .eq("scheduled_date", event_date)
        .limit(1)
        .execute();

      if (existing && existing.length > 0) {
        return NextResponse.json(
          { sent_email: 0, sent_telegram: 0, sent_push: 0, total: 0, skipped: "already_sent" },
          { status: 200, headers: getCorsHeaders(request, "POST, OPTIONS") },
        );
      }
    }

    // ── Channel results ─────────────────────────────────────────────────
    let sent_email = 0;
    let sent_telegram = 0;
    let sent_push = 0;

    // ── Email via Resend ────────────────────────────────────────────────
    const [{ data: resendKeyRow }, { data: notifEmailRow }, { data: notifSettingsRow }] =
      await Promise.all([
        db.from("family_settings").select("setting_value").eq("setting_key", "resend_api_key").single(),
        db.from("family_settings").select("setting_value").eq("setting_key", "notification_email").single(),
        db.from("notification_settings").select("email_recipients").order("updated_at", { ascending: false }).limit(1).single(),
      ]);

    const resendApiKey =
      (resendKeyRow as { setting_value?: string } | null)?.setting_value ??
      process.env.RESEND_API_KEY;

    // Collect all email recipients: notification_email from family_settings + email_recipients from notification_settings
    const emailRecipients: string[] = [];
    const singleEmail = (notifEmailRow as { setting_value?: string } | null)?.setting_value;
    if (singleEmail) emailRecipients.push(singleEmail);
    const settingsRecipients = (notifSettingsRow as { email_recipients?: string[] } | null)?.email_recipients;
    if (Array.isArray(settingsRecipients)) {
      for (const r of settingsRecipients) {
        if (!emailRecipients.includes(r)) emailRecipients.push(r);
      }
    }

    if (resendApiKey && emailRecipients.length > 0) {
      const { subject, html } = buildReminderEmail(type, person_name, event_date, event_description);
      for (const recipient of emailRecipients) {
        const result = await sendEmail(resendApiKey, {
          to: recipient,
          subject,
          html,
        });
        if (result.ok) {
          sent_email++;
        } else {
          console.error(`[notifications/send] Email failed for ${recipient}:`, result.error);
        }
      }
    } else {
      console.log("[notifications/send] Email skipped: no RESEND_API_KEY or no recipients configured");
    }

    // ── Telegram ────────────────────────────────────────────────────────
    const { data: bots } = await db
      .from("branch_bots")
      .select("id, bot_token, chat_id, is_active")
      .eq("is_active", true)
      .not("chat_id", "is", null)
      .not("bot_token", "is", null)
      .execute();

    if (bots && bots.length > 0) {
      const message = buildTelegramMessage(type, person_name, event_date, event_description);
      for (const bot of bots as Array<{ id: string; bot_token: string; chat_id: string }>) {
        try {
          await sendTelegramMessage(bot.bot_token, bot.chat_id, message);
          sent_telegram++;
        } catch (err) {
          console.error(`[notifications/send] Telegram failed for bot ${bot.id}:`, err);
        }
      }
    } else {
      console.log("[notifications/send] Telegram skipped: no active bots configured");
    }

    // ── Push (Firebase) — pluggable, only if configured ─────────────────
    const firebaseServerKey = process.env.FIREBASE_SERVER_KEY;
    if (firebaseServerKey) {
      const { data: tokens } = await db
        .from("notification_tokens")
        .select("id, token, platform")
        .eq("is_active", true)
        .execute();

      if (tokens && tokens.length > 0) {
        for (const tokenRecord of tokens as Array<{ id: string; token: string; platform: string }>) {
          try {
            const fcmRes = await fetch("https://fcm.googleapis.com/fcm/send", {
              method: "POST",
              headers: {
                Authorization: `key=${firebaseServerKey}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                to: tokenRecord.token,
                notification: {
                  title: type === "birthday"
                    ? `Sinh nhật ${person_name}`
                    : type === "death_anniversary"
                      ? `Ngày giỗ ${person_name}`
                      : event_description ?? person_name,
                  body: `${event_date}`,
                },
                data: {
                  type,
                  person_id: person_id ?? "",
                  event_date,
                },
              }),
            });

            if (fcmRes.ok) {
              sent_push++;
              // Update last_used_at
              try {
                await db
                  .from("notification_tokens")
                  .update({ last_used_at: new Date().toISOString() })
                  .eq("id", tokenRecord.id)
                  .execute();
              } catch {
                // non-critical
              }
            } else {
              const errText = await fcmRes.text();
              console.error(`[notifications/send] FCM failed for token ${tokenRecord.id}: ${errText}`);
            }
          } catch (err) {
            console.error(`[notifications/send] FCM error for token ${tokenRecord.id}:`, err);
          }
        }
      }
    } else {
      console.log("[notifications/send] Push skipped: FIREBASE_SERVER_KEY not configured");
    }

    // ── Log to notification_log ──────────────────────────────────────────
    if (person_id && (sent_email > 0 || sent_telegram > 0 || sent_push > 0)) {
      try {
        await db
          .from("notification_log")
          .insert([
            {
              person_id,
              event_type: type,
              scheduled_date: event_date,
              sent_at: new Date().toISOString(),
            },
          ])
          .execute();
      } catch (err) {
        console.error("[notifications/send] Failed to log notification:", err);
      }
    }

    const total = sent_email + sent_telegram + sent_push;

    return NextResponse.json(
      { sent_email, sent_telegram, sent_push, total },
      { status: 200, headers: getCorsHeaders(request, "POST, OPTIONS") },
    );
  } catch (error) {
    console.error("Send notifications error:", error);
    return NextResponse.json(
      { error: "Internal error", code: "INTERNAL_ERROR" },
      { status: 500, headers: getCorsHeaders(request, "POST, OPTIONS") },
    );
  }
}

// ---------------------------------------------------------------------------
// Legacy handler — keeps backwards compatibility with old payload format
// ---------------------------------------------------------------------------

async function handleLegacy(
  body: Record<string, unknown>,
  request: NextRequest,
) {
  const familyId = request.headers ? request.headers.get("x-family-id") || undefined : undefined;
  const {
    user_id,
    notification_type,
    title,
    body: notificationBody,
  } = body as {
    user_id: string;
    notification_type: string;
    title: string;
    body: string;
    data?: Record<string, string>;
  };

  if (!user_id || !notification_type || !title) {
    return NextResponse.json(
      { error: "Missing required fields", code: "MISSING_FIELDS" },
      { status: 400, headers: getCorsHeaders(request, "POST, OPTIONS") },
    );
  }

  const db = getDb(familyId);

  // Fetch all active tokens for user
  const { data: tokens, error: tokenError } = await db
    .from("notification_tokens")
    .select("id, token, platform")
    .eq("user_id", user_id)
    .eq("is_active", true)
    .execute();

  if (tokenError) {
    console.error("Failed to fetch tokens:", tokenError);
    return NextResponse.json(
      { error: "Failed to fetch tokens", code: "FETCH_ERROR" },
      { status: 500, headers: getCorsHeaders(request, "POST, OPTIONS") },
    );
  }

  if (!tokens || tokens.length === 0) {
    try {
      await db
        .from("notification_logs")
        .insert([
          {
            user_id,
            notification_type,
            title,
            body: notificationBody,
            failed_at: new Date().toISOString(),
            error_message: "No active tokens registered",
          },
        ])
        .execute();
    } catch (err) {
      console.error("Failed to log notification:", err);
    }

    return NextResponse.json(
      { sent: 0, failed: 0, skipped: 1 },
      { status: 200, headers: getCorsHeaders(request, "POST, OPTIONS") },
    );
  }

  let sent = 0;
  let failed = 0;

  const firebaseServerKey = process.env.FIREBASE_SERVER_KEY;

  for (const tokenRecord of tokens as Array<{ id: string; token: string; platform: string }>) {
    try {
      // Actually send via Firebase if configured
      if (firebaseServerKey) {
        const fcmRes = await fetch("https://fcm.googleapis.com/fcm/send", {
          method: "POST",
          headers: {
            Authorization: `key=${firebaseServerKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            to: tokenRecord.token,
            notification: { title, body: notificationBody },
          }),
        });

        if (!fcmRes.ok) {
          const errText = await fcmRes.text();
          throw new Error(`FCM error: ${fcmRes.status} ${errText}`);
        }
      } else {
        console.log(`[notifications/send] Push skipped for token ${tokenRecord.id}: FIREBASE_SERVER_KEY not configured`);
      }

      await db
        .from("notification_logs")
        .insert([
          {
            user_id,
            notification_token_id: tokenRecord.id,
            notification_type,
            title,
            body: notificationBody,
            sent_at: new Date().toISOString(),
          },
        ])
        .execute();

      try {
        await db
          .from("notification_tokens")
          .update({ last_used_at: new Date().toISOString() })
          .eq("id", tokenRecord.id)
          .execute();
      } catch (err) {
        console.error("Failed to update token:", err);
      }

      sent++;
    } catch (error) {
      console.error(`Failed to send to token ID ${tokenRecord.id}:`, error);
      failed++;

      try {
        await db
          .from("notification_logs")
          .insert([
            {
              user_id,
              notification_token_id: tokenRecord.id,
              notification_type,
              title,
              body: notificationBody,
              failed_at: new Date().toISOString(),
              error_message: String(error),
            },
          ])
          .execute();
      } catch (logError) {
        console.error("Failed to log error:", logError);
      }
    }
  }

  return NextResponse.json(
    { sent, failed, total: tokens.length },
    { status: 200, headers: getCorsHeaders(request, "POST, OPTIONS") },
  );
}
