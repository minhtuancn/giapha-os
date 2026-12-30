import "server-only";

import { getDb } from "@/lib/db";
import { tell } from "@/lib/notifications/tell";
import { getAccountNames } from "@/utils/accountNames";
import type { FeedPost } from "./types";

type What = "reaction" | "comment" | "mention";

/** Tells people about a post, never the one who did it. A failure is not worth losing the post for. */
export async function notifyAbout(what: What, post: Pick<FeedPost, "id" | "author">, actorId: string, userIds: string[]): Promise<void> {
  const receivers = userIds.filter((id) => id !== actorId);
  if (receivers.length === 0) return;
  try {
    const news = { params: { name: (await getAccountNames([actorId])).get(actorId) ?? "" }, link: `/dashboard/feed?post=${post.id}` };
    const [own, others] = [receivers.filter((id) => id === post.author.id), receivers.filter((id) => id !== post.author.id)];
    await tell(own, { ...news, kind: what });
    await tell(others, { ...news, kind: what === "comment" ? "comment_other" : what });
  } catch (error) {
    console.error("Notifying about a post failed:", error);
  }
}

/** The accounts of the family members whose names were written after an @. */
export async function mentioned(familyId: string, names: string[]): Promise<string[]> {
  if (names.length === 0) return [];
  const { data: persons } = await getDb(familyId).from("persons").select("id").eq("family_id", familyId).in("full_name", names).execute();
  const ids = ((persons ?? []) as Array<{ id: string }>).map(({ id }) => id);
  if (ids.length === 0) return [];
  const db = getDb();
  const { data: profiles } = await db.from("profiles").select("id").in("linked_person_id", ids).execute();
  const users = ((profiles ?? []) as Array<{ id: string }>).map(({ id }) => id);
  if (users.length === 0) return [];
  const { data: members } = await db.from("family_members").select("user_id").eq("family_id", familyId).in("user_id", users).execute();
  return ((members ?? []) as Array<{ user_id: string }>).map(({ user_id }) => user_id);
}
