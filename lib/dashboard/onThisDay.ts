import "server-only";

import { getDb } from "@/lib/db";
import { dayInVietnam } from "@/lib/events/day";

/** Something of the family that happened on this day of an earlier year. */
export interface Memory {
  id: string;
  kind: "photo" | "event" | "post" | "birth" | "death";
  year: number;
  years: number;
  /** Empty when there is nothing to tell but the kind. */
  title: string;
  image?: string | null;
  href: string;
}

const MOST = 6;

/** Old pictures, events and posts of this day, and the forebears born or gone on it (solar calendar). */
export async function onThisDay({ id: familyId, slug }: { id: string; slug: string }, now = new Date()): Promise<Memory[]> {
  const today = dayInVietnam(now);
  const [year, month, day] = today.split("-").map(Number);
  const db = getDb(familyId);
  const born = db.from("persons").select("id, full_name, birth_year").eq("family_id", familyId).eq("birth_month", month).eq("birth_day", day).eq("is_deceased", true).execute();
  const gone = db.from("persons").select("id, full_name, death_year").eq("family_id", familyId).eq("death_month", month).eq("death_day", day).execute();
  const [births, deaths, photos, events, posts] = await Promise.all([
    born,
    gone,
    db.from("gallery_items").select("id, title, storage_path, event_date").lt("event_date", today).execute(),
    db.from("family_events").select("id, title, event_date").lt("event_date", now.toISOString()).execute(),
    db.from("posts").select("id, content, image_url, created_at").is("group_id", null).is("is_hidden", false).lt("created_at", new Date(now.getTime() - 300 * 86_400_000).toISOString()).execute(),
  ]);

  const memories: Memory[] = [];
  const add = (then: number | null, memory: Omit<Memory, "year" | "years">) => {
    if (then && then < year) memories.push({ ...memory, year: then, years: year - then });
  };
  /** The year of a day like today, or null. */
  const same = (written: string) => (written.slice(5) === today.slice(5) ? Number(written.slice(0, 4)) : null);
  for (const { id, full_name, birth_year } of (births.data ?? []) as Array<{ id: string; full_name: string; birth_year: number | null }>) add(birth_year, { id: `birth-${id}`, kind: "birth", title: full_name, href: `/dashboard/members/${id}` });
  for (const { id, full_name, death_year } of (deaths.data ?? []) as Array<{ id: string; full_name: string; death_year: number | null }>) add(death_year, { id: `death-${id}`, kind: "death", title: full_name, href: `/dashboard/members/${id}` });
  // A day without a time is kept as midnight in UTC.
  for (const { id, title, storage_path, event_date } of (photos.data ?? []) as Array<{ id: string; title: string; storage_path: string; event_date: string | Date }>) add(same(new Date(event_date).toISOString().slice(0, 10)), { id: `photo-${id}`, kind: "photo", title, image: storage_path, href: `/f/${slug}/gallery` });
  for (const { id, title, event_date } of (events.data ?? []) as Array<{ id: string; title: string; event_date: string | Date }>) add(same(dayInVietnam(event_date)), { id: `event-${id}`, kind: "event", title, href: `/dashboard/family-events/${id}` });
  for (const { id, content, image_url, created_at } of (posts.data ?? []) as Array<{ id: string; content: string; image_url: string | null; created_at: string | Date }>) add(same(dayInVietnam(created_at)), { id: `post-${id}`, kind: "post", title: content.trim().slice(0, 200), image: image_url, href: `/dashboard/feed?post=${id}` });
  return memories.sort((a, b) => Number(Boolean(b.image)) - Number(Boolean(a.image)) || b.year - a.year).slice(0, MOST);
}
