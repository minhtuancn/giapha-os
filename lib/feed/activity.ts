import "server-only";

import { getDb } from "@/lib/db";
import { getAccounts } from "@/utils/accountNames";
import type { Reader } from "./reader";
import type { ActivityKind, FeedActivity } from "./types";

/** Rows read from a table at once. */
const ROWS = 400;
const DAY = 86_400_000;
/** Vietnam has one time zone and no summer time. */
const OFFSET = 7 * 3_600_000;

const dayOf = (time: number) => Math.floor((time + OFFSET) / DAY);
const startOfDay = (day: number) => day * DAY - OFFSET;

interface PersonRow {
  id: string;
  full_name: string;
  avatar_url: string | null;
  gender: string | null;
  family_id: string;
}

/** One thing somebody did, before those of a day are put together. */
interface Deed {
  what: ActivityKind;
  /** Deeds with the same key on the same day are told as one. */
  key: string;
  familyId: string;
  time: number;
  actorId?: string | null;
  person?: PersonRow;
  image?: string;
  title?: string | null;
  text?: string | null;
  href: string;
  /** Where to look when there are several. */
  hrefMany?: string;
}

const short = (text: string | null | undefined, length: number) => {
  const clean = (text ?? "").trim();
  return clean.length > length ? `${clean.slice(0, length).trimEnd()}…` : clean || null;
};

/** The first `limit`, and those of the same moment as the last: the next page starts before that moment. */
export function wholeMoments<Item>(items: Item[], limit: number, momentOf: (item: Item) => string | number): Item[] {
  let end = Math.min(limit, items.length);
  while (end > 0 && end < items.length && momentOf(items[end]) === momentOf(items[end - 1])) end++;
  return items.slice(0, end);
}

/** Puts the deeds of one day together, newest first. */
export function gather(deeds: Deed[]): Array<{ time: number; deeds: Deed[] }> {
  const groups = new Map<string, { time: number; deeds: Deed[] }>();
  for (const deed of deeds) {
    const key = [deed.what, deed.familyId, deed.key, dayOf(deed.time)].join("|");
    const group = groups.get(key) ?? { time: 0, deeds: [] };
    group.time = Math.max(group.time, deed.time);
    group.deeds.push(deed);
    groups.set(key, group);
  }
  return [...groups.values()].sort((a, b) => b.time - a.time);
}

/**
 * What happened in the families of the reader, read from the records
 * themselves: nothing has to be logged, and what was done long ago is there
 * too. `more` tells that there is something older than `horizon`.
 */
export async function findActivity(reader: Reader, familyIds: string[], before: string | null, limit: number): Promise<{ items: FeedActivity[]; more: boolean; horizon: number }> {
  const ids = familyIds.filter((id) => reader.families.has(id));
  if (ids.length === 0) return { items: [], more: false, horizon: 0 };
  const db = getDb(ids);
  // Whole days are read, or the rest of a day would come back as news of its own.
  const until = before ? new Date(startOfDay(dayOf(new Date(before).getTime()) + 1)) : null;
  let horizon = 0;

  const read = async <Row>(table: string, columns: string, time = "created_at", scoped = true): Promise<Row[]> => {
    const rows: Row[] = [];
    const dayAt = (index: number) => dayOf(at((rows[index] as Record<string, string>)[time]));
    for (;;) {
      let query = db.from(table).select(columns).order(time, { ascending: false }).order("id").range(rows.length, rows.length + ROWS - 1);
      if (!scoped) query = query.in("family_id", ids);
      if (until) query = query.lt(time, until.toISOString());
      const { data, error } = await query.execute();
      if (error) throw new Error(`${table}: ${error}`);
      const found = (data ?? []) as Row[];
      rows.push(...found);
      if (found.length < ROWS) return rows;
      // A day is told as a whole, however much was imported on it; the last one read may go on.
      const last = dayAt(rows.length - 1);
      if (dayAt(0) === last) continue;
      horizon = Math.max(horizon, startOfDay(last + 1));
      return rows;
    }
  };
  const at = (value: string | Date) => new Date(value).getTime();

  const [added, history, personPhotos, gallery, graves, tributes, stories, events, news, joined] = await Promise.all([
    read<PersonRow & { created_at: string }>("persons", "id, full_name, avatar_url, gender, family_id, created_at"),
    read<{ action: string; person_id: string | null; changed_by: string | null; changed_at: string; family_id: string }>("audit_log", "action, person_id, changed_by, changed_at, family_id", "changed_at"),
    read<{ person_id: string; storage_path: string; uploaded_by: string | null; created_at: string }>("person_photos", "person_id, storage_path, uploaded_by, created_at"),
    read<{ family_id: string; storage_path: string; uploaded_by: string; created_at: string }>("gallery_items", "family_id, storage_path, uploaded_by, created_at"),
    read<{ id: string; person_id: string; family_id: string | null; created_at: string }>("grave_records", "id, person_id, family_id, created_at"),
    read<{ grave_id: string; name: string; message: string; created_at: string }>("grave_tributes", "grave_id, name, message, created_at"),
    read<{ id: string; person_id: string; title: string | null; content: string; author_id: string | null; created_at: string }>("stories", "id, person_id, title, content, author_id, created_at"),
    read<{ id: string; title: string; description: string | null; created_by: string | null; family_id: string; created_at: string }>("family_events", "id, title, description, created_by, family_id, created_at"),
    read<{ id: string; title: string; content: string; author_id: string | null; family_id: string; created_at: string }>("family_news", "id, title, content, author_id, family_id, created_at"),
    read<{ user_id: string; family_id: string; created_at: string }>("family_members", "user_id, family_id, created_at", "created_at", false),
  ]);

  // Graves that were visited, and people named elsewhere, may be older than this page.
  const known = new Map(graves.map((grave) => [grave.id, grave]));
  const missingGraves = [...new Set(tributes.map(({ grave_id }) => grave_id))].filter((id) => !known.has(id));
  if (missingGraves.length) {
    const { data } = await db.from("grave_records").select("id, person_id, family_id, created_at").in("id", missingGraves).execute();
    for (const grave of (data ?? []) as typeof graves) known.set(grave.id, grave);
  }
  const people = new Map<string, PersonRow>(added.map((person) => [person.id, person]));
  const missing = [
    ...new Set([
      ...history.flatMap(({ person_id }) => person_id ?? []),
      ...personPhotos.map(({ person_id }) => person_id),
      ...[...known.values()].map(({ person_id }) => person_id),
      ...stories.map(({ person_id }) => person_id),
    ]),
  ].filter((id) => !people.has(id));
  if (missing.length) {
    const { data } = await db.from("persons").select("id, full_name, avatar_url, gender, family_id").in("id", missing).execute();
    for (const person of (data ?? []) as PersonRow[]) people.set(person.id, person);
  }

  const slug = (familyId: string) => reader.families.get(familyId)?.slug ?? "";
  const creator = new Map(history.flatMap(({ action, person_id, changed_by }) => (action === "create" && person_id ? [[person_id, changed_by] as const] : [])));
  const born = new Map(added.map(({ id, created_at }) => [id, dayOf(at(created_at))]));
  const deeds: Deed[] = [
    ...added.map((person): Deed => ({
      what: "added", key: creator.get(person.id) ?? "", familyId: person.family_id, time: at(person.created_at), actorId: creator.get(person.id), person,
      href: `/dashboard/members/${person.id}`, hrefMany: `/f/${slug(person.family_id)}/tree`,
    })),
    ...history.flatMap(({ action, person_id, changed_by, changed_at, family_id }): Deed[] => {
      const person = people.get(person_id ?? "");
      const time = at(changed_at);
      // Filling in somebody who was added the same day is part of adding them.
      if (action !== "update" || !person || born.get(person.id) === dayOf(time)) return [];
      return [{ what: "updated", key: changed_by ?? "", familyId: family_id, time, actorId: changed_by, person, href: `/dashboard/members/${person.id}`, hrefMany: `/f/${slug(family_id)}/tree` }];
    }),
    ...personPhotos.flatMap(({ person_id, storage_path, uploaded_by, created_at }): Deed[] => {
      const person = people.get(person_id);
      return person ? [{ what: "photos", key: uploaded_by ?? "", familyId: person.family_id, time: at(created_at), actorId: uploaded_by, person, image: storage_path, href: `/dashboard/members/${person_id}` }] : [];
    }),
    ...gallery.map(({ family_id, storage_path, uploaded_by, created_at }): Deed => ({
      what: "photos", key: uploaded_by, familyId: family_id, time: at(created_at), actorId: uploaded_by, image: storage_path, href: `/f/${slug(family_id)}/gallery`,
    })),
    ...graves.flatMap(({ id, person_id, created_at }): Deed[] => {
      const person = people.get(person_id);
      return person ? [{ what: "graves", key: "", familyId: person.family_id, time: at(created_at), person, href: `/dashboard/graves/${id}`, hrefMany: `/f/${slug(person.family_id)}/graves` }] : [];
    }),
    ...tributes.flatMap(({ grave_id, name, message, created_at }): Deed[] => {
      const person = people.get(known.get(grave_id)?.person_id ?? "");
      return person ? [{ what: "visits", key: grave_id, familyId: person.family_id, time: at(created_at), person, text: message.trim() ? [name, message.trim()].filter(Boolean).join(": ") : null, href: `/dashboard/graves/${grave_id}` }] : [];
    }),
    ...stories.flatMap(({ id, person_id, title, content, author_id, created_at }): Deed[] => {
      const person = people.get(person_id);
      return person ? [{ what: "story", key: id, familyId: person.family_id, time: at(created_at), actorId: author_id, person, title, text: content, href: `/dashboard/members/${person_id}` }] : [];
    }),
    ...events.map(({ id, title, description, created_by, family_id, created_at }): Deed => ({
      what: "event", key: id, familyId: family_id, time: at(created_at), actorId: created_by, title, text: description, href: `/dashboard/family-events/${id}`,
    })),
    ...news.map(({ id, title, content, author_id, family_id, created_at }): Deed => ({
      what: "news", key: id, familyId: family_id, time: at(created_at), actorId: author_id, title, text: content, href: `/f/${slug(family_id)}/dashboard`,
    })),
    ...joined.map(({ user_id, family_id, created_at }): Deed => ({
      what: "joined", key: user_id, familyId: family_id, time: at(created_at), actorId: user_id, href: `/f/${slug(family_id)}/dashboard`,
    })),
  ];

  const limitTime = before ? at(before) : Infinity;
  const groups = gather(deeds).filter(({ time }) => time < limitTime && time >= horizon);
  const shown = wholeMoments(groups, limit, ({ time }) => time);
  const accounts = await getAccounts(shown.map(({ deeds: [{ actorId }] }) => actorId));
  return {
    more: groups.length > shown.length || horizon > 0,
    horizon,
    items: shown.map(({ time, deeds: group }) => {
      const [first] = group;
      const persons = [...new Map(group.flatMap(({ person }) => (person ? [[person.id, person] as const] : []))).values()];
      const byPerson = first.what === "added" || first.what === "updated" || first.what === "graves";
      const count = byPerson ? persons.length : group.length;
      return {
        kind: "activity",
        id: `${first.what}-${first.key || first.familyId}-${time}`,
        what: first.what,
        family_id: first.familyId,
        created_at: new Date(time).toISOString(),
        actor: first.actorId ? (accounts.get(first.actorId) ?? null) : null,
        count,
        people: persons.slice(0, 6).map(({ id, full_name, avatar_url, gender }) => ({ id, full_name, avatar_url, gender })),
        images: group.flatMap(({ image }) => image ?? []).slice(0, 4),
        title: short(first.title, 160),
        text: short(group.find(({ text }) => text)?.text, 280),
        href: byPerson && count > 1 && first.hrefMany ? first.hrefMany : first.href,
      };
    }),
  };
}

/** Whether anything was done in these families after a moment. */
export async function anythingSince(reader: Reader, familyIds: string[], since: string): Promise<boolean> {
  const db = getDb(familyIds);
  const newer = async (table: string, time = "created_at") => {
    let query = db.from(table).select("id").gt(time, since).limit(1);
    if (table === "family_members") query = query.in("family_id", familyIds);
    // Adding somebody is seen in the people themselves.
    if (table === "audit_log") query = query.eq("action", "update");
    const { data } = await query.execute();
    return (data?.length ?? 0) > 0;
  };
  const tables = ["persons", "person_photos", "gallery_items", "grave_records", "grave_tributes", "stories", "family_events", "family_news", "family_members"];
  return (await Promise.all([newer("audit_log", "changed_at"), ...tables.map((table) => newer(table))])).some(Boolean);
}
