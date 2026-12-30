import "server-only";

import { getDb } from "@/lib/db";
import { dayInVietnam, localDay, todayInVietnam } from "@/lib/events/day";
import { nextAncestorDay } from "@/lib/family/ancestorDay";
import { missingLinks } from "@/lib/kinship/links";
import { generationsOf } from "@/lib/tree/generations";
import type { Person } from "@/types";
import { computeEventsAsync, type EventType } from "@/utils/eventHelpers";

/** How far the list of coming days looks ahead, and the summary back. */
const AHEAD = 30;
const BACK = 30;

export interface UpcomingEvent {
  id: string;
  personId: string | null;
  name: string;
  date: string;
  type: EventType;
  daysUntil: number;
  /** What relatives answer to, and the date they answer for; birthdays and the like are not asked about. */
  subject: string | null;
  occursOn: string;
}

export interface FamilyOverview {
  total: number;
  male: number;
  female: number;
  deceased: number;
  /** People of each generation, the first one first. */
  generations: Array<{ generation: number; count: number }>;
  graves: number;
  /** The dead whose resting place nobody has written down. */
  withoutGrave: number;
  /** What the records lack, for those who can fill it in. */
  missing: { links: number; birthYear: number; memorialDay: number; photo: number };
  /** Of year of birth, gender and photo, how much is filled in, in percent. */
  completeness: number;
  events: UpcomingEvent[];
  eldest: { name: string; year: number } | null;
  newest: Array<{ id: string; full_name: string; avatar_url: string | null; gender: string | null; created_at: string }>;
  /** What was added lately. */
  month: { people: number; photos: number; posts: number; visits: number };
}

type PersonRow = Parameters<typeof computeEventsAsync>[0][number] & Pick<Person, "gender" | "generation"> & { avatar_url: string | null; created_at: string | Date | null };

interface FamilyRow {
  id: string;
  gio_to_lunar_month?: number | null;
  gio_to_lunar_day?: number | null;
  gio_to_name?: string | null;
}

/** The numbers and coming days of a family, for its page and for the first page of its members. */
export async function familyOverview(family: FamilyRow, ancestorDay: string): Promise<FamilyOverview> {
  const db = getDb(family.id);
  const since = new Date(Date.now() - BACK * 86_400_000).toISOString();
  const added = async (table: string) => (await db.from(table).select("id", { count: "exact", head: true }).gte("created_at", since).execute()).count ?? 0;
  const [persons, customEvents, familyEvents, relationships, graves, personPhotos, galleryPhotos, visits, posts] = await Promise.all([
    db
      .from("persons")
      .select("id, full_name, gender, is_deceased, birth_year, birth_month, birth_day, death_year, death_month, death_day, lunar_death_year, lunar_death_month, lunar_death_day, lunar_death_is_leap_month, generation, avatar_url, created_at")
      .eq("family_id", family.id)
      .execute(),
    db.from("custom_events").select("id, name, content, event_date, location, created_by, lunar_month, lunar_day").execute(),
    db.from("family_events").select("id, title, event_date").gte("event_date", new Date(Date.now() - 2 * 86_400_000).toISOString()).lt("event_date", new Date(Date.now() + (AHEAD + 2) * 86_400_000).toISOString()).execute(),
    db.from("relationships").select("id, person_a, person_b, type").eq("family_id", family.id).execute(),
    db.from("grave_records").select("person_id").execute(),
    added("person_photos"),
    added("gallery_items"),
    added("grave_tributes"),
    // What is written in groups is counted for nobody outside them.
    db.from("posts").select("id", { count: "exact", head: true }).is("group_id", null).is("is_hidden", false).gte("created_at", since).execute(),
  ]);
  const people = (persons.data ?? []) as PersonRow[];
  const total = people.length;
  const buried = new Set(((graves.data ?? []) as Array<{ person_id: string }>).map(({ person_id }) => person_id));

  const links = (relationships.data ?? []) as Parameters<typeof missingLinks>[1];
  const byGeneration = new Map<number, number>();
  for (const generation of generationsOf(people, links).values()) byGeneration.set(generation, (byGeneration.get(generation) ?? 0) + 1);

  const found = await computeEventsAsync(people, (customEvents.data ?? []) as Parameters<typeof computeEventsAsync>[1]);
  const events: UpcomingEvent[] = found
    // Nobody celebrates the birthday of someone who has died.
    .filter(({ daysUntil, type, isDeceased }) => daysUntil >= 0 && daysUntil <= AHEAD && !(type === "birthday" && isDeceased))
    .map((event, index) => ({ id: `${event.personId ?? "custom"}-${event.type}-${index}`, personId: event.personId ?? null, name: event.personName, date: event.eventDateLabel, type: event.type, daysUntil: event.daysUntil,
      subject: event.type === "death_anniversary" && event.personId ? `person:${event.personId}` : event.type === "custom_event" && event.eventId ? `custom:${event.eventId}` : null,
      occursOn: localDay(event.nextOccurrence),
    }));
  const now = todayInVietnam();
  const today = localDay(now);
  for (const { id, title, event_date } of (familyEvents.data ?? []) as Array<{ id: string; title: string; event_date: string | Date }>) {
    const day = dayInVietnam(event_date);
    const daysUntil = Math.round((Date.parse(day) - Date.parse(today)) / 86_400_000);
    if (daysUntil >= 0 && daysUntil <= AHEAD) events.push({ id: `event-${id}`, personId: null, name: title, date: day.split("-").reverse().join("/"), type: "custom_event", daysUntil, subject: `event:${id}`, occursOn: day });
  }
  const founder = nextAncestorDay(family.gio_to_lunar_month ?? 1, family.gio_to_lunar_day ?? 12, now);
  if (founder && founder.daysUntil <= AHEAD) events.push({ id: "gio-to", personId: null, name: family.gio_to_name || ancestorDay, date: founder.label, type: "death_anniversary", daysUntil: founder.daysUntil, subject: "founder", occursOn: localDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() + founder.daysUntil)) });
  events.sort((a, b) => a.daysUntil - b.daysUntil);

  const eldest = people.reduce<PersonRow | null>((first, person) => (person.birth_year && (!first?.birth_year || person.birth_year < first.birth_year) ? person : first), null);
  const time = (person: PersonRow) => new Date(person.created_at ?? 0).getTime();
  const filled = people.reduce((sum, { birth_year, gender, avatar_url }) => sum + Number(Boolean(birth_year)) + Number(Boolean(gender)) + Number(Boolean(avatar_url)), 0);
  return {
    total,
    male: people.filter(({ gender }) => gender === "male").length,
    female: people.filter(({ gender }) => gender === "female").length,
    deceased: people.filter(({ is_deceased }) => is_deceased).length,
    generations: [...byGeneration].sort(([a], [b]) => a - b).map(([generation, count]) => ({ generation, count })),
    graves: buried.size,
    withoutGrave: people.filter(({ id, is_deceased }) => is_deceased && !buried.has(id)).length,
    missing: {
      links: missingLinks(people, links).alone.length,
      birthYear: people.filter(({ birth_year }) => !birth_year).length,
      memorialDay: people.filter((person) => person.is_deceased && !(person.lunar_death_day && person.lunar_death_month) && !(person.death_day && person.death_month)).length,
      photo: people.filter(({ avatar_url }) => !avatar_url).length,
    },
    completeness: total ? Math.round((filled / (total * 3)) * 100) : 0,
    events,
    eldest: eldest?.birth_year ? { name: eldest.full_name, year: eldest.birth_year } : null,
    newest: [...people]
      .sort((a, b) => time(b) - time(a))
      .slice(0, 5)
      .map(({ id, full_name, avatar_url, gender, created_at }) => ({ id, full_name, avatar_url, gender, created_at: new Date(created_at ?? 0).toISOString() })),
    month: { people: people.filter((person) => time(person) >= Date.parse(since)).length, photos: personPhotos + galleryPhotos, posts: posts.count ?? 0, visits },
  };
}
