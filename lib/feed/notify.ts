import "server-only";

import { getDb } from "@/lib/db";
import { getAccountNames } from "@/utils/accountNames";
import type { FeedPost } from "./types";

type What = "reaction" | "comment" | "mention";

/** In the language of the notifications already sent; the bell shows them as they are. */
const SAID: Record<What, { title: string; body: (name: string, own: boolean) => string }> = {
  reaction: { title: "Cảm xúc mới", body: (name) => `${name} bày tỏ cảm xúc về bài viết của bạn.` },
  comment: { title: "Bình luận mới", body: (name, own) => (own ? `${name} bình luận về bài viết của bạn.` : `${name} cũng bình luận về bài viết bạn quan tâm.`) },
  mention: { title: "Bạn được nhắc tên", body: (name) => `${name} nhắc đến bạn trong một bài viết.` },
};

/** Tells people about a post, never the one who did it. A failure is not worth losing the post for. */
export async function notifyAbout(what: What, post: Pick<FeedPost, "id" | "author">, actorId: string, userIds: string[]): Promise<void> {
  try {
    const receivers = [...new Set(userIds)].filter((id) => id !== actorId);
    if (receivers.length === 0) return;
    const name = (await getAccountNames([actorId])).get(actorId) ?? "Một thành viên";
    const { title, body } = SAID[what];
    await getDb()
      .from("notifications")
      .insert(receivers.map((user_id) => ({ user_id, title, body: body(name, user_id === post.author.id), type: what, link: `/dashboard/feed?post=${post.id}` })))
      .execute();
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
