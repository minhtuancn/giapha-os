"use server";

import { getActiveFamilyDb, getFamilyPermissions, getPersonPermissions, getScopedDb } from "@/utils/auth/family-access";
import { getUser as getAuthUser } from "@/utils/auth/queries";
import { cemeteryKey } from "@/lib/graves/overview";
import { getSites } from "@/lib/sites/server";
import { getStorage } from "@/lib/storage";
import { storedPath } from "@/lib/storage/stored-file";
import { revalidatePath } from "next/cache";
import type { BurialType, GraveStatus, RemainsStatus, GraveEventType } from "@/types";

/** Requires edit rights in the family that owns the person. */
async function requirePersonEditor(personId: string) {
  const user = await getAuthUser();
  if (!user) throw new Error("Unauthorized");
  const { canEdit } = await getPersonPermissions(personId);
  if (!canEdit) throw new Error("Forbidden: Editor or Admin role required");
  return { db: await getScopedDb(), user };
}

/** Requires edit rights in the family that owns the grave. */
async function requireGraveEditor(graveId: string | null | undefined) {
  const user = await getAuthUser();
  if (!user) throw new Error("Unauthorized");
  const db = await getScopedDb();
  const { data: grave } = graveId
    ? await db.from("grave_records").select("family_id").eq("id", graveId).maybeSingle()
    : { data: null };
  if (!grave?.family_id || !(await getFamilyPermissions(grave.family_id)).canEdit) {
    throw new Error("Forbidden: Editor or Admin role required");
  }
  return { db, user };
}

/** The grave a child row (event, photo) belongs to, if the caller can see it. */
async function findGraveId(table: "grave_events" | "grave_photos", id: string) {
  const { data } = await (await getScopedDb())
    .from(table)
    .select("grave_id")
    .eq("id", id)
    .maybeSingle();
  return data?.grave_id as string | undefined;
}

// ==========================================
// GRAVE RECORDS ACTIONS
// ==========================================

/** An area for the family in the shared cemetery of this name; null when there is none, or more than one. */
async function areaInShared(db: Awaited<ReturnType<typeof getScopedDb>>, familyId: string, name: string): Promise<string | null> {
  const [site, ...others] = (await getSites()).filter((other) => cemeteryKey(other.name) === cemeteryKey(name));
  if (!site || others.length) return null;
  const { data } = await db
    .from("cemeteries")
    .insert({ family_id: familyId, site_id: site.id, name: site.name, address: site.address, kind: site.kind, gps_lat: site.lat, gps_lng: site.lng })
    .select("id")
    .single();
  return data?.id ?? null;
}

/** Follows the name typed on the grave to a managed cemetery; in another one it has no plot yet. */
async function linkToCemetery(db: Awaited<ReturnType<typeof getScopedDb>>, personId: string, familyId: string | undefined, name: string | null | undefined) {
  if (name === undefined || !familyId) return {};
  const [{ data: cemeteries }, { data: before }] = await Promise.all([
    db.from("cemeteries").select("id, name").eq("family_id", familyId).execute(),
    db.from("grave_records").select("cemetery_id").eq("person_id", personId).maybeSingle(),
  ]);
  const cemetery_id: string | null = (name && (cemeteries?.find((cemetery) => cemeteryKey(cemetery.name) === cemeteryKey(name))?.id ?? (await areaInShared(db, familyId, name)))) || null;
  return before && before.cemetery_id === cemetery_id ? { cemetery_id } : { cemetery_id, plot_row: null, plot_column: null };
}

export async function upsertGraveRecord(personId: string, data: {
  burial_type?: BurialType | null;
  grave_status?: GraveStatus;
  remains_status?: RemainsStatus;
  grave_type?: string | null;
  cemetery_name?: string | null;
  cemetery_address?: string | null;
  gps_lat?: number | null;
  gps_lng?: number | null;
  cause_of_death?: string | null;
  epitaph?: string | null;
  caretaker_person_id?: string | null;
  branch_head_person_id?: string | null;
  public_memorial?: boolean;
  is_prepared?: boolean;
}) {
  const { db } = await requirePersonEditor(personId);

  // Auto-set grave_type based on person status
  if (!data.grave_type) {
    const { data: personData, error: personError } = await db.from("persons").select("is_deceased").eq("id", personId).single();
    if (personError || !personData) {
      data.grave_type = "standard"; // Default safe value
    } else {
      data.grave_type = personData.is_deceased ? "standard" : "prepared";
    }
  }

  const { data: owner } = await db.from("persons").select("family_id").eq("id", personId).single();
  const link = await linkToCemetery(db, personId, owner?.family_id, data.cemetery_name);
  const { error } = await db
    .from("grave_records")
    .upsert(
      { ...data, ...link, person_id: personId, family_id: owner?.family_id },
      { onConflict: "person_id" },
    )
    .execute();

  if (error) throw new Error(error);
  revalidatePath(`/dashboard/members/${personId}`);
  revalidatePath("/dashboard/graves", "layout");
}

export async function deleteGraveRecord(personId: string) {
  const { db } = await requirePersonEditor(personId);

  const { error } = await db
    .from("grave_records")
    .delete()
    .eq("person_id", personId)
    .execute();

  if (error) throw new Error(error);
  revalidatePath(`/dashboard/members/${personId}`);
  revalidatePath("/dashboard/graves", "layout");
}

export async function getGraveRecord(personId: string) {
  const db = await getScopedDb();

  const { data, error } = await db
    .from("grave_records")
    .select("*")
    .eq("person_id", personId)
    .maybeSingle();

  if (error) throw new Error(error);
  return data;
}

// ==========================================
// GRAVE EVENTS ACTIONS
// ==========================================

export async function addGraveEvent(graveId: string, data: {
  event_type: GraveEventType;
  event_date?: string | null;
  event_lunar_day?: number | null;
  event_lunar_month?: number | null;
  event_lunar_year?: number | null;
  event_lunar_is_leap?: boolean;
  notes?: string | null;
  conducted_by?: string | null;
}) {
  const { db } = await requireGraveEditor(graveId);

  const { error } = await db
    .from("grave_events")
    .insert({ ...data, grave_id: graveId })
    .execute();

  if (error) throw new Error(error);
}

export async function updateGraveEvent(eventId: string, data: {
  event_type?: GraveEventType;
  event_date?: string | null;
  event_lunar_day?: number | null;
  event_lunar_month?: number | null;
  event_lunar_year?: number | null;
  event_lunar_is_leap?: boolean;
  notes?: string | null;
  conducted_by?: string | null;
}) {
  const { db } = await requireGraveEditor(await findGraveId("grave_events", eventId));

  const { error } = await db
    .from("grave_events")
    .update(data)
    .eq("id", eventId)
    .execute();

  if (error) throw new Error(error);
}

export async function deleteGraveEvent(eventId: string, personId: string) {
  const { db } = await requireGraveEditor(await findGraveId("grave_events", eventId));

  const { error } = await db
    .from("grave_events")
    .delete()
    .eq("id", eventId)
    .execute();

  if (error) throw new Error(error);
  revalidatePath(`/dashboard/members/${personId}`);
  revalidatePath("/dashboard/graves", "layout");
}

export async function getGraveEvents(graveId: string) {
  const db = await getScopedDb();

  const { data, error } = await db
    .from("grave_events")
    .select("*")
    .eq("grave_id", graveId)
    .order("event_date", { ascending: true, nullsFirst: false })
    .execute();

  if (error) throw new Error(error);
  return data ?? [];
}

// ==========================================
// GRAVE PHOTOS ACTIONS
// ==========================================

export async function addGravePhoto(graveId: string, data: {
  storage_path: string;
  caption?: string | null;
  photo_tag?: string | null;
  is_panorama?: boolean;
}) {
  const { db, user } = await requireGraveEditor(graveId);

  const { error } = await db
    .from("grave_photos")
    .insert({ ...data, grave_id: graveId, uploaded_by: user.id })
    .execute();

  if (error) throw new Error(error);
}

export async function deleteGravePhoto(photoId: string) {
  const { db } = await requireGraveEditor(await findGraveId("grave_photos", photoId));

  const { data: photo } = await db
    .from("grave_photos")
    .select("storage_path")
    .eq("id", photoId)
    .single();

  if (photo) {
    const storage = getStorage();
    await storage.delete("grave-photos", [storedPath(storage, photo.storage_path)]);
  }

  const { error } = await db
    .from("grave_photos")
    .delete()
    .eq("id", photoId)
    .execute();

  if (error) throw new Error(error);
}

export async function getGravePhotos(graveId: string) {
  const db = await getScopedDb();

  const { data, error } = await db
    .from("grave_photos")
    .select("*")
    .eq("grave_id", graveId)
    .order("created_at", { ascending: true })
    .execute();

  if (error) throw new Error(error);
  return data ?? [];
}

// ==========================================
// DISTINCT CEMETERY NAMES (for autocomplete)
// ==========================================

export async function getDistinctCemeteryNames(): Promise<string[]> {
  const db = await getActiveFamilyDb();
  const [graves, cemeteries, shared] = await Promise.all([
    db.from("grave_records").select("cemetery_name").not("cemetery_name", "is", null).execute(),
    db.from("cemeteries").select("name").execute(),
    getSites(),
  ]);
  const names = [...shared.map(({ name }) => name), ...(cemeteries.data ?? []).map(({ name }) => name), ...(graves.data ?? []).map((grave) => grave.cemetery_name)] as string[];
  return [...new Map(names.filter(Boolean).reverse().map((name) => [cemeteryKey(name), name])).values()].sort((a, b) => a.localeCompare(b, "vi"));
}
