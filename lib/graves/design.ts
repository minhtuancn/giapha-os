// How a family lays out its tomb area, and how one tomb differs from its
// ready-made design. Everything is kept as JSON; whatever is missing or makes no
// sense falls back to the look a cemetery has always had.

import type { Plot } from "./plan";
import { isForTwo, isTombStyle, type TombOptions, type TombStyle } from "./tomb";

export const ALTAR_STYLES = ["none", "table", "stele", "scroll", "roofed", "urn"] as const;
export type AltarStyle = (typeof ALTAR_STYLES)[number];
export const ALTAR_PLACES = ["front", "middle", "back"] as const;
export type AltarPlace = (typeof ALTAR_PLACES)[number];
export const FENCE_STYLES = ["none", "wall", "balustrade", "hedge"] as const;
export type FenceStyle = (typeof FENCE_STYLES)[number];
export const FLOOR_STYLES = ["grass", "brick", "tile", "granite", "marble"] as const;
export type FloorStyle = (typeof FLOOR_STYLES)[number];

/** Smallest, largest and usual height of each altar in metres; up to the table top for a plain table. */
export const ALTAR_HEIGHTS: Record<AltarStyle, { min: number; max: number; usual: number }> = {
  none: { min: 0.6, max: 4, usual: 0.89 },
  table: { min: 0.6, max: 1.4, usual: 0.89 },
  stele: { min: 1.8, max: 4, usual: 2.4 },
  scroll: { min: 1.8, max: 4, usual: 2.5 },
  roofed: { min: 2.6, max: 5, usual: 3.4 },
  urn: { min: 0.8, max: 2.5, usual: 1.5 },
};

/** Smallest and largest value of every measure, in metres. */
export const LIMITS = {
  width: [8, 200],
  depth: [8, 250],
  rowGap: [4, 12],
  columnGap: [2.6, 8],
  altarWidth: [2, 6],
  fenceHeight: [0.3, 2.5],
} as const;

export interface AreaDesign {
  /** Inside the fence; null: as large as the plots need. */
  width: number | null;
  depth: number | null;
  /** The way the gate faces, in degrees from north. */
  facing: number | null;
  /** From one row, and from one plot, to the next; null: the usual. */
  rowGap: number | null;
  columnGap: number | null;
  altar: { style: AltarStyle; place: AltarPlace; height: number | null; width: number; color: string | null; heading: string; left: string; right: string };
  fence: { style: FenceStyle; height: number; color: string | null };
  gate: boolean;
  floor: { style: FloorStyle; color: string | null };
  /** For every tomb of the area that has no choice of its own. */
  tomb: { style: TombStyle | null; color: string | null };
  /** Plots with a tomb built in advance and nobody in it. */
  built: Plot[];
}

const record = (value: unknown): Record<string, unknown> => (value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {});
const within = (value: unknown, [least, most]: readonly [number, number]) =>
  typeof value === "number" && Number.isFinite(value) ? Math.round(Math.min(most, Math.max(least, value)) * 100) / 100 : null;
const colour = (value: unknown) => (typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value) ? value.toLowerCase() : null);
const words = (value: unknown, length: number) => (typeof value === "string" ? value.trim().replace(/\s+/g, " ").slice(0, length) : "");
const one = <T extends string>(options: readonly T[], value: unknown, otherwise: T): T => options.find((option) => option === value) ?? otherwise;

export function readDesign(value: unknown): AreaDesign {
  const design = record(value);
  const [altar, fence, floor, tomb] = [record(design.altar), record(design.fence), record(design.floor), record(design.tomb)];
  const style = one(ALTAR_STYLES, altar.style, "table");
  const { min, max } = ALTAR_HEIGHTS[style];
  const plots = Array.isArray(design.built)
    ? design.built.filter((plot): plot is Plot => Array.isArray(plot) && plot.length === 2 && plot.every((part) => Number.isInteger(part) && part >= 1 && part <= 40))
    : [];
  return {
    width: within(design.width, LIMITS.width),
    depth: within(design.depth, LIMITS.depth),
    facing: typeof design.facing === "number" && Number.isFinite(design.facing) ? ((Math.round(design.facing) % 360) + 360) % 360 : null,
    rowGap: within(design.rowGap, LIMITS.rowGap),
    columnGap: within(design.columnGap, LIMITS.columnGap),
    altar: {
      style,
      place: one(ALTAR_PLACES, altar.place, "front"),
      height: within(altar.height, [min, max]),
      width: within(altar.width, LIMITS.altarWidth) ?? 3.2,
      color: colour(altar.color),
      heading: words(altar.heading, 80),
      left: words(altar.left, 60),
      right: words(altar.right, 60),
    },
    fence: { style: one(FENCE_STYLES, fence.style, "wall"), height: within(fence.height, LIMITS.fenceHeight) ?? 0.7, color: colour(fence.color) },
    gate: design.gate !== false,
    floor: { style: one(FLOOR_STYLES, floor.style, "grass"), color: colour(floor.color) },
    tomb: { style: isTombStyle(tomb.style) && !isForTwo(tomb.style) ? tomb.style : null, color: colour(tomb.color) },
    built: [...new Map(plots.map((plot) => [plot.join(), plot])).values()],
  };
}

export const altarHeight = ({ style, height }: AreaDesign["altar"]) => height ?? ALTAR_HEIGHTS[style].usual;

/** How far a tomb may be turned in its plot, either way; more would reach into the next one. */
export const MOST_TURN = 45;

export function readTombOptions(value: unknown): TombOptions {
  const options = record(value);
  return {
    width: within(options.width, [0.8, 7]),
    length: within(options.length, [1.2, 4.8]),
    height: within(options.height, [0.8, 6]),
    color: colour(options.color),
    bench: options.bench === true,
    turn: Math.round(within(options.turn, [-MOST_TURN, MOST_TURN]) ?? 0),
    roof: typeof options.roof === "boolean" ? options.roof : null,
  };
}
