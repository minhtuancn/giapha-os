import { nextThanhMinh } from "@/lib/calendar/thanhMinh";
import { getDb } from "@/lib/db";
import { computeEventsAsync, type FamilyEvent } from "@/utils/eventHelpers";
import { telegramRequest } from "@/utils/bot/telegram";
import { unseal } from "@/utils/encryption";
import { escapeHtml } from "@/utils/email/resend";
import { sendToFamily } from "./channels";
import { sendAppEmail } from "./email";
import { sendPushToUsers } from "./push";

// Each family configures its own reminders, and only its own events, recipients
// and bots are ever used for them.

interface ReminderSettings {
  family_id: string;
  days_before: number[] | null;
  email_recipients: string[] | null;
  thanh_minh_enabled: boolean | null;
}

export interface ReminderStats {
  families: number;
  checked: number;
  sent: number;
  skipped_duplicate: number;
  errors: number;
}

interface Delivery {
  platform: "email" | "telegram" | "zalo" | "push";
  ok: boolean;
  error?: string;
  botId?: string;
}

const TYPE_LABELS: Record<FamilyEvent["type"], string> = {
  birthday: "🎂 Sinh nhật",
  death_anniversary: "🕯️ Ngày giỗ",
  custom_event: "📅 Sự kiện",
  grave_maintenance: "🪦 Chăm sóc mộ phần",
};

const THANH_MINH = { id: "thanh_minh", name: "Tết Thanh Minh — thăm mộ phần" };

function isoDate(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function whenLabel(daysUntil: number): string {
  if (daysUntil === 0) return "hôm nay";
  return daysUntil === 1 ? "ngày mai" : `còn ${daysUntil} ngày`;
}

/** Identifies the event in notification_log; people are told apart by person_id. */
function logType(event: FamilyEvent): string {
  return event.eventId ? `${event.type}:${event.eventId}` : event.type;
}

export function buildReminderEmail(familyName: string, events: FamilyEvent[]): { subject: string; html: string } {
  const rows = events
    .map(
      (event) => `<tr>
      <td style="padding:10px 8px;border-bottom:1px solid #f5f5f4;">
        <strong>${escapeHtml(event.personName)}</strong><br/>
        <span style="color:#78716c;font-size:13px;">${TYPE_LABELS[event.type]} — ${escapeHtml(event.eventDateLabel)}</span>
      </td>
      <td style="padding:10px 8px;border-bottom:1px solid #f5f5f4;white-space:nowrap;color:#b45309;font-weight:600;">${whenLabel(event.daysUntil)}</td>
    </tr>`,
    )
    .join("");
  return {
    subject: `🔔 ${familyName}: ${events.length} sự kiện sắp tới`,
    html: `<!DOCTYPE html>
<html lang="vi"><head><meta charset="UTF-8"/></head>
<body style="margin:0;background:#fafaf9;font-family:sans-serif;color:#1c1917;">
  <div style="max-width:600px;margin:32px auto;background:#fff;border:1px solid #e7e5e4;border-radius:16px;overflow:hidden;">
    <div style="background:#78350f;padding:24px 28px;">
      <h1 style="margin:0;color:#fff;font-size:20px;">Sự kiện sắp tới</h1>
      <p style="margin:4px 0 0;color:#fde68a;font-size:13px;">${escapeHtml(familyName)}</p>
    </div>
    <div style="padding:20px 28px;"><table style="width:100%;border-collapse:collapse;">${rows}</table></div>
    <p style="margin:0;padding:16px 28px;background:#fafaf9;color:#78716c;font-size:12px;">
      Email tự động từ Gia Tộc Số. Quản trị viên của dòng họ có thể tắt trong phần Cài đặt.
    </p>
  </div>
</body></html>`,
  };
}

async function deliver(
  db: ReturnType<typeof getDb>,
  family: { id: string; name: string },
  recipients: string[],
  events: FamilyEvent[],
): Promise<Delivery[]> {
  const deliveries: Delivery[] = [];

  if (recipients.length > 0) {
    // One message per address, so relatives do not see each other's email.
    const email = buildReminderEmail(family.name, events);
    const results = await Promise.all(recipients.map((to) => sendAppEmail({ to, ...email })));
    const failure = results.find((result) => !result.ok);
    deliveries.push({ platform: "email", ok: results.some((result) => result.ok), error: failure?.error });
  }

  const lines = events.map(
    (event) =>
      `${TYPE_LABELS[event.type]}: <b>${escapeHtml(event.personName)}</b> (${escapeHtml(event.eventDateLabel)}, ${whenLabel(event.daysUntil)})`,
  );
  const { data: bots } = await db
    .from("branch_bots")
    .select("id, bot_token, chat_id")
    .eq("platform", "telegram")
    .eq("is_active", true)
    .not("chat_id", "is", null)
    .execute();
  for (const bot of (bots ?? []) as { id: string; bot_token: string | null; chat_id: string }[]) {
    if (!bot.bot_token) continue;
    const result = await telegramRequest(unseal(bot.bot_token), "sendMessage", {
      chat_id: bot.chat_id,
      text: `<b>${escapeHtml(family.name)}</b>\n\n${lines.join("\n")}`,
      parse_mode: "HTML",
    }).catch((error) => ({ ok: false, description: String(error) }));
    deliveries.push({ platform: "telegram", ok: result.ok, error: result.description, botId: bot.id });
  }

  // The family's own groups, unless a bot of a branch has written there already.
  const written = new Set((bots ?? []).filter((bot) => bot.bot_token).map((bot) => String(bot.chat_id)));
  deliveries.push(
    ...(await sendToFamily(
      family.id,
      [family.name, ...events.map((event) => `${TYPE_LABELS[event.type]}: ${event.personName} (${event.eventDateLabel}, ${whenLabel(event.daysUntil)})`)],
      written,
    )),
  );

  const { data: members } = await db.from("family_members").select("user_id").eq("family_id", family.id).execute();
  const push = await sendPushToUsers(
    ((members ?? []) as { user_id: string }[]).map(({ user_id }) => user_id),
    {
      title: family.name,
      body: events.map((event) => `${event.personName} (${whenLabel(event.daysUntil)})`).join(", "),
      data: { type: "reminder", family_id: family.id },
    },
  ).catch((error) => {
    console.error("[reminders] push failed:", error);
    return { sent: 0, failed: 1, configured: true };
  });
  if (push.sent + push.failed > 0) deliveries.push({ platform: "push", ok: push.sent > 0 });
  return deliveries;
}

async function remindFamily(settings: ReminderSettings, stats: ReminderStats): Promise<void> {
  const db = getDb(settings.family_id);
  const { data: family } = await db
    .from("families")
    .select("id, name")
    .eq("id", settings.family_id)
    .eq("status", "active")
    .maybeSingle();
  if (!family) return;
  stats.families++;

  const [persons, customEvents] = await Promise.all([
    db
      .from("persons")
      .select(
        "id, full_name, birth_year, birth_month, birth_day, death_year, death_month, death_day, lunar_death_year, lunar_death_month, lunar_death_day, lunar_death_is_leap_month, is_deceased",
      )
      .execute(),
    db
      .from("custom_events")
      .select("id, name, content, event_date, location, created_by, lunar_month, lunar_day")
      .execute(),
  ]);
  if (persons.error || customEvents.error) throw new Error(String(persons.error ?? customEvents.error));

  const extra = settings.thanh_minh_enabled
    ? [{ ...THANH_MINH, content: null, event_date: isoDate(nextThanhMinh(new Date())), location: null, created_by: null }]
    : [];
  const daysBefore = settings.days_before?.length ? settings.days_before : [7];
  const all = await computeEventsAsync(persons.data ?? [], [...(customEvents.data ?? []), ...extra]);
  // Nobody celebrates the birthday of someone who has died.
  const due = all.filter(
    (event) => daysBefore.includes(event.daysUntil) && !(event.type === "birthday" && event.isDeceased),
  );
  stats.checked += all.length;
  if (due.length === 0) return;

  // Skip what was announced today. Earlier days do not count: an event is
  // announced once for each configured "days before" value.
  const { data: logged, error: logError } = await db
    .from("notification_log")
    .select("person_id, event_type, scheduled_date")
    .gte("sent_at", `${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`)
    .execute();
  if (logError) throw new Error(logError);
  const key = (person: string | null, type: string, date: string) => `${person ?? ""}|${type}|${date.slice(0, 10)}`;
  const announced = new Set(
    ((logged ?? []) as { person_id: string | null; event_type: string; scheduled_date: string }[]).map((row) =>
      key(row.person_id, row.event_type, row.scheduled_date),
    ),
  );
  const events = due.filter((event) => !announced.has(key(event.personId, logType(event), isoDate(event.nextOccurrence))));
  stats.skipped_duplicate += due.length - events.length;
  if (events.length === 0) return;

  const deliveries = await deliver(db, family, settings.email_recipients ?? [], events);
  if (deliveries.length > 0) {
    const { error } = await getDb()
      .from("reminder_logs")
      .insert(
        deliveries.flatMap((delivery) =>
          events.map((event) => ({
            branch_bot_id: delivery.botId ?? null,
            reminder_type: event.type,
            subject_id: event.personId ?? event.eventId ?? family.id,
            days_before: event.daysUntil,
            scheduled_date: isoDate(event.nextOccurrence),
            platform: delivery.platform,
            status: delivery.ok ? "sent" : "failed",
            error_message: delivery.ok ? null : (delivery.error ?? null),
          })),
        ),
      )
      .execute();
    if (error) console.error("[reminders] could not write reminder_logs:", error);
  }

  if (!deliveries.some((delivery) => delivery.ok)) {
    // Not logged as announced, so the next run tries again.
    stats.errors += events.length;
    return;
  }
  stats.sent += events.length;
  const { error } = await db
    .from("notification_log")
    .insert(
      events.map((event) => ({
        family_id: family.id,
        person_id: event.personId,
        event_type: logType(event),
        scheduled_date: isoDate(event.nextOccurrence),
      })),
    )
    .execute();
  if (error) console.error("[reminders] could not write notification_log:", error);
}

export async function sendDueReminders(): Promise<ReminderStats> {
  const stats: ReminderStats = { families: 0, checked: 0, sent: 0, skipped_duplicate: 0, errors: 0 };
  // Settings without a family date from when they were shared by the whole
  // deployment. They are ignored, as their recipients would see every family.
  const { data, error } = await getDb()
    .from("notification_settings")
    .select("family_id, days_before, email_recipients, thanh_minh_enabled")
    .eq("enabled", true)
    .not("family_id", "is", null)
    .execute();
  if (error) throw new Error(error);

  for (const settings of (data ?? []) as ReminderSettings[]) {
    try {
      await remindFamily(settings, stats);
    } catch (cause) {
      // One family's bad data must not silence the others.
      stats.errors++;
      console.error(`[reminders] family ${settings.family_id} failed:`, cause);
    }
  }
  return stats;
}
