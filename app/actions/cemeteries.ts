"use server";

import { revalidatePath } from "next/cache";
import { type AreaDesign, readDesign } from "@/lib/graves/design";
import { type DrawingChange, readChange, TooManyShapes, turn, withChange, withinLimit } from "@/lib/graves/drawing";
import { loadGravesOverview } from "@/lib/graves/load";
import { CEMETERY_KINDS, cemeteryKey, summarizeCemetery } from "@/lib/graves/overview";
import {
  arrange,
  boundaryArea,
  boundaryCenter,
  type Corner,
  fits,
  isLatitude,
  isLongitude,
  MAX_COLUMNS,
  MAX_ROWS,
  occupiedPlots,
  type Plot,
  plotKey,
  planTombs,
  readBoundary,
  readPlan,
} from "@/lib/graves/plan";
import { isRegion, sharedTombs } from "@/lib/graves/tomb";
import { getActiveFamilyId, getFamilyPermissions, getScopedDb } from "@/utils/auth/family-access";
import { getUser } from "@/utils/auth/queries";

type Failure = "forbidden" | "name" | "duplicate" | "occupied" | "full" | "failed";
type Result<T = object> = ({ ok: true } & T) | { ok: false; error: Failure };

export interface CemeteryInput {
  name: string;
  address: string;
  kind: string;
  region: string;
  managerName: string;
  managerPhone: string;
  description: string;
  lat: number | null;
  lng: number | null;
  /** Only used while there is no boundary to measure. */
  area: number | null;
  boundary: Corner[];
  rows: number | null;
  columns: number | null;
}

const text = (value: unknown, length: number) => (typeof value === "string" ? value.trim().slice(0, length) : "");
const count = (value: unknown, most: number) => (Number.isInteger(value) && (value as number) >= 1 ? Math.min(value as number, most) : null);

function refresh() {
  revalidatePath("/dashboard/cemeteries", "layout");
  revalidatePath("/dashboard/graves", "layout");
  revalidatePath("/dashboard/cemetery-map");
}

/** The cemetery with everything in it, if the user may change it. */
async function openCemetery(cemeteryId: string) {
  const user = await getUser();
  if (!user) return null;
  const db = await getScopedDb();
  const { data: row } = await db.from("cemeteries").select("*").eq("id", cemeteryId).maybeSingle();
  if (!row?.family_id || !(await getFamilyPermissions(row.family_id)).canEdit) return null;
  const { graves, cemeteries } = await loadGravesOverview([row.family_id]);
  const cemetery = cemeteries.find(({ id }) => id === cemeteryId);
  if (!cemetery) return null;
  return { db, row, cemetery, graves: graves.filter((grave) => grave.cemeteryId === cemeteryId) };
}

/** Adds a cemetery (no id) or changes one. Graves that already carry its name belong to it. */
export async function saveCemetery(id: string | null, input: CemeteryInput): Promise<Result<{ id: string }>> {
  const user = await getUser();
  if (!user) return { ok: false, error: "forbidden" };
  const found = id ? await openCemetery(id) : null;
  if (id && !found) return { ok: false, error: "forbidden" };
  const familyId: string | undefined = found ? found.row.family_id : await getActiveFamilyId();
  if (!familyId || !(await getFamilyPermissions(familyId)).canEdit) return { ok: false, error: "forbidden" };

  const name = text(input.name, 200).replace(/\s+/g, " ");
  if (!name) return { ok: false, error: "name" };
  const db = found?.db ?? (await getScopedDb());
  const { data: others } = await db.from("cemeteries").select("id, name").eq("family_id", familyId).execute();
  if ((others ?? []).some((other) => other.id !== id && cemeteryKey(other.name) === cemeteryKey(name))) return { ok: false, error: "duplicate" };

  const corners = readBoundary(input.boundary);
  const boundary = corners.length >= 3 ? corners : [];
  const placed = isLatitude(input.lat) && isLongitude(input.lng);
  const rows = count(input.rows, MAX_ROWS);
  const columns = count(input.columns, MAX_COLUMNS);
  const plan = readPlan(rows, columns, found?.row.taken_plots);
  const area = boundary.length ? Math.round(boundaryArea(boundary)) : typeof input.area === "number" && input.area > 0 && input.area < 1e8 ? input.area : null;
  const values = {
    name,
    address: text(input.address, 300),
    kind: CEMETERY_KINDS.find((kind) => kind === input.kind) ?? "village",
    region: isRegion(input.region) ? input.region : "north",
    manager_name: text(input.managerName, 120),
    manager_phone: text(input.managerPhone, 40),
    description: text(input.description, 2000),
    gps_lat: placed ? input.lat : null,
    gps_lng: placed ? input.lng : null,
    area_m2: area,
    boundary,
    plot_rows: plan?.rows ?? null,
    plot_columns: plan?.columns ?? null,
    taken_plots: plan?.taken ?? [],
  };

  if (!found) {
    const { data, error } = await db.from("cemeteries").insert({ ...values, family_id: familyId }).select("id").single();
    if (error || !data) return { ok: false, error: "failed" };
    refresh();
    return { ok: true, id: data.id };
  }

  const ids = found.graves.map((grave) => grave.id);
  // Whoever the smaller plan no longer has room for waits for a new place.
  const outside = planTombs(found.graves)
    .filter((tomb) => tomb.plot && (!plan || !fits(plan, new Map(), tomb, tomb.plot)))
    .map((tomb) => tomb.id);
  const hosts = sharedTombs(found.graves);
  const homeless = ids.filter((grave) => outside.includes(hosts.get(grave) ?? grave));
  const failed = await db
    .transaction(async (tx) => {
      const saved = await tx.from("cemeteries").update(values).eq("id", id).execute();
      const linked = ids.length ? await tx.from("grave_records").update({ cemetery_id: id, cemetery_name: name }).in("id", ids).execute() : saved;
      const moved = homeless.length ? await tx.from("grave_records").update({ plot_row: null, plot_column: null }).in("id", homeless).execute() : saved;
      const error = saved.error || linked.error || moved.error;
      if (error) throw new Error(String(error));
    })
    .then(() => false, () => true);
  if (failed) return { ok: false, error: "failed" };
  refresh();
  return { ok: true, id: id! };
}

/** Removes the cemetery and its plan; the graves stay and keep its name. */
export async function deleteCemetery(id: string): Promise<Result> {
  const found = await openCemetery(id);
  if (!found) return { ok: false, error: "forbidden" };
  const failed = await found.db
    .transaction(async (tx) => {
      const freed = await tx.from("grave_records").update({ cemetery_id: null, plot_row: null, plot_column: null }).eq("cemetery_id", id).execute();
      const gone = await tx.from("cemeteries").delete().eq("id", id).execute();
      if (freed.error || gone.error) throw new Error("not deleted");
    })
    .then(() => false, () => true);
  if (failed) return { ok: false, error: "failed" };
  refresh();
  return { ok: true };
}

export interface GravePlace {
  graveId: string;
  at: Corner;
  facing: number;
}

/** Saves what was drawn on the map, and where the graves of the family were put. A couple moves together. */
export async function saveDrawing(cemeteryId: string, change: DrawingChange, places: GravePlace[]): Promise<Result> {
  const found = await openCemetery(cemeteryId);
  if (!found) return { ok: false, error: "forbidden" };
  const hosts = sharedTombs(found.graves);
  const drawn = readChange(change);
  const failed = await found.db
    .transaction(async (tx) => {
      const must = async (query: PromiseLike<{ error?: unknown }>) => {
        if ((await query).error) throw new Error("not saved");
      };
      // Taken before it is read: someone else may be saving too.
      await must(tx.from("cemeteries").update({ updated_at: new Date().toISOString() }).eq("id", cemeteryId).execute());
      const { data: row } = await tx.from("cemeteries").select("*").eq("id", cemeteryId).single();
      const now = summarizeCemetery(row);
      const { boundary, shapes } = withinLimit(withChange({ boundary: now.boundary, shapes: now.drawing }, drawn));
      const center = boundaryCenter(boundary);
      await must(
        tx
          .from("cemeteries")
          .update({
            drawing: shapes,
            ...(drawn.boundary && { boundary, area_m2: boundary.length ? Math.round(boundaryArea(boundary)) : null }),
            ...(row.gps_lat === null && center && { gps_lat: center[0], gps_lng: center[1] }),
          })
          .eq("id", cemeteryId)
          .execute(),
      );
      for (const { graveId, at, facing } of Array.isArray(places) ? places.slice(0, 1000) : []) {
        const [corner] = readBoundary([at]);
        const host = hosts.get(graveId);
        if (!corner || !host || !Number.isFinite(facing)) continue;
        const together = found.graves.filter(({ id }) => hosts.get(id) === host).map(({ id }) => id);
        await must(tx.from("grave_records").update({ gps_lat: corner[0], gps_lng: corner[1], facing: turn(facing) }).in("id", together).execute());
      }
    })
    .then(() => null, (error): Failure => (error instanceof TooManyShapes ? "full" : "failed"));
  if (failed) return { ok: false, error: failed };
  refresh();
  revalidatePath("/nghia-trang", "layout");
  return { ok: true };
}

/** Takes in graves of the family that stand inside this cemetery and belong to none yet. */
export async function takeInGraves(cemeteryId: string, graveIds: string[]): Promise<Result> {
  const found = await openCemetery(cemeteryId);
  if (!found) return { ok: false, error: "forbidden" };
  const { data: free } = await found.db.from("grave_records").select("id").in("id", graveIds.slice(0, 1000)).eq("family_id", found.row.family_id).is("cemetery_id", null).execute();
  if (!free?.length) return { ok: false, error: "failed" };
  const { error } = await found.db
    .from("grave_records")
    .update({ cemetery_id: cemeteryId, cemetery_name: found.cemetery.name, plot_row: null, plot_column: null })
    .in("id", free.map(({ id }) => id))
    .execute();
  if (error) return { ok: false, error: "failed" };
  refresh();
  revalidatePath("/nghia-trang", "layout");
  return { ok: true };
}

/** Takes in a grave whose record names no cemetery yet. */
export async function addGrave(cemeteryId: string, graveId: string): Promise<Result> {
  const found = await openCemetery(cemeteryId);
  if (!found) return { ok: false, error: "forbidden" };
  const { data: grave } = await found.db.from("grave_records").select("cemetery_name").eq("id", graveId).eq("family_id", found.row.family_id).maybeSingle();
  if (!grave || grave.cemetery_name?.trim()) return { ok: false, error: "failed" };
  const { error } = await found.db
    .from("grave_records")
    .update({ cemetery_id: cemeteryId, cemetery_name: found.cemetery.name, plot_row: null, plot_column: null })
    .eq("id", graveId)
    .execute();
  if (error) return { ok: false, error: "failed" };
  refresh();
  return { ok: true };
}

/** Puts a grave at a plot, or takes it off the plan. A couple moves together. */
export async function placeGrave(cemeteryId: string, graveId: string, plot: Plot | null): Promise<Result> {
  const found = await openCemetery(cemeteryId);
  if (!found) return { ok: false, error: "forbidden" };
  const { cemetery, graves, db } = found;
  const hosts = sharedTombs(graves);
  const host = hosts.get(graveId);
  const tombs = planTombs(graves);
  const tomb = tombs.find(({ id }) => id === host);
  if (!cemetery.plan || !tomb) return { ok: false, error: "failed" };
  if (plot && !(Number.isInteger(plot[0]) && Number.isInteger(plot[1]) && fits(cemetery.plan, occupiedPlots(cemetery.plan, tombs), tomb, plot))) {
    return { ok: false, error: "occupied" };
  }
  const together = graves.filter(({ id }) => hosts.get(id) === host).map(({ id }) => id);
  const { error } = await db
    .from("grave_records")
    .update({ cemetery_id: cemeteryId, plot_row: plot?.[0] ?? null, plot_column: plot?.[1] ?? null })
    .in("id", together)
    .execute();
  if (error) return { ok: false, error: "failed" };
  refresh();
  return { ok: true };
}

/** Saves how the area looks. What stands on its plots is not touched. */
export async function saveDesign(cemeteryId: string, design: AreaDesign): Promise<Result> {
  const found = await openCemetery(cemeteryId);
  if (!found) return { ok: false, error: "forbidden" };
  const { error } = await found.db
    .from("cemeteries")
    .update({ design: { ...readDesign(design), built: found.cemetery.design.built } })
    .eq("id", cemeteryId)
    .execute();
  if (error) return { ok: false, error: "failed" };
  refresh();
  return { ok: true };
}

export type PlotState = "free" | "taken" | "built";

/** Marks a plot as the grave of another family, as a tomb built in advance, or as free again. */
export async function markPlot(cemeteryId: string, plot: Plot, state: PlotState): Promise<Result> {
  const found = await openCemetery(cemeteryId);
  if (!found) return { ok: false, error: "forbidden" };
  const { plan } = found.cemetery;
  if (!plan || !fits(plan, new Map(), { id: "", style: "slab" }, plot)) return { ok: false, error: "failed" };
  if (state !== "free" && occupiedPlots(plan, planTombs(found.graves)).get(plotKey(...plot))) return { ok: false, error: "occupied" };
  const { design } = found.cemetery;
  const without = (plots: Plot[]) => plots.filter((other) => plotKey(...other) !== plotKey(...plot));
  const place: Plot = [plot[0], plot[1]];
  const { error } = await found.db
    .from("cemeteries")
    .update({
      taken_plots: state === "taken" ? [...without(plan.taken), place] : without(plan.taken),
      design: { ...design, built: state === "built" ? [...without(design.built), place] : without(design.built) },
    })
    .eq("id", cemeteryId)
    .execute();
  if (error) return { ok: false, error: "failed" };
  refresh();
  return { ok: true };
}

/** Finds a place for every grave without one, by generation and by line. */
export async function arrangeGraves(cemeteryId: string): Promise<Result<{ placed: number; left: number }>> {
  const found = await openCemetery(cemeteryId);
  if (!found) return { ok: false, error: "forbidden" };
  const { cemetery, graves, db } = found;
  if (!cemetery.plan) return { ok: false, error: "failed" };
  const tombs = planTombs(graves);
  const places = arrange(cemetery.plan, tombs);
  const hosts = sharedTombs(graves);
  const failed = await db
    .transaction(async (tx) => {
      for (const [host, [row, column]] of places) {
        const together = graves.filter(({ id }) => hosts.get(id) === host).map(({ id }) => id);
        const { error } = await tx.from("grave_records").update({ cemetery_id: cemeteryId, plot_row: row, plot_column: column }).in("id", together).execute();
        if (error) throw new Error(String(error));
      }
    })
    .then(() => false, () => true);
  if (failed) return { ok: false, error: "failed" };
  refresh();
  return { ok: true, placed: places.size, left: tombs.filter(({ plot }) => !plot).length - places.size };
}
