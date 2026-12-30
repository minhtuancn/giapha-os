import "server-only";

import { getDb } from "@/lib/db";
import { getAccounts } from "@/utils/accountNames";
import type { Reader } from "./reader";
import { type FeedPost, type PostPulse, type Reaction, REACTIONS } from "./types";

interface PostRow {
  id: string;
  family_id: string;
  group_id: string | null;
  author_id: string;
  content: string;
  image_url: string | null;
  is_hidden: boolean;
  pinned_at: string | Date | null;
  created_at: string | Date;
  updated_at: string | Date;
}

const COLUMNS = "id, family_id, group_id, author_id, content, image_url, is_hidden, pinned_at, created_at, updated_at";

/** Groups of these families whose posts the reader may see: the open ones, and those joined. */
async function groupsFor({ userId }: Reader, familyIds: string[]): Promise<Map<string, string>> {
  const db = getDb(familyIds);
  const { data: groups } = await db.from("groups").select("id, name, is_public").in("family_id", familyIds).execute();
  const rows = (groups ?? []) as Array<{ id: string; name: string; is_public: boolean }>;
  if (rows.length === 0) return new Map();
  const { data: joined } = await db.from("group_members").select("group_id").eq("user_id", userId).in("group_id", rows.map(({ id }) => id)).execute();
  const mine = new Set(((joined ?? []) as Array<{ group_id: string }>).map(({ group_id }) => group_id));
  return new Map(rows.filter(({ id, is_public }) => is_public || mine.has(id)).map(({ id, name }) => [id, name]));
}

/** The reactions and comments of several posts at once. */
export async function pulseOf(reader: Reader, ids: string[]): Promise<Map<string, PostPulse>> {
  const found = new Map<string, PostPulse>(ids.map((id) => [id, { reactions: {}, my_reaction: null, comment_count: 0 }]));
  if (ids.length === 0) return found;
  const db = getDb([...reader.families.keys()]);
  const [reactions, comments] = await Promise.all([
    db.from("post_reactions").select("post_id, user_id, reaction_type").in("post_id", ids).execute(),
    db.from("post_comments").select("post_id").in("post_id", ids).execute(),
  ]);
  for (const { post_id, user_id, reaction_type } of (reactions.data ?? []) as Array<{ post_id: string; user_id: string; reaction_type: string }>) {
    const type = REACTIONS.find((one) => one === reaction_type);
    const post = found.get(post_id);
    if (!type || !post) continue;
    post.reactions[type] = (post.reactions[type] ?? 0) + 1;
    if (user_id === reader.userId) post.my_reaction = type as Reaction;
  }
  for (const { post_id } of (comments.data ?? []) as Array<{ post_id: string }>) found.get(post_id)!.comment_count++;
  return found;
}

export interface PostQuery {
  familyIds: string[];
  /** Only the posts of this group. */
  groupId?: string;
  search?: string;
  before?: string;
  ids?: string[];
  /** Only those kept at the top. */
  pinned?: boolean;
  limit: number;
}

/** The newest posts the reader may see, with what others did with them. */
export async function findPosts(reader: Reader, { familyIds: asked, groupId, search, before, ids, pinned, limit }: PostQuery): Promise<{ posts: FeedPost[]; more: boolean }> {
  const familyIds = asked.filter((id) => reader.families.has(id));
  if (familyIds.length === 0) return { posts: [], more: false };
  const groups = await groupsFor(reader, familyIds);
  if (groupId && !groups.has(groupId)) return { posts: [], more: false };

  let query = getDb(familyIds).from("posts").select(COLUMNS).in("family_id", familyIds).order("created_at", { ascending: false }).limit(limit + 1);
  if (groupId) query = query.eq("group_id", groupId);
  else query = query.or(["group_id.is.null", ...(groups.size ? [`group_id.in.(${[...groups.keys()].join(",")})`] : [])].join(","));
  // Hidden posts stay with those who decide about them.
  const governed = familyIds.filter((id) => reader.families.get(id)!.admin);
  query = query.or(["is_hidden.is.false", ...(governed.length ? [`family_id.in.(${governed.join(",")})`] : [])].join(","));
  if (search) query = query.ilike("content", `%${search}%`);
  if (before) query = query.lt("created_at", before);
  if (pinned) query = query.gt("pinned_at", "1970-01-01T00:00:00.000Z");
  if (ids) query = query.in("id", ids);
  const { data, error } = await query.execute();
  if (error) throw new Error(String(error));

  const all = (data ?? []) as PostRow[];
  const rows = all.slice(0, limit);
  const [accounts, pulses] = await Promise.all([getAccounts(rows.map(({ author_id }) => author_id)), pulseOf(reader, rows.map(({ id }) => id))]);
  return {
    more: all.length > limit,
    posts: rows.map(({ author_id, created_at, updated_at, pinned_at, ...row }) => {
      const admin = reader.families.get(row.family_id)!.admin;
      return {
        kind: "post",
        ...row,
        pinned: pinned_at !== null,
        group: row.group_id ? { id: row.group_id, name: groups.get(row.group_id) ?? "" } : null,
        created_at: new Date(created_at).toISOString(),
        edited: new Date(updated_at).getTime() - new Date(created_at).getTime() > 2000,
        author: accounts.get(author_id) ?? { id: author_id, full_name: null, avatar_url: null, gender: null },
        can_edit: author_id === reader.userId,
        can_moderate: admin,
        ...pulses.get(row.id)!,
      };
    }),
  };
}

/** One post, or null when it is not for this reader. */
export async function findPost(reader: Reader, id: string): Promise<FeedPost | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  return (await findPosts(reader, { familyIds: [...reader.families.keys()], ids: [id], limit: 1 })).posts[0] ?? null;
}
