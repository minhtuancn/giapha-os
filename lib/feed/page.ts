import "server-only";

import { anythingSince, findActivity, wholeMoments } from "./activity";
import { findPost, findPosts, pulseOf } from "./posts";
import type { Reader } from "./reader";
import type { FeedItem, FeedPage, FeedPulse } from "./types";

export interface FeedQuery {
  /** One family; all of the reader when left out. */
  familyId?: string | null;
  before?: string | null;
  search?: string;
  /** Without what was done in the family. */
  postsOnly?: boolean;
  /** Shown first, wherever it stands: somebody followed a link to it. */
  postId?: string | null;
  limit?: number;
}

/** How many posts a family can keep at the top. */
export const PINNED = 3;

const wanted = (reader: Reader, familyId?: string | null) =>
  familyId ? (reader.families.has(familyId) ? [familyId] : []) : [...reader.families.keys()];

/** Posts and what was done in the families, newest first. */
export async function feedPage(reader: Reader, query: FeedQuery): Promise<FeedPage> {
  let page = await readPage(reader, query);
  // A stretch in which there is nothing to tell is passed over.
  for (let tries = 0; page.items.length === 0 && page.nextBefore && tries < 20; tries++) page = await readPage(reader, { ...query, before: page.nextBefore });
  return page;
}

async function readPage(reader: Reader, { familyId, before = null, search = "", postsOnly = false, postId, limit = 15 }: FeedQuery): Promise<FeedPage> {
  const now = new Date().toISOString();
  const familyIds = wanted(reader, familyId);
  const [written, done, linked, kept] = await Promise.all([
    findPosts(reader, { familyIds, before: before ?? undefined, search, limit }),
    postsOnly || search ? { items: [], more: false, horizon: 0 } : findActivity(reader, familyIds, before, limit),
    postId && !before ? findPost(reader, postId) : null,
    before || search ? { posts: [] } : findPosts(reader, { familyIds, pinned: true, limit: PINNED * Math.max(1, familyIds.length) }),
  ]);
  const all: FeedItem[] = [...written.posts, ...done.items]
    // Older than this one of the tables was not read to the end.
    .filter(({ created_at }) => new Date(created_at).getTime() >= done.horizon)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
  const items = wholeMoments(all, limit, ({ created_at }) => created_at);
  const more = all.length > items.length || written.more || done.more;
  const last = items.at(-1)?.created_at ?? (done.horizon ? new Date(done.horizon - 1).toISOString() : null);
  const first = [...new Map([linked, ...kept.posts].flatMap((post) => (post ? [[post.id, post] as const] : []))).values()];
  const above = new Set(first.map(({ id }) => id));
  return {
    items: [...first, ...items.filter(({ id }) => !above.has(id))],
    nextBefore: more ? last : null,
    now,
  };
}

/** What changed since the page was drawn: cheap enough to ask for every half minute. */
export async function feedPulse(reader: Reader, familyId: string | null, since: string, ids: string[]): Promise<FeedPulse> {
  const familyIds = wanted(reader, familyId);
  if (familyIds.length === 0) return { fresh: false, posts: {} };
  const [readable, newest, done] = await Promise.all([
    ids.length ? findPosts(reader, { familyIds: [...reader.families.keys()], ids, limit: ids.length }) : { posts: [] },
    findPosts(reader, { familyIds, limit: 1 }),
    anythingSince(reader, familyIds, since),
  ]);
  const pulses = await pulseOf(reader, readable.posts.map(({ id }) => id));
  const written = newest.posts.some(({ created_at, author }) => created_at > since && author.id !== reader.userId);
  return { fresh: written || done, posts: Object.fromEntries(pulses) };
}
