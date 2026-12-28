"use server";

import { revalidatePath } from "next/cache";
import { isoDay } from "@/lib/graves/overview";
import { isForTwo, isTombStyle } from "@/lib/graves/tomb";
import { getFamilyPermissions, getScopedDb } from "@/utils/auth/family-access";
import { getUser } from "@/utils/auth/queries";

type ActionResult = { ok: true } | { ok: false; error: "forbidden" | "failed" };

async function openGrave(graveId: string) {
  const user = await getUser();
  if (!user) return null;
  const db = await getScopedDb();
  const { data: grave } = await db.from("grave_records").select("id, family_id, person_id").eq("id", graveId).maybeSingle();
  if (!grave?.family_id) return null;
  return { db, grave, user, permissions: await getFamilyPermissions(grave.family_id) };
}

/** The name shown next to what the user did; empty when the profile has none. */
async function displayName(db: Awaited<ReturnType<typeof getScopedDb>>, userId: string): Promise<string> {
  const { data } = await db.from("profiles").select("full_name").eq("id", userId).maybeSingle();
  return (data?.full_name ?? "").trim().slice(0, 80);
}

function refresh(personId: string) {
  revalidatePath("/dashboard/graves", "layout");
  revalidatePath(`/dashboard/members/${personId}`);
}

/** Records that someone visited and cleaned the grave today. */
export async function recordGraveCare(graveId: string, notes = ""): Promise<ActionResult> {
  const found = await openGrave(graveId);
  if (!found?.permissions.canEdit) return { ok: false, error: "forbidden" };
  const { error } = await found.db
    .from("grave_events")
    .insert({
      grave_id: graveId,
      event_type: "cleaning",
      event_date: isoDay(new Date()),
      notes: notes.trim().slice(0, 500) || null,
      conducted_by: (await displayName(found.db, found.user.id)) || null,
    })
    .execute();
  if (error) return { ok: false, error: "failed" };
  refresh(found.grave.person_id);
  return { ok: true };
}

/** Lights incense at a grave of one's own family. */
export async function lightIncense(graveId: string): Promise<ActionResult> {
  const found = await openGrave(graveId);
  if (!found?.permissions.canView) return { ok: false, error: "forbidden" };
  const { error } = await found.db
    .from("grave_tributes")
    .insert({ grave_id: graveId, kind: "incense", name: await displayName(found.db, found.user.id), message: "" })
    .execute();
  if (error) return { ok: false, error: "failed" };
  refresh(found.grave.person_id);
  return { ok: true };
}

/** Chooses how the grave looks in 3D; null goes back to the look that follows from its status. */
export async function setTombStyle(graveId: string, style: string | null, partnerId: string | null): Promise<ActionResult> {
  const found = await openGrave(graveId);
  if (!found?.permissions.canEdit) return { ok: false, error: "forbidden" };
  if (style !== null && !isTombStyle(style)) return { ok: false, error: "failed" };
  const partner = style && isForTwo(style) ? partnerId : null;
  if (partner) {
    if (partner === found.grave.person_id) return { ok: false, error: "failed" };
    const { data: person } = await found.db
      .from("persons").select("id").eq("id", partner).eq("family_id", found.grave.family_id).maybeSingle();
    if (!person) return { ok: false, error: "failed" };
  }
  const { error } = await found.db
    .from("grave_records")
    .update({ tomb_style: style, partner_person_id: partner })
    .eq("id", graveId)
    .execute();
  if (error) return { ok: false, error: "failed" };
  refresh(found.grave.person_id);
  return { ok: true };
}
