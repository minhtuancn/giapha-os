"use server";

import { actionError } from "@/utils/actionError";
import { getDb } from "@/lib/db";
import type { DatabaseAdapter } from "@/lib/db/types";
import { getIsAdmin, getUser } from "@/utils/auth/queries";
import { sendTelegramTest } from "@/utils/notifyTelegram";
import { sendZaloTest } from "@/utils/notifyZalo";
import { revalidatePath } from "next/cache";

const PHONE_REGEX = /^\+?[0-9]{8,15}$/;

function isValidUrl(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === "https:";
  } catch {
    return false;
  }
}

export async function getTelegramZaloSettings() {
  const isAdmin = await getIsAdmin();
  if (!isAdmin) throw new Error("Unauthorized");

  const db = getDb();
  const { data } = await db
    .from("family_settings")
    .select("setting_key, setting_value")
    .in("setting_key", [
      "telegram_enabled",
      "telegram_bot_token",
      "telegram_chat_id",
      "telegram_phone",
      "zalo_enabled",
      "zalo_webhook_url",
      "notify_on_member_added",
      "notify_on_family_event",
      "notify_on_birthday",
    ])
    .execute();

  const map = Object.fromEntries(
    (data ?? []).map((r: { setting_key: string; setting_value: string | null }) => [
      r.setting_key,
      r.setting_value,
    ]),
  );

  return {
    telegram: {
      enabled: map["telegram_enabled"] === "true",
      botToken: map["telegram_bot_token"] ?? "",
      chatId: map["telegram_chat_id"] ?? "",
      phone: map["telegram_phone"] ?? "",
    },
    zalo: {
      enabled: map["zalo_enabled"] === "true",
      webhookUrl: map["zalo_webhook_url"] ?? "",
    },
    triggers: {
      onMemberAdded: map["notify_on_member_added"] !== "false",
      onFamilyEvent: map["notify_on_family_event"] !== "false",
      onBirthday: map["notify_on_birthday"] !== "false",
    },
  };
}

async function upsertSetting(
  db: DatabaseAdapter,
  userId: string | undefined,
  key: string,
  value: string,
) {
  const { error } = await db.from("family_settings").upsert(
    {
      setting_key: key,
      setting_value: value,
      updated_by: userId,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "setting_key" },
  ).execute();
  if (error) throw new Error(error);
}

export async function saveTelegramSettings(data: {
  enabled: boolean;
  botToken: string;
  chatId: string;
  phone?: string;
}) {
  const isAdmin = await getIsAdmin();
  if (!isAdmin) throw new Error("Unauthorized");

  if (data.phone && !PHONE_REGEX.test(data.phone.trim())) {
    throw new Error(await actionError("invalidPhone"));
  }

  const user = await getUser();
  const db = getDb();

  await upsertSetting(db, user?.id, "telegram_enabled", data.enabled ? "true" : "false");
  await upsertSetting(db, user?.id, "telegram_bot_token", data.botToken.trim());
  await upsertSetting(db, user?.id, "telegram_chat_id", data.chatId.trim());
  if (data.phone !== undefined) {
    await upsertSetting(db, user?.id, "telegram_phone", data.phone.trim());
  }

  revalidatePath("/dashboard/settings");
}

export async function saveZaloSettings(data: {
  enabled: boolean;
  webhookUrl: string;
}) {
  const isAdmin = await getIsAdmin();
  if (!isAdmin) throw new Error("Unauthorized");

  if (data.webhookUrl && !isValidUrl(data.webhookUrl)) {
    throw new Error(await actionError("webhookHttps"));
  }

  const user = await getUser();
  const db = getDb();

  await upsertSetting(db, user?.id, "zalo_enabled", data.enabled ? "true" : "false");
  await upsertSetting(db, user?.id, "zalo_webhook_url", data.webhookUrl.trim());

  revalidatePath("/dashboard/settings");
}

export async function saveNotifyTriggers(triggers: {
  onMemberAdded: boolean;
  onFamilyEvent: boolean;
  onBirthday: boolean;
}) {
  const isAdmin = await getIsAdmin();
  if (!isAdmin) throw new Error("Unauthorized");

  const user = await getUser();
  const db = getDb();

  await upsertSetting(db, user?.id, "notify_on_member_added", triggers.onMemberAdded ? "true" : "false");
  await upsertSetting(db, user?.id, "notify_on_family_event", triggers.onFamilyEvent ? "true" : "false");
  await upsertSetting(db, user?.id, "notify_on_birthday", triggers.onBirthday ? "true" : "false");

  revalidatePath("/dashboard/settings");
}

export async function testTelegramConnection(
  botToken: string,
  chatId: string,
): Promise<{ ok: boolean; error?: string }> {
  const isAdmin = await getIsAdmin();
  if (!isAdmin) throw new Error("Unauthorized");

  return sendTelegramTest(botToken, chatId);
}

export async function testZaloConnection(
  webhookUrl: string,
): Promise<{ ok: boolean; error?: string }> {
  const isAdmin = await getIsAdmin();
  if (!isAdmin) throw new Error("Unauthorized");

  return sendZaloTest(webhookUrl);
}
