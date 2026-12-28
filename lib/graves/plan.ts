// The plan of a cemetery: rows of plots, row 1 furthest from the gate. Each plot
// is empty, holds a grave of the family, or is marked as another family's.

import { isForTwo, sharedTombs, type TombStyle } from "./tomb";

export const MAX_ROWS = 40;
export const MAX_COLUMNS = 40;

/** [row, column], both from 1. */
export type Plot = [number, number];

export interface Plan {
  rows: number;
  columns: number;
  /** Graves of other families: known to be there, nothing else. */
  taken: Plot[];
}

/** A tomb that wants a place; `plot` is its left end. */
export interface PlanTomb {
  id: string;
  style: TombStyle;
  plot: Plot | null;
  row: number;
  order: number;
}

interface PlannedGrave {
  id: string;
  personId: string;
  style: TombStyle;
  partner: { personId: string } | null;
  plot: Plot | null;
  generation: number | null;
  order: number;
}

/** The graves of one cemetery as tombs: a couple with a record each is one. */
export function planTombs(graves: PlannedGrave[]): PlanTomb[] {
  const hosts = sharedTombs(graves);
  return graves
    .filter(({ id }) => hosts.get(id) === id)
    .map(({ id, style, plot, generation, order }) => ({
      id,
      style,
      plot: plot ?? graves.find((other) => other.id !== id && hosts.get(other.id) === id && other.plot)?.plot ?? null,
      row: generation ?? 99,
      order,
    }));
}

export const plotKey = (row: number, column: number) => `${row}-${column}`;

/** A tomb for two covers its plot and the next one. */
export const plotSpan = (style: TombStyle) => (isForTwo(style) ? 2 : 1);

const isPlot = (value: unknown): value is Plot =>
  Array.isArray(value) && value.length === 2 && value.every((part) => Number.isInteger(part) && part >= 1);

/** The plan kept in the database, or null when nobody drew one. */
export function readPlan(rows: number | null | undefined, columns: number | null | undefined, taken: unknown): Plan | null {
  if (!rows || !columns || rows < 1 || columns < 1) return null;
  const plan = { rows: Math.min(rows, MAX_ROWS), columns: Math.min(columns, MAX_COLUMNS) };
  const inside = Array.isArray(taken) ? taken.filter(isPlot).filter(([row, column]) => row <= plan.rows && column <= plan.columns) : [];
  return { ...plan, taken: [...new Map(inside.map((plot) => [plotKey(...plot), plot])).values()] };
}

/** What covers each plot: the id of a tomb, or null for another family's grave. */
export function occupiedPlots(plan: Plan, tombs: PlanTomb[]): Map<string, string | null> {
  const covered = new Map<string, string | null>(plan.taken.map((plot) => [plotKey(...plot), null]));
  for (const { id, plot, style } of tombs) {
    if (!plot) continue;
    for (let step = 0; step < plotSpan(style); step++) covered.set(plotKey(plot[0], plot[1] + step), id);
  }
  return covered;
}

/** Whether the tomb fits with its left end at the plot; its present place counts as free. */
export function fits(plan: Plan, covered: Map<string, string | null>, tomb: Pick<PlanTomb, "id" | "style">, [row, column]: Plot): boolean {
  if (row < 1 || column < 1 || row > plan.rows) return false;
  for (let step = 0; step < plotSpan(tomb.style); step++) {
    const key = plotKey(row, column + step);
    if (column + step > plan.columns || (covered.has(key) && covered.get(key) !== tomb.id)) return false;
  }
  return true;
}

/**
 * A place for everyone who has none: each generation begins a row of its own,
 * the eldest line first, and goes on wherever there is room.
 */
export function arrange(plan: Plan, tombs: PlanTomb[]): Map<string, Plot> {
  const covered = occupiedPlots(plan, tombs);
  const found = new Map<string, Plot>();
  const waiting = tombs.filter(({ plot }) => !plot).sort((a, b) => a.row - b.row || a.order - b.order);
  const start = (generation: number) => {
    // Beside those of the same generation who already have a place.
    const beside = tombs.filter(({ row, plot }) => row === generation && plot).map(({ plot }) => plot![0]);
    return beside.length ? Math.min(...beside) : null;
  };

  let row = 0;
  let generation: number | null = null;
  for (const tomb of waiting) {
    if (tomb.row !== generation) {
      generation = tomb.row;
      row = start(generation) ?? Math.min(row + 1, plan.rows);
    }
    const rows = [...Array.from({ length: plan.rows - row + 1 }, (_, step) => row + step), ...Array.from({ length: row - 1 }, (_, step) => row - 1 - step)];
    for (const at of rows) {
      const column = Array.from({ length: plan.columns }, (_, index) => index + 1).find((place) => fits(plan, covered, tomb, [at, place]));
      if (!column) continue;
      found.set(tomb.id, [at, column]);
      for (let step = 0; step < plotSpan(tomb.style); step++) covered.set(plotKey(at, column + step), tomb.id);
      row = at;
      break;
    }
  }
  return found;
}

/** [lat, lng] */
export type Corner = [number, number];

export const MAX_CORNERS = 60;

export const readBoundary = (value: unknown): Corner[] =>
  Array.isArray(value)
    ? value
        .filter((corner): corner is Corner => Array.isArray(corner) && corner.length === 2 && isLatitude(corner[0]) && isLongitude(corner[1]))
        .slice(0, MAX_CORNERS)
    : [];

export const isLatitude = (value: unknown): value is number => typeof value === "number" && Math.abs(value) <= 90;
export const isLongitude = (value: unknown): value is number => typeof value === "number" && Math.abs(value) <= 180;

/** Square metres inside the corners; exact enough for anything one can walk around. */
export function boundaryArea(corners: Corner[]): number {
  if (corners.length < 3) return 0;
  const metres = 111_320;
  const [lat0, lng0] = corners[0];
  const points = corners.map(([lat, lng]) => [(lng - lng0) * metres * Math.cos((lat0 * Math.PI) / 180), (lat - lat0) * metres]);
  const twice = points.reduce((sum, [x, y], index) => {
    const [nextX, nextY] = points[(index + 1) % points.length];
    return sum + x * nextY - nextX * y;
  }, 0);
  return Math.abs(twice) / 2;
}

export function boundaryCenter(corners: Corner[]): Corner | null {
  if (!corners.length) return null;
  return [corners.reduce((sum, [lat]) => sum + lat, 0) / corners.length, corners.reduce((sum, [, lng]) => sum + lng, 0) / corners.length];
}
