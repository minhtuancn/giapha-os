"use server";

import { getDb } from "@/lib/db";
import { getUser } from "@/utils/auth/queries";
import { GROUP_NAMES, type NoticeGroup } from "@/utils/notices";

/** The kinds of notifications the caller does not want. */
export async function muteNotices(groups: NoticeGroup[]): Promise<boolean> {
  const user = await getUser();
  if (!user || !Array.isArray(groups)) return false;
  const { error } = await getDb()
    .from("user_preferences")
    .upsert({ user_id: user.id, muted_notices: GROUP_NAMES.filter((name) => groups.includes(name)) }, { onConflict: "user_id" })
    .execute();
  return !error;
}
