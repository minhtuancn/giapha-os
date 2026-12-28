import { tombWidth, type TombData } from "./tomb";

export interface PlacedTomb extends TombData {
  /** Row from the back: the oldest generation rests at the top. */
  row: number;
  /** Place among the others of the row, the eldest line first. */
  order: number;
  /** Which line of the family; tombs of another line stand a little apart. */
  line: number;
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

/** Rows by generation, centred, wrapped when a generation is large. */
export function layoutCemetery(tombs: PlacedTomb[]): { spots: Spot[]; width: number; depth: number; altarZ: number | null } {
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
  const depth = rows.length * ROW + altar + 6;
  const back = -depth / 2 + 3;
  return {
    spots: rows.flatMap(({ places, width }, index) =>
      places.map(({ tomb, x }) => ({ tomb, x: x - width / 2, z: back + index * ROW + ROW / 2 })),
    ),
    width: Math.max(Math.max(0, ...rows.map((row) => row.width)) + 6, 16),
    depth,
    altarZ: altar ? back + rows.length * ROW + ALTAR / 2 : null,
  };
}
