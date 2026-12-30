import "server-only";
import { getStorage } from "@/lib/storage";
import { findStoredFile } from "@/lib/storage/stored-file";
import { getDb } from "@/lib/db";
import { readTombOptions } from "@/lib/graves/design";
import { type Drawing, isNothing, readChange, readShapes, TooManyShapes, withChange, withinLimit } from "@/lib/graves/drawing";
import { type Corner, readBoundary } from "@/lib/graves/plan";
import { automaticStyle, isTombStyle, sharedTombs, tombSize } from "@/lib/graves/tomb";
import { cemeteryKey } from "@/lib/graves/overview";
import { type Deciders, mayDecide } from "./rights";
import { type Proposal, type ProposalKind, type ProposalStatus, type PublicGrave, readSite, readSiteGrave, readSitePhoto, readSiteTomb, sameSite, type Site, type SiteDrawingValues, type SiteGraveValues, type SitePhoto, type SitePhotoValues, type SiteValues } from "./values";

// Shared cemeteries belong to no family, so everything here reads across families
// and picks out itself what may leave.

export interface SiteRow extends Site {
  managerId: string | null;
}

const unique = <T>(list: Array<T | null | undefined>) => [...new Set(list.filter((value): value is T => value != null))];

function siteOf(row: Record<string, any>): SiteRow {
  return {
    id: row.id,
    name: row.name,
    address: row.address,
    kind: row.kind,
    description: row.description,
    lat: row.gps_lat,
    lng: row.gps_lng,
    boundary: readBoundary(row.boundary),
    drawing: readShapes(row.drawing),
    managerId: row.manager_user_id,
  };
}

export const siteColumns = ({ lat, lng, ...values }: SiteValues) => ({ ...values, gps_lat: lat, gps_lng: lng });

export const valuesOf = ({ name, address, kind, description, lat, lng, boundary, drawing }: SiteValues): SiteValues => ({ name, address, kind, description, lat, lng, boundary, drawing });

const drawnOn = ({ boundary, drawing }: SiteValues): Drawing => ({ boundary, shapes: drawing });

export async function getSite(id: string): Promise<SiteRow | null> {
  const { data } = await getDb().from("cemetery_sites").select("*").eq("id", id).maybeSingle();
  return data ? siteOf(data) : null;
}

export async function getSites(): Promise<SiteRow[]> {
  const { data, error } = await getDb().from("cemetery_sites").select("*").order("name").execute();
  if (error) throw new Error("The cemeteries cannot be read");
  return (data ?? []).map(siteOf);
}

/** The areas families have in these cemeteries. */
async function areasOf(siteIds: string[]) {
  if (!siteIds.length) return [];
  const { data } = await getDb().from("cemeteries").select("id, name, family_id, site_id").in("site_id", siteIds).execute();
  return (data ?? []) as Array<{ id: string; name: string; family_id: string | null; site_id: string }>;
}

/** How many graves are known in each cemetery. */
export async function countGraves(siteIds: string[]): Promise<Record<string, number>> {
  if (!siteIds.length) return {};
  const areas = await areasOf(siteIds);
  const siteOfArea = new Map(areas.map(({ id, site_id }) => [id, site_id]));
  const [own, added] = await Promise.all([
    areas.length ? getDb().from("grave_records").select("cemetery_id").in("cemetery_id", [...siteOfArea.keys()]).neq("grave_status", "no_grave").execute() : { data: [] },
    getDb().from("site_graves").select("site_id").in("site_id", siteIds).execute(),
  ]);
  const counts: Record<string, number> = {};
  for (const id of [...(own.data ?? []).map((row: any) => siteOfArea.get(row.cemetery_id)!), ...(added.data ?? []).map((row: any) => row.site_id)]) counts[id] = (counts[id] ?? 0) + 1;
  return counts;
}

/** Every grave of a cemetery as anyone may see it: no contacts, notes of the family or names of the living. */
export async function getPublicGraves(siteId: string): Promise<PublicGrave[]> {
  const db = getDb();
  const areas = await areasOf([siteId]);
  const [{ data: records }, { data: added }, { data: families }] = await Promise.all([
    areas.length
      ? db.from("grave_records").select("id, person_id, partner_person_id, family_id, gps_lat, gps_lng, facing, grave_status, tomb_style, tomb_options, public_memorial").in("cemetery_id", areas.map(({ id }) => id)).neq("grave_status", "no_grave").execute()
      : { data: [] },
    db.from("site_graves").select("*").eq("site_id", siteId).execute(),
    areas.length ? db.from("families").select("id, name").in("id", unique(areas.map(({ family_id }) => family_id))).execute() : { data: [] },
  ]);
  const rows = (records ?? []) as any[];
  const withRecord = new Set(rows.map((row) => row.person_id));
  const personIds = unique(rows.flatMap((row) => [row.person_id, row.partner_person_id]));
  const { data: persons } = personIds.length ? await db.from("persons").select("id, full_name, gender, birth_year, death_year, is_deceased").in("id", personIds).execute() : { data: [] };
  const people = new Map<string, any>((persons ?? []).map((person: any) => [person.id, person]));
  const familyById = new Map<string, { id: string; name: string }>((families ?? []).map((family: any) => [family.id, { id: family.id, name: family.name }]));

  const styleOf = (row: any) => (isTombStyle(row.tomb_style) ? row.tomb_style : automaticStyle(row.grave_status));
  // A couple with a record each lies in one tomb.
  const hosts = sharedTombs(rows.map((row) => ({ id: row.id, personId: row.person_id, style: styleOf(row), partner: row.partner_person_id ? { personId: row.partner_person_id } : null })));

  const graves = rows.flatMap((row): PublicGrave[] => {
    const style = styleOf(row);
    // Who rests beside in a tomb for two is only on this record, unless they have one too.
    const options = readTombOptions(row.tomb_options);
    const { width, length } = tombSize({ style, roof: false, options });
    const beside = row.partner_person_id && !withRecord.has(row.partner_person_id) ? people.get(row.partner_person_id) : null;
    return [people.get(row.person_id), beside?.is_deceased ? beside : null].flatMap((person, index) =>
      person
        ? [
            {
              id: index ? `${row.id}-2` : row.id,
              name: person.is_deceased ? person.full_name : null,
              birthYear: person.is_deceased ? person.birth_year : null,
              deathYear: person.is_deceased ? person.death_year : null,
              lat: row.gps_lat,
              lng: row.gps_lng,
              note: "",
              // A couple lies in one tomb, which is drawn once.
              tomb: row.facing === null || index || hosts.get(row.id) !== row.id ? null : { width, length, facing: row.facing },
              stone: { style, options, partnerOnLeft: person.gender !== "female" },
              liesWith: index ? row.id : hosts.get(row.id) !== row.id ? hosts.get(row.id)! : null,
              family: familyById.get(row.family_id) ?? null,
              memorial: row.public_memorial && person.is_deceased && !index ? person.id : null,
            },
          ]
        : [],
    );
  });
  const others = ((added ?? []) as any[]).map((row): PublicGrave => {
    const { width, length, facing, double } = readSiteTomb(row.tomb);
    return {
      id: row.id, name: row.name, birthYear: row.birth_year, deathYear: row.death_year, lat: row.gps_lat, lng: row.gps_lng, note: row.note,
      tomb: facing === null ? null : { width, length, facing }, stone: { style: double ? "double_shared" : "slab", options: { ...readTombOptions(null), width, length }, partnerOnLeft: true }, liesWith: null, family: null, memorial: null,
    };
  });
  return [...graves, ...others].sort((a, b) => Number(a.name === null) - Number(b.name === null) || (a.name ?? "").localeCompare(b.name ?? "", "vi"));
}

export interface PublicArea {
  id: string;
  familyId: string;
  family: string;
  boundary: Corner[];
}

/** Where the families have their own parts, by their boundary. */
export async function getPublicAreas(siteId: string): Promise<PublicArea[]> {
  const db = getDb();
  const { data: areas } = await db.from("cemeteries").select("id, family_id, boundary").eq("site_id", siteId).execute();
  const drawn = ((areas ?? []) as any[]).map((row) => ({ id: row.id as string, familyId: row.family_id as string | null, boundary: readBoundary(row.boundary) })).filter(({ boundary, familyId }) => familyId && boundary.length >= 3);
  if (!drawn.length) return [];
  const { data: families } = await db.from("families").select("id, name").in("id", unique(drawn.map(({ familyId }) => familyId))).execute();
  const names = new Map((families ?? []).map((family: any) => [family.id, family.name as string]));
  return drawn.map(({ id, familyId, boundary }) => ({ id, familyId: familyId!, family: names.get(familyId!) ?? "", boundary }));
}

/** Null for someone without a working account. */
export async function decidersOf(userId: string | undefined): Promise<Deciders | null> {
  if (!userId) return null;
  const db = getDb();
  const [{ data: profile }, { data: memberships }] = await Promise.all([
    db.from("profiles").select("role, is_active").eq("id", userId).maybeSingle(),
    db.from("family_members").select("family_id, role").eq("user_id", userId).execute(),
  ]);
  if (!profile?.is_active) return null;
  return {
    userId,
    platform: profile.role === "admin" || profile.role === "super_admin",
    families: new Set((memberships ?? []).filter(({ role }: any) => role === "owner" || role === "admin").map(({ family_id }: any) => family_id)),
  };
}

async function deciding(sites: SiteRow[]) {
  const areas = await areasOf(sites.map(({ id }) => id));
  return new Map(sites.map(({ id, managerId }) => [id, { managerId, familyIds: unique(areas.filter(({ site_id }) => site_id === id).map(({ family_id }) => family_id)) }]));
}

export async function mayManage(who: Deciders | null, site: SiteRow, kind: ProposalKind): Promise<boolean> {
  return who ? mayDecide(who, { kind, site: (await deciding([site])).get(site.id) }) : false;
}

async function namesOf(userIds: string[]): Promise<Map<string, string>> {
  if (!userIds.length) return new Map();
  const { data } = await getDb().from("profiles").select("id, full_name").in("id", userIds).execute();
  return new Map((data ?? []).map((row: any) => [row.id, row.full_name ?? ""]));
}

/** The cemeteries and families whose contributions may be the user's to decide. */
async function placesOf(who: Deciders) {
  const db = getDb();
  const familyIds = [...who.families];
  const [{ data: managed }, { data: areas }] = await Promise.all([
    db.from("cemetery_sites").select("id").eq("manager_user_id", who.userId).execute(),
    familyIds.length ? db.from("cemeteries").select("site_id").in("family_id", familyIds).not("site_id", "is", null).execute() : { data: [] },
  ]);
  return { familyIds, siteIds: unique<string>([...(managed ?? []).map(({ id }: any) => id), ...(areas ?? []).map(({ site_id }: any) => site_id)]) };
}

/** What the user has sent in, what waits for their decision, and what was decided where they decide. */
export async function getProposals(who: Deciders): Promise<{ waiting: Proposal[]; mine: Proposal[]; decided: Proposal[] }> {
  const db = getDb();
  // Only what may be theirs is read, or a long queue elsewhere would hide it.
  const mine = await placesOf(who);
  const read = async (query: (part: ReturnType<typeof proposals>) => ReturnType<typeof proposals>) => {
    const parts = who.platform
      ? [proposals()]
      : [...(mine.siteIds.length ? [proposals().in("site_id", mine.siteIds)] : []), ...(mine.familyIds.length ? [proposals().in("family_id", mine.familyIds)] : [])];
    const found = await Promise.all(parts.map((part) => query(part).execute()));
    return [...new Map(found.flatMap(({ data }) => (data ?? []) as any[]).map((row) => [row.id, row])).values()];
  };
  const proposals = () => db.from("site_proposals").select("*");
  const [open, closed, { data: own }] = await Promise.all([
    read((part) => part.eq("status", "pending").order("created_at").limit(500)),
    read((part) => part.neq("status", "pending").order("decided_at", { ascending: false }).limit(200)),
    db.from("site_proposals").select("*").eq("user_id", who.userId).order("created_at", { ascending: false }).limit(50).execute(),
  ]);
  const rows = [...open, ...closed, ...(own ?? [])] as any[];
  const siteIds = unique<string>(rows.map((row) => row.site_id));
  const { data: siteRows } = siteIds.length ? await db.from("cemetery_sites").select("*").in("id", siteIds).execute() : { data: [] };
  const sites = ((siteRows ?? []) as any[]).map(siteOf);
  const [about, names] = await Promise.all([deciding(sites), namesOf(unique<string>(rows.map((row) => row.user_id)))]);
  const siteById = new Map(sites.map((site) => [site.id, site]));
  const toProposal = (row: any): Proposal => {
    const site = row.site_id ? siteById.get(row.site_id) : undefined;
    return {
      id: row.id,
      kind: row.kind,
      site: site ? { id: site.id, name: site.name } : null,
      values: row.values,
      before: row.kind === "details" && row.status === "pending" && site ? valuesOf(site) : null,
      drawn: row.kind === "drawing" && site ? drawnOn(site) : null,
      by: names.get(row.user_id) ?? "",
      at: new Date(row.created_at).toISOString(),
      status: row.status as ProposalStatus,
      reason: row.reason,
    };
  };
  const allowed = (row: any) => mayDecide(who, { kind: row.kind, familyId: row.family_id, site: about.get(row.site_id) });
  return {
    waiting: open.filter(allowed).map(toProposal),
    mine: (own ?? []).map(toProposal),
    decided: closed.filter((row: any) => row.user_id !== who.userId && allowed(row)).slice(0, 50).map(toProposal),
  };
}

export type SiteFailure = "forbidden" | "name" | "duplicate" | "full" | "nothing" | "tooMany" | "gone" | "failed";
export type SiteResult<T = object> = ({ ok: true } & T) | { ok: false; error: SiteFailure };
const refuse = (error: SiteFailure) => ({ ok: false, error }) as const;

/** Nobody may bury the people who decide in work. */
const MOST_WAITING = 30;

/** The bell shows these in the language of the reader, by the type; the text is for whoever reads the table. */
const TOLD = { waiting: "Có đóng góp về nghĩa trang cần duyệt", approved: "Đóng góp về nghĩa trang đã được duyệt", rejected: "Đóng góp về nghĩa trang chưa được duyệt" };

/** Tells people inside the app; the contribution counts even when this fails. */
async function tell(userIds: string[], about: keyof typeof TOLD, body: string) {
  if (!userIds.length) return;
  await getDb().from("notifications").insert(userIds.map((user_id) => ({ user_id, title: TOLD[about], body, type: `cemetery_${about}`, link: "/dashboard/cemetery-review" }))).execute();
}

async function whoDecides(kind: ProposalKind, site: SiteRow | null, familyId: string | null): Promise<string[]> {
  const db = getDb();
  const about = site ? (await deciding([site])).get(site.id)! : null;
  const familyIds = kind === "site" ? unique([familyId]) : (kind === "details" || kind === "drawing") && about?.managerId ? [] : (about?.familyIds ?? []);
  const [{ data: admins }, { data: platform }] = await Promise.all([
    familyIds.length ? db.from("family_members").select("user_id").in("family_id", familyIds).in("role", ["owner", "admin"]).execute() : { data: [] },
    db.from("profiles").select("id").in("role", ["admin", "super_admin"]).eq("is_active", true).execute(),
  ]);
  return unique([about?.managerId, ...(admins ?? []).map((row: any) => row.user_id), ...(platform ?? []).map((row: any) => row.id)]);
}

/** Links the area of a family to a shared cemetery, together with the graves that only carry its name. */
export async function linkArea(db: ReturnType<typeof getDb>, area: { id: string; name: string; family_id: string }, siteId: string | null) {
  const { data: loose } = await db.from("grave_records").select("id, cemetery_name").eq("family_id", area.family_id).is("cemetery_id", null).not("cemetery_name", "is", null).execute();
  const ids = (loose ?? []).filter((grave: any) => cemeteryKey(grave.cemetery_name) === cemeteryKey(area.name)).map(({ id }: any) => id);
  const linked = await db.from("cemeteries").update({ site_id: siteId }).eq("id", area.id).execute();
  if (linked.error) throw new Error("not linked");
  if (siteId && ids.length) await db.from("grave_records").update({ cemetery_id: area.id }).in("id", ids).execute();
}

type Tx = Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0];

const must = async (query: PromiseLike<{ error?: unknown }>) => {
  if ((await query).error) throw new Error("not saved");
};

/** Puts an approved contribution in place; its id becomes that of the new row. */
async function apply(
  tx: Tx,
  row: { id: string; kind: ProposalKind; site_id: string | null; values: unknown; user_id: string; family_id: string | null; cemetery_id: string | null }, managerId: string | null): Promise<string> {
  let siteId = row.site_id;
  if (row.kind === "grave") {
    const grave = readSiteGrave(row.values)!;
    await must(
      tx.from("site_graves").insert({ id: row.id, site_id: siteId, name: grave.name, birth_year: grave.birthYear, death_year: grave.deathYear, gps_lat: grave.lat, gps_lng: grave.lng, note: grave.note, tomb: grave.tomb, created_by: row.user_id }).execute(),
    );
  } else if (row.kind === "photo") {
    const { url, panorama, caption, lat, lng, takenOn, graveId } = readSitePhoto(row.values)!;
    await must(
      tx.from("site_photos").insert({ id: row.id, site_id: siteId, storage_path: url, is_panorama: panorama, caption, gps_lat: lat, gps_lng: lng, taken_on: takenOn, grave_id: graveId, created_by: row.user_id }).execute(),
    );
  } else if (row.kind === "drawing") {
    // On what is there now: others may have drawn while this waited, or save at
    // this moment, so the row is taken before it is read.
    await must(tx.from("cemetery_sites").update({ updated_at: new Date().toISOString() }).eq("id", siteId).execute());
    const { data: site } = await tx.from("cemetery_sites").select("*").eq("id", siteId).single();
    const { boundary, shapes } = withinLimit(withChange(drawnOn(siteOf(site)), readChange(row.values)));
    await must(tx.from("cemetery_sites").update({ boundary, drawing: shapes, updated_at: new Date().toISOString() }).eq("id", siteId).execute());
  } else {
    const values = siteColumns(readSite(row.values)!);
    if (row.kind === "details") {
      // What is drawn has contributions of its own.
      const { boundary: _boundary, drawing: _drawing, ...written } = values;
      await must(tx.from("cemetery_sites").update({ ...written, updated_at: new Date().toISOString() }).eq("id", siteId).execute());
      return siteId!;
    }
    siteId = row.id;
    await must(tx.from("cemetery_sites").insert({ id: row.id, ...values, manager_user_id: managerId, created_by: row.user_id }).execute());
    if (row.cemetery_id && row.family_id) {
      const { data: area } = await tx.from("cemeteries").select("id, name, family_id").eq("id", row.cemetery_id).eq("family_id", row.family_id).maybeSingle();
      if (area) await linkArea(tx as ReturnType<typeof getDb>, area, siteId);
    }
  }
  return siteId!;
}

/** Takes a contribution. From someone who decides about it, it counts at once. */
export async function contribute(
  who: Deciders,
  input: { kind: ProposalKind; siteId: string | null; values: unknown; familyId?: string | null; cemeteryId?: string | null },
): Promise<SiteResult<{ applied: boolean; siteId: string | null; id: string }>> {
  const db = getDb();
  const values: SiteValues | SiteGraveValues | SiteDrawingValues | SitePhotoValues | null =
    input.kind === "grave" ? readSiteGrave(input.values) : input.kind === "photo" ? readSitePhoto(input.values) : input.kind === "drawing" ? readChange(input.values) : readSite(input.values);
  if (input.kind === "drawing" && isNothing(values as SiteDrawingValues)) return refuse("nothing");
  if (!values) return refuse("name");
  const site = input.kind === "site" ? null : input.siteId ? await getSite(input.siteId) : null;
  if (input.kind !== "site" && !site) return refuse("gone");
  if ((input.kind === "site" || input.kind === "details") && (await getSites()).some((other) => other.id !== site?.id && sameSite(other, values as SiteValues))) return refuse("duplicate");

  const familyId = input.kind === "site" ? (input.familyId ?? null) : null;
  const decides = site ? await mayManage(who, site, input.kind) : mayDecide(who, { kind: "site", familyId });
  if (!decides) {
    const { data: waiting } = await db.from("site_proposals").select("id").eq("user_id", who.userId).eq("status", "pending").limit(MOST_WAITING).execute();
    if ((waiting ?? []).length >= MOST_WAITING) return refuse("tooMany");
  }
  const { data: row, error } = await db
    .from("site_proposals")
    .insert({ site_id: site?.id ?? null, kind: input.kind, values, user_id: who.userId, family_id: familyId, cemetery_id: familyId ? (input.cemeteryId ?? null) : null })
    .select("*")
    .single();
  if (error || !row) return refuse("failed");
  if (decides) {
    const done = await decide(who, row.id, true, "");
    if (done.ok) return { ok: true, applied: true, siteId: done.siteId, id: row.id };
    // The sender is told and still has it; it must not wait for a decision as well.
    await db.from("site_proposals").delete().eq("id", row.id).eq("status", "pending").execute();
    return done;
  }
  await tell(await whoDecides(input.kind, site, familyId), "waiting", [values.name, site?.name].filter(Boolean).join(", "));
  return { ok: true, applied: false, siteId: null, id: row.id };
}

export async function decide(who: Deciders, id: string, approve: boolean, reason: string): Promise<SiteResult<{ siteId: string | null }>> {
  const db = getDb();
  const { data: row } = await db.from("site_proposals").select("*").eq("id", id).maybeSingle();
  if (!row || row.status !== "pending") return refuse("gone");
  const site = row.site_id ? await getSite(row.site_id) : null;
  if (row.kind !== "site" && !site) return refuse("gone");
  if (!(site ? await mayManage(who, site, row.kind) : mayDecide(who, { kind: "site", familyId: row.family_id }))) return refuse("forbidden");

  // Someone else may have added the same cemetery while this one waited.
  if (approve && row.kind === "site" && (await getSites()).some((other) => sameSite(other, row.values))) return refuse("duplicate");
  let siteId: string | null = row.site_id;
  try {
    // Both at once: of two people deciding together one is told that it is gone.
    const taken = await db.transaction(async (tx) => {
      const { count, error } = await tx
        .from("site_proposals")
        .update({ status: approve ? "approved" : "rejected", reason: reason.trim().slice(0, 500), decided_by: who.userId, decided_at: new Date().toISOString() })
        .in("id", [id])
        .eq("status", "pending")
        .execute();
      if (error) throw new Error("not decided");
      if (!count) return false;
      if (approve) {
        // The family that knows the place looks after it; the platform does not.
        siteId = await apply(tx, row, who.platform ? null : who.userId);
        await must(tx.from("site_proposals").update({ site_id: siteId }).eq("id", id).execute());
      }
      return true;
    });
    if (!taken) return refuse("gone");
  } catch (error) {
    return refuse(error instanceof TooManyShapes ? "full" : "failed");
  }
  if (!approve && row.kind === "photo") await dropPhoto(row.values.url);
  if (row.user_id !== who.userId) {
    await tell([row.user_id], approve ? "approved" : "rejected", [row.values.name ?? site?.name, reason.trim()].filter(Boolean).join(": "));
  }
  return { ok: true, siteId };
}

/** Takes the file of a photo away for good. */
export async function dropPhoto(url: string): Promise<void> {
  const storage = getStorage();
  const file = findStoredFile(storage, url);
  if (file) await storage.delete(file.bucket, [file.path]);
}

/** Newest first. `graves` are those everyone may see: a tomb that is no longer among them is not named by its photo either. */
export async function getSitePhotos(siteId: string, graves: PublicGrave[], userId?: string): Promise<SitePhoto[]> {
  const { data } = await getDb().from("site_photos").select("*").eq("site_id", siteId).order("created_at", { ascending: false }).limit(500).execute();
  const known = new Set(graves.map(({ id }) => id));
  return ((data ?? []) as any[]).map((row) => ({
    id: row.id,
    url: row.storage_path,
    panorama: row.is_panorama,
    caption: row.caption,
    lat: row.gps_lat,
    lng: row.gps_lng,
    takenOn: row.taken_on ? new Date(row.taken_on).toISOString().slice(0, 10) : null,
    graveId: known.has(row.grave_id) ? row.grave_id : null,
    mine: userId !== undefined && row.created_by === userId,
  }));
}

export interface SitePost {
  id: string;
  by: string;
  body: string;
  at: string;
  mine: boolean;
}

export async function getPosts(siteId: string, userId?: string): Promise<SitePost[]> {
  const { data } = await getDb().from("site_posts").select("*").eq("site_id", siteId).order("created_at", { ascending: false }).limit(50).execute();
  const rows = (data ?? []) as any[];
  const names = await namesOf(unique<string>(rows.map((row) => row.user_id)));
  return rows.map((row) => ({ id: row.id, by: names.get(row.user_id) ?? "", body: row.body, at: new Date(row.created_at).toISOString(), mine: row.user_id === userId }));
}

