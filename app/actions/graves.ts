"use server";

import { revalidatePath } from "next/cache";
import { loadGravesOverview } from "@/lib/graves/load";
import { isoDay } from "@/lib/graves/overview";
import { fits, occupiedPlots, planTombs } from "@/lib/graves/plan";
import { isFaith, isForTwo, isTombStyle, type TombOptions } from "@/lib/graves/tomb";
import { readTombOptions } from "@/lib/graves/design";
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

export interface TombDesign {
  /** null: whatever fits the status of the grave. */
  style: string | null;
  partnerId: string | null;
  /** null: the religion of the person. */
  faith: string | null;
  portrait: boolean;
  /** Left as they are when missing. */
  options?: TombOptions;
}

/** How the grave looks in 3D: design, who rests beside, the sign and the photo on the stone. */
export async function setTombDesign(graveId: string, { style, partnerId, faith, portrait, options }: TombDesign): Promise<ActionResult> {
  const found = await openGrave(graveId);
  if (!found?.permissions.canEdit) return { ok: false, error: "forbidden" };
  if ((style !== null && !isTombStyle(style)) || (faith !== null && !isFaith(faith))) return { ok: false, error: "failed" };
  const partner = style && isForTwo(style) ? partnerId : null;
  if (partner) {
    if (partner === found.grave.person_id) return { ok: false, error: "failed" };
    const { data: person } = await found.db
      .from("persons").select("id").eq("id", partner).eq("family_id", found.grave.family_id).maybeSingle();
    if (!person) return { ok: false, error: "failed" };
  }
  const { error } = await found.db
    .from("grave_records")
    .update({ tomb_style: style, partner_person_id: partner, tomb_faith: faith, tomb_portrait: portrait !== false, ...(options && { tomb_options: { ...readTombOptions(options) } }) })
    .eq("id", graveId)
    .execute();
  if (error) return { ok: false, error: "failed" };
  await leavePlotIfTooSmall(found.db, graveId, found.grave.family_id);
  refresh(found.grave.person_id);
  return { ok: true };
}

/** A tomb that became wider may no longer fit between its neighbours; it then waits for a new place. */
async function leavePlotIfTooSmall(db: Awaited<ReturnType<typeof getScopedDb>>, graveId: string, familyId: string) {
  const { graves, cemeteries } = await loadGravesOverview([familyId]);
  const cemeteryId = graves.find(({ id }) => id === graveId)?.cemeteryId;
  const plan = cemeteries.find(({ id }) => id === cemeteryId)?.plan;
  if (!plan) return;
  const tombs = planTombs(graves.filter((grave) => grave.cemeteryId === cemeteryId));
  const tomb = tombs.find(({ id }) => id === graveId);
  if (!tomb?.plot || fits(plan, occupiedPlots(plan, tombs.filter(({ id }) => id !== graveId)), tomb, tomb.plot)) return;
  await db.from("grave_records").update({ plot_row: null, plot_column: null }).eq("id", graveId).execute();
}
