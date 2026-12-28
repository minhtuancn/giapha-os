/** The ready-made tombs, in the order they are offered. */
export const TOMB_STYLES = ["slab", "round", "pavilion", "mound", "stupa", "urn", "double", "double_shared"] as const;
export type TombStyle = (typeof TOMB_STYLES)[number];

/** Tombs for a couple: side by side, with a stone each or one for both. */
const FOR_TWO: readonly TombStyle[] = ["double", "double_shared"];

export const isForTwo = (style: TombStyle) => FOR_TWO.includes(style);

export const isTombStyle = (value: unknown): value is TombStyle => TOMB_STYLES.includes(value as TombStyle);

/** Metres a tomb takes from side to side. */
export const tombWidth = (style: TombStyle) => (isForTwo(style) ? 4.5 : 2.3);

/** The chosen style, or the one that fits what is known about the grave. */
export function tombStyle(chosen: string | null | undefined, status: string): TombStyle {
  if (isTombStyle(chosen)) return chosen;
  if (status === "cremated_urn") return "urn";
  return status === "no_grave" || status === "unknown" ? "mound" : "slab";
}

export interface Resident {
  name: string;
  /** Lines under the name: years, generation, anniversary. */
  lines: string[];
  /** Built for someone still alive: the letters are red by custom. */
  prepared?: boolean;
}

export interface TombData extends Resident {
  id: string;
  style: TombStyle;
  /** Who rests beside, in a tomb for two; null leaves the place blank. */
  partner?: Resident | null;
  /** The partner lies on the left as seen by a visitor. */
  partnerOnLeft?: boolean;
  /** The founders rest under a roof. */
  roof?: boolean;
  burning?: boolean;
}

/** What a tomb shows of a grave; `GraveSummary` has all of it. */
interface TombSource {
  id: string;
  name: string;
  gender: string | null;
  generation: number | null;
  birthYear: number | null;
  deathYear: number | null;
  prepared: boolean;
  style: TombStyle;
  incenseBurning: boolean;
  anniversary: { label: string } | null;
  partner: { name: string; birthYear: number | null; deathYear: number | null; prepared: boolean; anniversary: string | null } | null;
}

type Translate = (key: "generation" | "anniversaryOn", values: Record<string, string | number>) => string;

const years = (from: number | null, to: number | null, alive: boolean) =>
  from || to ? `${from ?? "?"} – ${to ?? (alive ? "" : "?")}` : "";

export function tombOf(grave: TombSource, t: Translate): TombData {
  const { partner } = grave;
  return {
    id: grave.id,
    style: grave.style,
    name: grave.name,
    prepared: grave.prepared,
    burning: grave.incenseBurning,
    lines: [
      grave.generation ? t("generation", { number: grave.generation }) : "",
      years(grave.birthYear, grave.deathYear, grave.prepared),
      grave.anniversary ? t("anniversaryOn", { date: grave.anniversary.label }) : "",
    ],
    partner: partner && {
      name: partner.name,
      prepared: partner.prepared,
      lines: [
        "",
        years(partner.birthYear, partner.deathYear, partner.prepared),
        partner.anniversary ? t("anniversaryOn", { date: partner.anniversary }) : "",
      ],
    },
    // The husband lies at the left hand of the couple, which a visitor sees on the right.
    partnerOnLeft: grave.gender !== "female",
  };
}

/**
 * Which tomb each grave is drawn as: a couple with a record each shares one
 * tomb when either of them has a tomb for two.
 */
export function sharedTombs(graves: Array<{ id: string; personId: string; style: TombStyle; partner: { personId: string } | null }>): Map<string, string> {
  const byPerson = new Map(graves.map((grave) => [grave.personId, grave]));
  const host = new Map(graves.map(({ id }) => [id, id]));
  for (const grave of graves) {
    if (!isForTwo(grave.style) || !grave.partner || host.get(grave.id) !== grave.id) continue;
    const other = byPerson.get(grave.partner.personId);
    // Someone who already shares a tomb stays there.
    if (!other || host.get(other.id) !== other.id || [...host].some(([id, at]) => at === other.id && id !== other.id)) continue;
    host.set(other.id, grave.id);
  }
  return host;
}
