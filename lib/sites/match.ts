import { toPlain } from "@/utils/plain";
import type { PublicGrave } from "./values";

const words = (name: string) => toPlain(name).split(/[^\p{L}]+/u).filter(Boolean);

/** The graves a stone may belong to, the likeliest first: the same name, and no year that says otherwise. */
export function gravesNamed(graves: PublicGrave[], stone: { name: string; birthYear: number | null; deathYear: number | null }): PublicGrave[] {
  const wanted = words(stone.name).join(" ");
  if (!wanted) return [];
  const apart = (a: number | null, b: number | null) => a !== null && b !== null && Math.abs(a - b) > 1;
  const same = (a: number | null, b: number | null) => Number(a !== null && a === b);
  return graves
    .filter((grave) => grave.name !== null && words(grave.name).join(" ") === wanted && !apart(grave.birthYear, stone.birthYear) && !apart(grave.deathYear, stone.deathYear))
    .map((grave) => ({ grave, score: same(grave.birthYear, stone.birthYear) + same(grave.deathYear, stone.deathYear) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map(({ grave }) => grave);
}

/** The year a date on a stone ends with. */
export const yearOf = (date: string | undefined): number | null => (/\d{4}$/.exec(date ?? "") ? Number(date!.slice(-4)) : null);
