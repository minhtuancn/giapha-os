"use server";

import { getDb } from "@/lib/db";
import { getUser as getAuthUser } from "@/utils/supabase/queries";
import { getStorage } from "@/lib/storage";
import { revalidatePath } from "next/cache";
import type { BurialType, GraveStatus, RemainsStatus, GraveEventType } from "@/types";

async function requireEditor() {
  const db = getDb();
  const user = await getAuthUser();
  if (!user) throw new Error("Unauthorized");

  const { data: profile } = await db
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (!profile || !["admin", "editor"].includes(profile.role)) {
    throw new Error("Forbidden: Editor or Admin role required");
  }
  return { db, user };
}

// ==========================================
// GRAVE RECORDS ACTIONS
// ==========================================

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
  const { db } = await requireEditor();

  // Auto-set grave_type based on person status
  if (!data.grave_type) {
    const { data: personData, error: personError } = await db.from("persons").select("is_deceased").eq("id", personId).single();
    if (personError || !personData) {
      data.grave_type = "standard"; // Default safe value
    } else {
      data.grave_type = personData.is_deceased ? "standard" : "prepared";
    }
  }

  const { error } = await db
    .from("grave_records")
    .upsert({ ...data, person_id: personId }, { onConflict: "person_id" })
    .execute();

  if (error) throw new Error(error);
  revalidatePath(`/dashboard/members/${personId}`);
}

export async function deleteGraveRecord(personId: string) {
  const { db } = await requireEditor();

  const { error } = await db
    .from("grave_records")
    .delete()
    .eq("person_id", personId)
    .execute();

  if (error) throw new Error(error);
  revalidatePath(`/dashboard/members/${personId}`);
}

export async function getGraveRecord(personId: string) {
  const db = getDb();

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
  const { db } = await requireEditor();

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
  const { db } = await requireEditor();

  const { error } = await db
    .from("grave_events")
    .update(data)
    .eq("id", eventId)
    .execute();

  if (error) throw new Error(error);
}

export async function deleteGraveEvent(eventId: string, personId: string) {
  const { db } = await requireEditor();

  const { error } = await db
    .from("grave_events")
    .delete()
    .eq("id", eventId)
    .execute();

  if (error) throw new Error(error);
  revalidatePath(`/dashboard/members/${personId}`);
}

export async function getGraveEvents(graveId: string) {
  const db = getDb();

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
  const { db, user } = await requireEditor();

  const { error } = await db
    .from("grave_photos")
    .insert({ ...data, grave_id: graveId, uploaded_by: user.id })
    .execute();

  if (error) throw new Error(error);
}

export async function deleteGravePhoto(photoId: string) {
  const { db } = await requireEditor();

  const { data: photo } = await db
    .from("grave_photos")
    .select("storage_path")
    .eq("id", photoId)
    .single();

  if (photo) {
    const storage = getStorage();
    await storage.delete("grave-photos", [photo.storage_path]);
  }

  const { error } = await db
    .from("grave_photos")
    .delete()
    .eq("id", photoId)
    .execute();

  if (error) throw new Error(error);
}

export async function getGravePhotos(graveId: string) {
  const db = getDb();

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
  const db = getDb();
  const { data } = await db
    .from("grave_records")
    .select("cemetery_name")
    .not("cemetery_name", "is", null)
    .order("cemetery_name")
    .execute();

  const names = [...new Set(data?.map((d) => d.cemetery_name).filter(Boolean))] as string[];
  return names;
}

// ==========================================
// CEMETERY MAP (all graves with GPS)
// ==========================================

export async function getAllGravesWithGPS() {
  const db = getDb();

  const { data, error } = await db
    .from("grave_records")
    .select(`
      id,
      person_id,
      grave_status,
      remains_status,
      cemetery_name,
      cemetery_address,
      gps_lat,
      gps_lng,
      public_memorial,
      is_prepared,
      persons (id, full_name, death_year)
    `)
    .not("gps_lat", "is", null)
    .not("gps_lng", "is", null)
    .execute();

  if (error) throw new Error(error);
  return data ?? [];
}
