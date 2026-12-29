"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/db";
import type { DrawingChange } from "@/lib/graves/drawing";
import { summarizeCemetery } from "@/lib/graves/overview";
import { contribute, decide, decidersOf, dropPhoto, getSite, linkArea, mayManage, type SiteResult, valuesOf } from "@/lib/sites/server";
import type { SiteGraveValues, SiteValues } from "@/lib/sites/values";
import { getActiveFamilyId, getFamilyPermissions, getScopedDb } from "@/utils/auth/family-access";
import { getUser } from "@/utils/auth/queries";

const FORBIDDEN = { ok: false, error: "forbidden" } as const;
const FAILED = { ok: false, error: "failed" } as const;
const caller = async () => decidersOf((await getUser())?.id);

function refresh() {
  revalidatePath("/nghia-trang", "layout");
  revalidatePath("/dashboard/cemeteries", "layout");
  revalidatePath("/dashboard/cemetery-review");
}
const done = <T extends { ok: boolean }>(result: T) => {
  if (result.ok) refresh();
  return result;
};

/** A cemetery nobody has listed yet. */
export async function proposeSite(values: SiteValues): Promise<SiteResult<{ applied: boolean; siteId: string | null }>> {
  const who = await caller();
  return who ? done(await contribute(who, { kind: "site", siteId: null, values, familyId: await getActiveFamilyId() })) : FORBIDDEN;
}

export async function proposeDetails(siteId: string, values: SiteValues) {
  const who = await caller();
  return who ? done(await contribute(who, { kind: "details", siteId, values })) : FORBIDDEN;
}

/** Takes only what was changed, see lib/graves/drawing.ts. */
export async function proposeDrawing(siteId: string, change: DrawingChange) {
  const who = await caller();
  return who ? done(await contribute(who, { kind: "drawing", siteId, values: change })) : FORBIDDEN;
}

export async function proposeGrave(siteId: string, values: SiteGraveValues) {
  const who = await caller();
  return who ? done(await contribute(who, { kind: "grave", siteId, values })) : FORBIDDEN;
}

export async function decideProposal(id: string, approve: boolean, reason: string) {
  const who = await caller();
  return who ? done(await decide(who, id, approve, String(reason ?? ""))) : FORBIDDEN;
}

/** The area of a family the user may change. */
async function openArea(cemeteryId: string) {
  const db = await getScopedDb();
  const { data: area } = await db.from("cemeteries").select("*").eq("id", cemeteryId).maybeSingle();
  return area?.family_id && (await getFamilyPermissions(area.family_id)).canEdit ? { db, area } : null;
}

/** Says in which shared cemetery the area of the family lies; from then on its graves are public there. */
export async function linkToSite(cemeteryId: string, siteId: string | null): Promise<SiteResult> {
  const found = await openArea(cemeteryId);
  if (!found || (siteId && !(await getSite(siteId)))) return FORBIDDEN;
  try {
    await linkArea(found.db, found.area, siteId);
  } catch {
    return FAILED;
  }
  return done({ ok: true });
}

/** Lists the cemetery of the family for everyone. */
export async function shareCemetery(cemeteryId: string): Promise<SiteResult<{ applied: boolean; siteId: string | null }>> {
  const [who, found] = await Promise.all([caller(), openArea(cemeteryId)]);
  if (!who || !found) return FORBIDDEN;
  const area = summarizeCemetery(found.area);
  // Its tombs stay with the family; paths, gates and buildings belong to the place.
  const drawing = area.drawing.filter(({ kind }) => ["path", "gate", "building"].includes(kind));
  return done(await contribute(who, { kind: "site", siteId: null, values: valuesOf({ ...area, drawing }), familyId: found.area.family_id, cemeteryId }));
}

/** Gives the family an area in a shared cemetery, or finds the one it has. */
export async function takeSite(siteId: string): Promise<SiteResult<{ id: string }>> {
  const familyId = await getActiveFamilyId();
  const site = await getSite(siteId);
  if (!familyId || !site || !(await getFamilyPermissions(familyId)).canEdit) return FORBIDDEN;
  const db = getDb(familyId);
  const { data: own } = await db.from("cemeteries").select("id").eq("site_id", siteId).limit(1).execute();
  if (own?.[0]) return { ok: true, id: own[0].id };
  const { data: area, error } = await db
    .from("cemeteries")
    .insert({ family_id: familyId, name: site.name, address: site.address, kind: site.kind, gps_lat: site.lat, gps_lng: site.lng })
    .select("id, name, family_id")
    .single();
  if (error || !area) return FAILED;
  try {
    await linkArea(db, area, siteId);
  } catch {
    return FAILED;
  }
  return done({ ok: true, id: area.id });
}

/** Only the platform names who looks after a cemetery; an empty address leaves it without anyone. */
export async function setSiteManager(siteId: string, email: string): Promise<SiteResult> {
  const who = await caller();
  if (!who?.platform) return FORBIDDEN;
  const address = String(email ?? "").trim().toLowerCase();
  const { data: account } = address ? await getDb().from("auth_users").select("id").eq("email", address).maybeSingle() : { data: null };
  if (address && !account) return { ok: false, error: "gone" };
  const { error } = await getDb().from("cemetery_sites").update({ manager_user_id: account?.id ?? null }).eq("id", siteId).execute();
  return error ? FAILED : done({ ok: true });
}

/** Takes down a grave that was contributed. Those of families are changed in their tree. */
export async function removeSiteGrave(siteId: string, graveId: string): Promise<SiteResult> {
  const [who, site] = await Promise.all([caller(), getSite(siteId)]);
  if (!site || !(await mayManage(who, site, "grave"))) return FORBIDDEN;
  const { error } = await getDb().from("site_graves").delete().eq("id", graveId).eq("site_id", siteId).execute();
  return error ? FAILED : done({ ok: true });
}

/** Those who sent a photo may take it down, and who looks after the place. */
export async function removeSitePhoto(siteId: string, photoId: string): Promise<SiteResult> {
  const [who, site] = await Promise.all([caller(), getSite(siteId)]);
  if (!who || !site) return FORBIDDEN;
  const db = getDb();
  const { data: photo } = await db.from("site_photos").select("storage_path, created_by").eq("id", photoId).eq("site_id", siteId).maybeSingle();
  if (!photo) return { ok: false, error: "gone" };
  if (photo.created_by !== who.userId && !(await mayManage(who, site, "photo"))) return FORBIDDEN;
  const { error } = await db.from("site_photos").delete().eq("id", photoId).execute();
  if (error) return FAILED;
  await dropPhoto(photo.storage_path);
  return done({ ok: true });
}

const POSTS_A_DAY = 20;

export async function writePost(siteId: string, body: string): Promise<SiteResult> {
  const [who, site] = await Promise.all([caller(), getSite(siteId)]);
  const text = String(body ?? "").trim().slice(0, 2000);
  if (!who || !site) return FORBIDDEN;
  if (!text) return { ok: false, error: "name" };
  const db = getDb();
  const since = new Date(Date.now() - 86_400_000).toISOString();
  const { data: today } = await db.from("site_posts").select("id").eq("user_id", who.userId).gte("created_at", since).limit(POSTS_A_DAY).execute();
  if ((today ?? []).length >= POSTS_A_DAY) return { ok: false, error: "tooMany" };
  const { error } = await db.from("site_posts").insert({ site_id: siteId, user_id: who.userId, body: text }).execute();
  return error ? FAILED : done({ ok: true });
}

export async function deletePost(siteId: string, postId: string): Promise<SiteResult> {
  const [who, site] = await Promise.all([caller(), getSite(siteId)]);
  if (!who || !site) return FORBIDDEN;
  let query = getDb().from("site_posts").delete().eq("id", postId).eq("site_id", siteId);
  if (!(await mayManage(who, site, "grave"))) query = query.eq("user_id", who.userId);
  const { error } = await query.execute();
  return error ? FAILED : done({ ok: true });
}
