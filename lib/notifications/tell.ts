import "server-only";

import { createTranslator } from "next-intl";
import { getDb } from "@/lib/db";
import messages from "@/messages/vi.json";
import { groupOf, type NoticeKind, type NoticeParams, noticeText } from "@/utils/notices";
import { sendPushToUsers } from "./push";

export interface News {
  kind: NoticeKind;
  /** Fills in the words of `notifications.told`; `name` may be left out when nobody knows it. */
  params: NoticeParams;
  link: string;
  /** Tells one person the same thing only once. */
  once?: string;
}

const words = createTranslator({ locale: "vi", messages, namespace: "notifications" }) as unknown as (key: string, params?: NoticeParams) => string;

/**
 * The one way to tell people something: in the bell, and on their phones when
 * push is set up. Leaves out who chose not to hear of it. What happened counts
 * even when nobody could be told, so this never throws.
 */
export async function tell(userIds: string[], { kind, params, link, once }: News): Promise<number> {
  try {
    let receivers = [...new Set(userIds)];
    if (!receivers.length) return 0;
    const db = getDb();
    const group = groupOf(kind);
    const { data: choices } = await db.from("user_preferences").select("user_id, muted_notices").in("user_id", receivers).execute();
    const muted = new Set(((choices ?? []) as Array<{ user_id: string; muted_notices: string[] | null }>).filter((row) => group && row.muted_notices?.includes(group)).map((row) => row.user_id));
    receivers = receivers.filter((id) => !muted.has(id));
    if (once && receivers.length) {
      const { data: before } = await db.from("notifications").select("user_id").eq("once", once).in("user_id", receivers).execute();
      const told = new Set(((before ?? []) as Array<{ user_id: string }>).map((row) => row.user_id));
      receivers = receivers.filter((id) => !told.has(id));
    }
    if (!receivers.length) return 0;
    // Phones and whoever reads the table get Vietnamese; the bell puts it in the reader's language.
    const text = noticeText(words, { type: kind, title: "", body: "", params });
    const { error } = await db
      .from("notifications")
      .insert(receivers.map((user_id) => ({ user_id, type: kind, params, link, once: once ?? null, ...text })))
      .execute();
    if (error) throw new Error(String(error));
    await sendPushToUsers(receivers, { ...text, data: { type: kind, link } }).catch((cause) => console.error("[notifications] push failed:", cause));
    return receivers.length;
  } catch (error) {
    console.error(`[notifications] Nobody was told (${kind}):`, error);
    return 0;
  }
}
