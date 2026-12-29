import { getDb } from "@/lib/db";
import { getRedis } from "@/lib/redis/client";
import { getActiveFamilyDb } from "@/utils/auth/family-access";
import { buildGravesOverview, type GravesOverview, type RecentVisit } from "./overview";
import { withGenerations } from "@/lib/tree/generations";
import { countVisitors } from "./visitors";

/** What the overview needs to know about a member. */
export const PERSON_COLUMNS =
  "id, full_name, saint_name, religion, gender, generation, avatar_url, is_deceased, birth_year, birth_month, birth_day, death_year, death_month, death_day, lunar_death_year, lunar_death_month, lunar_death_day, lunar_death_is_leap_month";

/** The graves of the family being viewed, or of the given ones, ready to show in lists, on the map and in 3D. */
export async function loadGravesOverview(familyIds?: string[]): Promise<GravesOverview> {
  const db = familyIds ? getDb(familyIds) : await getActiveFamilyDb();
  const [persons, graves, links, cemeteries] = await Promise.all([
    db
      .from("persons")
      .select(PERSON_COLUMNS)
      .execute(),
    db.from("grave_records").select("*").execute(),
    db.from("relationships").select("type, person_a, person_b").execute(),
    db.from("cemeteries").select("*").execute(),
  ]);
  if (persons.error || graves.error || links.error || cemeteries.error) throw new Error("Failed to load graves");

  const ids = (graves.data ?? []).map((grave) => grave.id);
  const [events, tributes] = ids.length
    ? await Promise.all([
        db.from("grave_events").select("grave_id, event_type, event_date").in("grave_id", ids).execute(),
        db.from("grave_tributes").select("*").in("grave_id", ids).execute(),
      ])
    : [{ data: [] }, { data: [] }];

  return buildGravesOverview({
    persons: withGenerations(persons.data ?? [], links.data ?? []),
    graves: graves.data ?? [],
    events: events.data ?? [],
    tributes: tributes.data ?? [],
    links: links.data ?? [],
    cemeteries: cemeteries.data ?? [],
  });
}

/** The latest tributes at these graves, the newest first. */
export async function loadRecentVisits(familyId: string, graveIds: string[]): Promise<RecentVisit[]> {
  if (!graveIds.length) return [];
  const { data } = await getDb(familyId)
    .from("grave_tributes").select("id, grave_id, kind, name, created_at").in("grave_id", graveIds).order("created_at", { ascending: false }).limit(6).execute();
  return (data ?? []).map((row) => ({ id: row.id, graveId: row.grave_id, visitor: row.name ?? "", kind: row.kind, at: new Date(row.created_at).toISOString() }));
}

/** How many of the family are in each cemetery now. Nobody when Redis does not answer at once. */
export async function loadVisitorCounts(familyId: string, cemeteryIds: string[]): Promise<Record<string, number>> {
  if (!cemeteryIds.length) return {};
  const late = new Promise<Record<string, number>>((done) => setTimeout(done, 500, {}));
  return Promise.race([countVisitors(getRedis(), familyId, cemeteryIds).catch(() => ({})), late]);
}
