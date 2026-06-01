import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "crypto";
import { getDb } from "@/lib/db";
import { computeEvents } from "@/utils/eventHelpers";
import { getAnniversarySolarDate } from "@/lib/calendar/lunar";

// ── Lunar anniversary helper ────────────────────────────────────────────────

function getDeathAnniversarySolarDate(
  person: {
    death_year?: number | null;
    death_month?: number | null;
    death_day?: number | null;
    lunar_death_year?: number | null;
    lunar_death_month?: number | null;
    lunar_death_day?: number | null;
  },
  targetYear: number,
): Date | null {
  // Path 1: use stored lunar death month/day
  if (person.lunar_death_month && person.lunar_death_day) {
    try {
      const solar = getAnniversarySolarDate(
        person.lunar_death_month,
        person.lunar_death_day,
        targetYear,
      );
      return new Date(solar.year, solar.month - 1, solar.day);
    } catch {
      // Fall through to Path 2
    }
  }

  // Path 2: derive lunar from solar death date
  if (person.death_year && person.death_month && person.death_day) {
    try {
      const { Solar } = require("lunar-javascript") as typeof import("lunar-javascript");
      const solarObj = Solar.fromYmd(person.death_year, person.death_month, person.death_day);
      const lunarObj = solarObj.getLunar();
      const lMonth = Math.abs(lunarObj.getMonth());
      const lDay = lunarObj.getDay();
      const solar = getAnniversarySolarDate(lMonth, lDay, targetYear);
      return new Date(solar.year, solar.month - 1, solar.day);
    } catch {
      // Fall through
    }
  }

  return null;
}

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
): Promise<void> {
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
      return;
    }

    await fetch(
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
  } catch {
    // Non-critical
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
        "id, full_name, birth_year, birth_month, birth_day, death_year, death_month, death_day, lunar_death_year, lunar_death_month, lunar_death_day, is_deceased",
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
    const allEvents = computeEvents(persons ?? []);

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

    for (const event of matchingEvents) {
      // Build a scheduled_date string for dedup (the actual event date)
      const scheduledDate = event.nextOccurrence.toISOString().slice(0, 10);

      // Check notification_logs for duplicate
      const { data: existing } = await db
        .from("notification_logs")
        .select("id")
        .eq("person_id", event.personId)
        .eq("notification_type", event.type)
        .eq("scheduled_date", scheduledDate)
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
    await sendTelegramIfConfigured(
      db,
      `<b>Nhac nho su kien gia pha</b>\n\n${telegramLines.join("\n")}`,
    );

    // 9. Log sent notifications to prevent duplicates
    for (const event of eventsToSend) {
      const scheduledDate = event.nextOccurrence.toISOString().slice(0, 10);
      try {
        await db
          .from("notification_logs")
          .insert({
            person_id: event.personId,
            notification_type: event.type,
            scheduled_date: scheduledDate,
            title: subject,
            body: `${event.personName} — ${event.type}`,
            sent_at: emailResult.ok ? new Date().toISOString() : null,
            failed_at: emailResult.ok ? null : new Date().toISOString(),
            error_message: emailResult.ok ? null : emailResult.error,
          })
          .execute();
      } catch (logErr) {
        console.error("Failed to log notification:", logErr);
      }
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
