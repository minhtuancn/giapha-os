import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "crypto";
import { getDb } from "@/lib/db";
import { computeEventsAsync } from "@/utils/eventHelpers";
// ── Auth helper ────────────────────────────────────────────────────────────

function verifyCronSecret(request: NextRequest): boolean {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) return false;

  // Accept Bearer token from Authorization header or x-cron-secret header
  const authHeader = request.headers.get("authorization") || "";
  const bearerToken = authHeader.startsWith("Bearer ")
    ? authHeader.slice(7)
    : "";
  const headerToken =
    request.headers.get("x-cron-secret") || bearerToken;

  if (!headerToken) return false;

  try {
    return timingSafeEqual(
      Buffer.from(headerToken),
      Buffer.from(cronSecret),
    );
  } catch {
    return false;
  }
}

// ── Email helper ───────────────────────────────────────────────────────────

async function sendEmail(
  recipients: string[],
  subject: string,
  html: string,
): Promise<{ ok: boolean; error?: string }> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return { ok: false, error: "RESEND_API_KEY not configured" };

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from:
          process.env.RESEND_FROM_EMAIL ||
          "Gia Pha OS <noreply@giapha.app>",
        to: recipients,
        subject,
        html,
      }),
    });

    if (!res.ok) {
      const body = await res.text();
      return { ok: false, error: `Resend ${res.status}: ${body}` };
    }
    return { ok: true };
  } catch (e) {
    return { ok: false, error: String(e) };
  }
}

// ── Telegram helper ────────────────────────────────────────────────────────

async function sendTelegramIfConfigured(
  db: ReturnType<typeof getDb>,
  message: string,
): Promise<boolean> {
  try {
    const { data } = await db
      .from("family_settings")
      .select("setting_key, setting_value")
      .in("setting_key", [
        "telegram_enabled",
        "telegram_bot_token",
        "telegram_chat_id",
      ])
      .execute();

    const map = Object.fromEntries(
      (data ?? []).map(
        (r: { setting_key: string; setting_value: string | null }) => [
          r.setting_key,
          r.setting_value,
        ],
      ),
    );

    if (
      map["telegram_enabled"] !== "true" ||
      !map["telegram_bot_token"] ||
      !map["telegram_chat_id"]
    ) {
      return false;
    }

    const response = await fetch(
      `https://api.telegram.org/bot${map["telegram_bot_token"]}/sendMessage`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: map["telegram_chat_id"],
          text: message,
          parse_mode: "HTML",
        }),
      },
    );
    return response.ok;
  } catch {
    return false;
  }
}

// ── Email template ─────────────────────────────────────────────────────────

function buildEmailHtml(
  events: { personName: string; type: string; daysUntil: number; eventDateLabel: string }[],
): string {
  const rows = events
    .map((e) => {
      const typeLabel =
        e.type === "birthday"
          ? "Sinh nhat"
          : e.type === "death_anniversary"
            ? "Ngay gio"
            : "Su kien";
      return `<tr>
        <td style="padding:8px;border-bottom:1px solid #e7e5e4;">${e.personName}</td>
        <td style="padding:8px;border-bottom:1px solid #e7e5e4;">${typeLabel}</td>
        <td style="padding:8px;border-bottom:1px solid #e7e5e4;">${e.eventDateLabel}</td>
        <td style="padding:8px;border-bottom:1px solid #e7e5e4;">${e.daysUntil} ngay</td>
      </tr>`;
    })
    .join("");

  return `
<div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:24px;">
  <h2 style="color:#78350f;">Nhac nho su kien gia pha</h2>
  <p>Cac su kien sap toi can luu y:</p>
  <table style="width:100%;border-collapse:collapse;">
    <thead>
      <tr style="background:#fef3c7;">
        <th style="padding:8px;text-align:left;">Thanh vien</th>
        <th style="padding:8px;text-align:left;">Loai</th>
        <th style="padding:8px;text-align:left;">Ngay</th>
        <th style="padding:8px;text-align:left;">Con lai</th>
      </tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>
  <hr style="border:none;border-top:1px solid #e7e5e4;margin:16px 0;" />
  <p style="color:#78716c;font-size:13px;">Gia Pha OS — He thong quan ly gia pha</p>
</div>`;
}

// ── Main handler ───────────────────────────────────────────────────────────

/**
 * GET /api/cron/reminders
 *
 * Called daily by Vercel Cron (or external scheduler).
 * Checks upcoming family events and sends reminder emails + Telegram messages.
 */
export async function GET(request: NextRequest) {
  // 1. Auth
  if (!verifyCronSecret(request)) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401 },
    );
  }

  const stats = { checked: 0, sent: 0, skipped_duplicate: 0, errors: 0 };

  try {
    const db = getDb();

    // 2. Fetch notification settings
    const { data: settingsRow } = await db
      .from("notification_settings")
      .select("*")
      .order("updated_at", { ascending: false })
      .limit(1)
      .single();

    if (!settingsRow || !settingsRow.enabled) {
      return NextResponse.json({
        ...stats,
        message: "Notifications disabled",
      });
    }

    const daysBefore: number[] = (settingsRow.days_before as number[]) ?? [7];
    const emailRecipients: string[] =
      (settingsRow.email_recipients as string[]) ?? [];

    if (emailRecipients.length === 0) {
      return NextResponse.json({
        ...stats,
        message: "No email recipients configured",
      });
    }

    // 3. Fetch all persons
    const { data: persons, error: personsError } = await db
      .from("persons")
      .select(
        "id, full_name, birth_year, birth_month, birth_day, death_year, death_month, death_day, lunar_death_year, lunar_death_month, lunar_death_day, lunar_death_is_leap_month, is_deceased",
      )
      .execute();

    if (personsError) {
      console.error("Failed to fetch persons:", personsError);
      return NextResponse.json(
        { error: "Failed to fetch persons" },
        { status: 500 },
      );
    }

    // 4. Compute events
    const allEvents = await computeEventsAsync(persons ?? []);

    // 5. Filter events matching any of the days_before values
    const matchingEvents = allEvents.filter((e) =>
      daysBefore.includes(e.daysUntil),
    );

    stats.checked = allEvents.length;

    if (matchingEvents.length === 0) {
      return NextResponse.json({
        ...stats,
        message: "No events matching reminder days",
      });
    }

    // 6. Check duplicates and send
    const eventsToSend: typeof matchingEvents = [];
    const startOfToday = `${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`;

    for (const event of matchingEvents) {
      // Build a scheduled_date string for dedup (the actual event date)
      const scheduledDate = event.nextOccurrence.toISOString().slice(0, 10);

      // Skip events already announced today. Earlier days do not count: one
      // event is announced once per configured "days before" value.
      const { data: existing } = await db
        .from("notification_log")
        .select("id")
        .eq("person_id", event.personId)
        .eq("event_type", event.type)
        .eq("scheduled_date", scheduledDate)
        .gte("sent_at", startOfToday)
        .limit(1)
        .execute();

      if (existing && existing.length > 0) {
        stats.skipped_duplicate++;
        continue;
      }

      eventsToSend.push(event);
    }

    if (eventsToSend.length === 0) {
      return NextResponse.json({
        ...stats,
        message: "All matching events already notified",
      });
    }

    // 7. Send email with all events in one message
    const subject = `Gia Pha OS — ${eventsToSend.length} su kien sap toi`;
    const html = buildEmailHtml(eventsToSend);
    const emailResult = await sendEmail(emailRecipients, subject, html);

    if (!emailResult.ok) {
      console.error("Email send failed:", emailResult.error);
      stats.errors += eventsToSend.length;
    } else {
      stats.sent += eventsToSend.length;
    }

    // 8. Send Telegram summary
    const telegramLines = eventsToSend.map((e) => {
      const typeLabel =
        e.type === "birthday"
          ? "Sinh nhat"
          : e.type === "death_anniversary"
            ? "Ngay gio"
            : "Su kien";
      return `- <b>${e.personName}</b>: ${typeLabel} (${e.eventDateLabel}, con ${e.daysUntil} ngay)`;
    });
    const telegramSent = await sendTelegramIfConfigured(
      db,
      `<b>Nhac nho su kien gia pha</b>\n\n${telegramLines.join("\n")}`,
    );

    // 9. Log delivered notifications to prevent duplicates. A failed run is
    // not logged, so the next run retries it.
    if (emailResult.ok || telegramSent) {
      const { error: logError } = await db
        .from("notification_log")
        .insert(
          eventsToSend.map((event) => ({
            person_id: event.personId,
            event_type: event.type,
            scheduled_date: event.nextOccurrence.toISOString().slice(0, 10),
          })),
        )
        .execute();
      if (logError) console.error("Failed to log notifications:", logError);
    }

    return NextResponse.json(stats);
  } catch (error) {
    console.error("Cron reminders error:", error);
    return NextResponse.json(
      { error: "Internal error", ...stats },
      { status: 500 },
    );
  }
}
