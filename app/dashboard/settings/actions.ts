"use server";

import { actionError } from "@/utils/actionError";
import { getDb } from "@/lib/db";
import { getPublicShare, savePublicProfile } from "@/lib/family/public-share";
import { getActiveFamilyId, getFamilyPermissions } from "@/utils/auth/family-access";
import { getIsAdmin, getUser } from "@/utils/auth/queries";
import { revalidatePath } from "next/cache";
import { type ChannelInput, type ChannelName, type ChannelProblem, type ChannelsView, saveChannel, testChannel, viewChannels } from "@/lib/notifications/channels";
import { sendAppEmail } from "@/lib/notifications/email";

function generateApiKey(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return `giapha_${hex}`;
}

/** The active family, for settings each family controls itself. */
async function requireFamilyAdmin(): Promise<string> {
  const familyId = await getActiveFamilyId();
  const { isAdmin } = await getFamilyPermissions(familyId);
  if (!familyId || !isAdmin) throw new Error("Unauthorized");
  return familyId;
}

/** Turns the share link on or off; returns its token, created on first use. */
export async function togglePublicShare(enabled: boolean): Promise<string | null> {
  const familyId = await requireFamilyAdmin();
  const token = (await getPublicShare(familyId)).token ?? (enabled ? crypto.randomUUID() : null);
  await savePublicProfile(familyId, { share_enabled: enabled, share_token: token });
  revalidatePath("/dashboard/settings");
  return token;
}

export async function regenerateToken(): Promise<string> {
  const familyId = await requireFamilyAdmin();
  const token = crypto.randomUUID();
  await savePublicProfile(familyId, { share_enabled: true, share_token: token });
  revalidatePath("/dashboard/settings");
  return token;
}

export async function toggleApiKey(enabled: boolean) {
  const isAdmin = await getIsAdmin();
  if (!isAdmin) throw new Error("Unauthorized");

  const user = await getUser();
  const db = getDb();

  const { error } = await db.from("family_settings").upsert(
    {
      setting_key: "api_key_enabled",
      setting_value: enabled ? "true" : "false",
      updated_by: user?.id,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "setting_key" },
  ).execute();

  if (error) throw new Error(error);

  // Generate a key automatically on first enable if none exists
  if (enabled) {
    const { data: existing } = await db
      .from("family_settings")
      .select("setting_value")
      .eq("setting_key", "api_key_value")
      .single();

    if (!existing?.setting_value) {
      const newKey = generateApiKey();
      const { error: keyError } = await db.from("family_settings").upsert(
        {
          setting_key: "api_key_value",
          setting_value: newKey,
          updated_by: user?.id,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "setting_key" },
      ).execute();
      if (keyError) throw new Error(keyError);
      revalidatePath("/dashboard/settings");
      return newKey;
    }
  }

  revalidatePath("/dashboard/settings");
  return null;
}

export async function regenerateApiKey() {
  const isAdmin = await getIsAdmin();
  if (!isAdmin) throw new Error("Unauthorized");

  const user = await getUser();
  const db = getDb();

  const newKey = generateApiKey();

  const { error } = await db.from("family_settings").upsert(
    {
      setting_key: "api_key_value",
      setting_value: newKey,
      updated_by: user?.id,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "setting_key" },
  ).execute();

  if (error) throw new Error(error);
  revalidatePath("/dashboard/settings");
  return newKey;
}

export interface NotificationSettingsData {
  id: string | null;
  enabled: boolean;
  days_before: number[];
  email_recipients: string[];
  thanh_minh_enabled: boolean;
}

/** Reminder settings of the active family. */
export async function getNotificationSettings(): Promise<NotificationSettingsData> {
  const familyId = await requireFamilyAdmin();
  const { data } = await getDb(familyId)
    .from("notification_settings")
    .select("id, enabled, days_before, email_recipients, thanh_minh_enabled")
    .maybeSingle();

  return {
    id: data?.id ?? null,
    enabled: data?.enabled ?? false,
    days_before: data?.days_before ?? [7],
    email_recipients: data?.email_recipients ?? [],
    thanh_minh_enabled: data?.thanh_minh_enabled ?? false,
  };
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_RECIPIENTS = 50;

async function assertRecipients(recipients: string[]): Promise<void> {
  if (recipients.length > MAX_RECIPIENTS) throw new Error(await actionError("tooManyRecipients", { max: MAX_RECIPIENTS }));
  if (!recipients.every((email) => EMAIL_REGEX.test(email))) throw new Error(await actionError("invalidEmails"));
}

export async function saveNotificationSettings(
  enabled: boolean,
  daysBefore: number[],
  emailRecipients: string[],
  thanhMinhEnabled: boolean = false,
): Promise<void> {
  const familyId = await requireFamilyAdmin();
  await assertRecipients(emailRecipients);

  const { error } = await getDb(familyId)
    .from("notification_settings")
    .upsert(
      {
        family_id: familyId,
        enabled,
        days_before: daysBefore,
        email_recipients: emailRecipients,
        thanh_minh_enabled: thanhMinhEnabled,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "family_id" },
    )
    .execute();
  if (error) throw new Error(error);
  revalidatePath("/dashboard/settings");
}

/** Sends a test message to the saved recipients only, so it cannot be used to mail strangers. */
export async function sendTestNotificationEmail(): Promise<string[]> {
  const { email_recipients: recipients } = await getNotificationSettings();
  if (recipients.length === 0) throw new Error(await actionError("saveRecipientsFirst"));

  const result = await sendAppEmail({
    to: recipients,
    subject: "🔔 Email thông báo thử nghiệm — Gia Tộc Số",
    html: `
<div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 24px;">
  <h2 style="color: #78350f;">🔔 Email thông báo thử nghiệm</h2>
  <p>Đây là email thử nghiệm từ hệ thống thông báo Gia Tộc Số.</p>
  <p>Nếu bạn nhận được email này, tức là cấu hình email của bạn đã hoạt động đúng.</p>
</div>`,
  });
  if (!result.ok) throw new Error(result.error);
  return recipients;
}

// ── The family's own Telegram and Zalo groups ──────────────────────────────

export async function getFamilyChannels(): Promise<ChannelsView> {
  return viewChannels(await requireFamilyAdmin());
}

export async function saveFamilyChannel(channel: ChannelName, input: ChannelInput): Promise<{ problem: ChannelProblem } | { view: ChannelsView }> {
  const familyId = await requireFamilyAdmin();
  const problem = await saveChannel(familyId, channel, input);
  if (problem) return { problem };
  revalidatePath("/dashboard/settings");
  return { view: await viewChannels(familyId) };
}

/** Sends a test message to the saved group. */
export async function testFamilyChannel(channel: ChannelName): Promise<{ ok: boolean; error?: string }> {
  return testChannel(await requireFamilyAdmin(), channel);
}

// ── Public Dashboard ────────────────────────────────────────────────────────

export async function togglePublicDashboard(enabled: boolean) {
  const isAdmin = await getIsAdmin();
  if (!isAdmin) throw new Error("Unauthorized");

  const user = await getUser();
  const db = getDb();

  const { error } = await db.from("family_settings").upsert(
    {
      setting_key: "public_dashboard_enabled",
      setting_value: enabled ? "true" : "false",
      updated_by: user?.id,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "setting_key" },
  ).execute();

  if (error) throw new Error(error);
  revalidatePath("/dashboard/settings");
  revalidatePath("/");
}

// ── Announcements ───────────────────────────────────────────────────────────

export async function createAnnouncement(data: {
  title: string;
  content: string;
  is_pinned: boolean;
  expires_at: string | null;
}) {
  const isAdmin = await getIsAdmin();
  if (!isAdmin) throw new Error("Unauthorized");

  const user = await getUser();
  const db = getDb();

  const { error } = await db.from("announcements").insert({
    title: data.title,
    content: data.content || null,
    is_pinned: data.is_pinned,
    expires_at: data.expires_at,
    created_by: user?.id,
  }).execute();

  if (error) throw new Error(error);
  revalidatePath("/dashboard/settings");
  revalidatePath("/");
}

export async function deleteAnnouncement(id: string) {
  const isAdmin = await getIsAdmin();
  if (!isAdmin) throw new Error("Unauthorized");

  const db = getDb();
  const { error } = await db
    .from("announcements")
    .delete()
    .eq("id", id)
    .execute();

  if (error) throw new Error(error);
  revalidatePath("/dashboard/settings");
  revalidatePath("/");
}

export async function saveResendEmailSettings(
  resendApiKey: string,
): Promise<void> {
  const isAdmin = await getIsAdmin();
  if (!isAdmin) throw new Error("Unauthorized");

  const { error } = await getDb()
    .from("family_settings")
    .upsert({ setting_key: "resend_api_key", setting_value: resendApiKey }, { onConflict: "setting_key" })
    .execute();
  if (error) throw new Error(error);

  revalidatePath("/dashboard/settings");
}

export async function updateThemeTemplate(theme: string) {
  const familyId = await requireFamilyAdmin();
  await savePublicProfile(familyId, { theme_template: theme });
  revalidatePath("/dashboard/settings");
}
