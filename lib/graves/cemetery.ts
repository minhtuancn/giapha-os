import { type Plan, type Plot, plotSpan } from "./plan";
import { tombWidth, type TombData } from "./tomb";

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
/** Room in front of the last row for the altar, when there is more than one tomb. */
const ALTAR = 3.4;

interface Spot {
  tomb: PlacedTomb;
  x: number;
  z: number;
}

export interface CemeteryLayout {
  spots: Spot[];
  /** Graves of other families: something stands there, nothing is known. */
  strangers: Array<{ x: number; z: number }>;
  width: number;
  depth: number;
  altarZ: number | null;
}

/** Room behind the first row for the monument of a martyrs' cemetery. */
export const MONUMENT_DEPTH = 11;

/** Metres from one plot of the plan to the next in a row. */
const COLUMN = 3.4;

/** Everything where the plan says; graves without a plot are not shown. */
export function layoutPlan(plan: Plan, tombs: PlacedTomb[], behind = 0): CemeteryLayout {
  const depth = plan.rows * ROW + ALTAR + 6 + behind;
  const back = -depth / 2 + 3 + behind;
  const at = (row: number, column: number) => ({ x: (column - (plan.columns + 1) / 2) * COLUMN, z: back + (row - 0.5) * ROW });
  return {
    spots: tombs.flatMap((tomb) => (tomb.plot ? [{ tomb, ...at(tomb.plot[0], tomb.plot[1] + (plotSpan(tomb.style) - 1) / 2) }] : [])),
    strangers: plan.taken.map(([row, column]) => at(row, column)),
    width: Math.max(plan.columns * COLUMN + 5, 16),
    depth,
    altarZ: back + plan.rows * ROW + ALTAR / 2,
  };
}

/** Rows by generation, centred, wrapped when a generation is large. */
export function layoutCemetery(tombs: PlacedTomb[], behind = 0): CemeteryLayout {
  const generations = new Map<number, PlacedTomb[]>();
  for (const tomb of tombs) generations.set(tomb.row, [...(generations.get(tomb.row) ?? []), tomb]);

  const rows: Array<{ places: Array<{ tomb: PlacedTomb; x: number }>; width: number }> = [];
  for (const [, list] of [...generations].sort(([a], [b]) => a - b)) {
    let row: (typeof rows)[number] | undefined;
    let line: number | undefined;
    for (const tomb of [...list].sort((a, b) => a.order - b.order)) {
      const size = tombWidth(tomb.style);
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

  const altar = tombs.length > 1 ? ALTAR : 0;
  const depth = rows.length * ROW + altar + 6 + behind;
  const back = -depth / 2 + 3 + behind;
  return {
    spots: rows.flatMap(({ places, width }, index) =>
      places.map(({ tomb, x }) => ({ tomb, x: x - width / 2, z: back + index * ROW + ROW / 2 })),
    ),
    strangers: [],
    width: Math.max(Math.max(0, ...rows.map((row) => row.width)) + 6, 16),
    depth,
    altarZ: altar ? back + rows.length * ROW + ALTAR / 2 : null,
  };
}
