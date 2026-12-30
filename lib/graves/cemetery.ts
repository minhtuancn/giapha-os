import { type AreaDesign, readDesign } from "./design";
import type { GraveSummary } from "./overview";
import { occupiedPlots, type Plan, type Plot, plotKey, planTombs, plotSpan } from "./plan";
import { laidTogether } from "./visit";
import { isForTwo, sharedTombs, type TombData, tombOf, tombSize } from "./tomb";

export interface PlacedTomb extends TombData {
  /** Row from the back: the oldest generation rests at the top. */
  row: number;
  /** Place among the others of the row, the eldest line first. */
  order: number;
  /** Which line of the family; tombs of another line stand a little apart. */
  line: number;
  /** Its left end in the plan of the cemetery, when there is one. */
  plot?: Plot | null;
}

/** Metres from one row to the next. */
export const ROW = 5;
const GAP = 1;
const LINE_GAP = 1.6;
const WIDEST_ROW = 30;
/** Room for the altar, when there is more than one tomb. */
const ALTAR = 3.4;
/** Between the fence and the nearest row. */
const EDGE = 3;

interface Spot {
  tomb: PlacedTomb;
  x: number;
  z: number;
}

export interface CemeteryLayout {
  spots: Spot[];
  /** Graves of other families: something stands there, nothing is known. */
  strangers: Array<{ x: number; z: number }>;
  /** Tombs of the family that nobody rests in yet. */
  built: Array<{ x: number; z: number }>;
  width: number;
  depth: number;
  altarZ: number | null;
  /** Half the width of what the altar stands on. */
  altarHalf: number;
}

/** Room behind the first row for the monument of a martyrs' cemetery. */
export const MONUMENT_DEPTH = 11;

/** Metres from one plot of the plan to the next in a row. */
const COLUMN = 3.4;

const USUAL = readDesign(null);

/** The rows between the fences, with the altar before, among or behind them. */
function frame(rows: number, needed: number, tombs: PlacedTomb[], behind: number, withAltar: boolean, design: AreaDesign) {
  const longest = Math.max(0, ...tombs.map((tomb) => tombSize(tomb).length));
  const pitch = Math.max(design.rowGap ?? ROW, longest + 0.6);
  const altar = withAltar && design.altar.style !== "none" ? ALTAR : 0;
  const least = rows * pitch + altar + EDGE * 2 + behind;
  const depth = Math.max(least, design.depth ?? 0);
  // Room to spare is left on all sides alike.
  const back = -depth / 2 + EDGE + behind + (depth - least) / 2;
  const before = design.altar.place === "back" ? 0 : design.altar.place === "middle" ? Math.ceil(rows / 2) : rows;
  return {
    rowZ: (index: number) => back + (index + 0.5) * pitch + (index >= before ? altar : 0),
    width: Math.max(needed, design.width ?? 16),
    depth,
    altarZ: altar ? back + before * pitch + altar / 2 : null,
    altarHalf: design.altar.width / 2,
  };
}

/** Everything where the plan says; graves without a plot are not shown. */
export function layoutPlan(plan: Plan, tombs: PlacedTomb[], behind = 0, design = USUAL): CemeteryLayout {
  const placed = tombs.filter(({ plot }) => plot);
  // Wide tombs push the plots apart.
  const column = Math.max(design.columnGap ?? COLUMN, ...placed.map((tomb) => (tombSize(tomb).width + 0.3) / plotSpan(tomb.style)));
  const { rowZ, ...area } = frame(plan.rows, plan.columns * column + 5, placed, behind, true, design);
  const at = (row: number, place: number) => ({ x: (place - (plan.columns + 1) / 2) * column, z: rowZ(row - 1) });
  const covered = occupiedPlots(plan, placed.map((tomb) => ({ ...tomb, plot: tomb.plot ?? null })));
  return {
    spots: placed.map((tomb) => ({ tomb, ...at(tomb.plot![0], tomb.plot![1] + (plotSpan(tomb.style) - 1) / 2) })),
    strangers: plan.taken.map(([row, place]) => at(row, place)),
    built: design.built.filter(([row, place]) => row <= plan.rows && place <= plan.columns && !covered.has(plotKey(row, place))).map(([row, place]) => at(row, place)),
    ...area,
  };
}

/** Rows by generation, centred, wrapped when a generation is large. */
export function layoutCemetery(tombs: PlacedTomb[], behind = 0, design = USUAL): CemeteryLayout {
  const generations = new Map<number, PlacedTomb[]>();
  for (const tomb of tombs) generations.set(tomb.row, [...(generations.get(tomb.row) ?? []), tomb]);

  const rows: Array<{ places: Array<{ tomb: PlacedTomb; x: number }>; width: number }> = [];
  for (const [, list] of [...generations].sort(([a], [b]) => a - b)) {
    let row: (typeof rows)[number] | undefined;
    let line: number | undefined;
    for (const tomb of [...list].sort((a, b) => a.order - b.order)) {
      const size = tombSize(tomb).width;
      const gap = row ? (tomb.line === line ? GAP : GAP + LINE_GAP) : 0;
      if (!row || row.width + gap + size > WIDEST_ROW) {
        row = { places: [{ tomb, x: size / 2 }], width: size };
        rows.push(row);
      } else {
        row.places.push({ tomb, x: row.width + gap + size / 2 });
        row.width += gap + size;
      }
      line = tomb.line;
    }
  }

  const { rowZ, ...area } = frame(rows.length, Math.max(0, ...rows.map((row) => row.width)) + 6, tombs, behind, tombs.length > 1, design);
  return {
    spots: rows.flatMap(({ places, width }, index) => places.map(({ tomb, x }) => ({ tomb, x: x - width / 2, z: rowZ(index) }))),
    strangers: [],
    built: [],
    ...area,
  };
}

/** The plan counts once something stands on it, or nothing stands anywhere. */
export const planInUse = (plan: Plan | null | undefined, design: AreaDesign, graves: GraveSummary[]): Plan | null =>
  plan && (!graves.length || design.built.length > 0 || planTombs(graves).some(({ plot }) => plot)) ? plan : null;

/** The graves of one cemetery as tombs to draw, a couple with a record each as one. */
export function placeTombs(graves: GraveSummary[], martyrs: boolean, t: Parameters<typeof tombOf>[1], lit?: Set<string>): PlacedTomb[] {
  const hosts = sharedTombs(graves);
  const plots = new Map(planTombs(graves).map(({ id, plot }) => [id, plot]));
  const founders = Math.min(...graves.map(({ generation }) => generation ?? 99));
  const burning = new Set(graves.filter(({ id, incenseBurning }) => incenseBurning || lit?.has(id)).map(({ id }) => hosts.get(id)));
  return graves
    .filter(({ id }) => hosts.get(id) === id)
    .map((grave) => ({
      ...tombOf(grave, t),
      ...(martyrs && !isForTwo(grave.style) && { style: "martyr" as const, options: undefined }),
      row: grave.generation ?? 99,
      order: grave.order,
      line: grave.line,
      plot: plots.get(grave.id) ?? null,
      roof: !martyrs && !grave.styleChosen && founders < 99 && grave.generation === founders,
      burning: burning.has(grave.id),
      laid: laidTogether([grave, ...graves.filter(({ id }) => id !== grave.id && hosts.get(id) === grave.id)].map(({ laid }) => laid)),
    }));
}
