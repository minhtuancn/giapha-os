// app/admin/bots/actions.ts
"use server";

import { revalidatePath } from "next/cache";
import { getIsAdmin } from "@/utils/supabase/queries";
import { getDb } from "@/lib/db";

async function guardAdmin() {
  const isAdmin = await getIsAdmin();
  if (!isAdmin) throw new Error("Forbidden");
}

export async function retryReminderLog(logId: string) {
  await guardAdmin();
  const db = getDb();
  await db
    .from("reminder_logs")
    .update({ status: "pending", error_message: null, retry_count: 0 })
    .eq("id", logId)
    .execute();
  revalidatePath("/admin/bots");
}

export async function toggleBotActive(botId: string, isActive: boolean) {
  await guardAdmin();
  const db = getDb();
  await db
    .from("branch_bots")
    .update({ is_active: isActive })
    .eq("id", botId)
    .execute();
  revalidatePath("/admin/bots");
}
