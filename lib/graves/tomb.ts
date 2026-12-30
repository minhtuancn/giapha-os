import type { Laid } from "./visit";

export const REGIONS = ["north", "central", "south"] as const;
export type Region = (typeof REGIONS)[number];

interface StyleInfo {
  /** Where people build such tombs; "any" for the plain ones. */
  region: Region | "any";
  forTwo?: boolean;
  /** Metres from side to side, and up to the highest point. */
  width: number;
  height: number;
}

/** The ready-made tombs, in the order they are offered. */
const STYLES = {
  slab: { region: "any", width: 2.3, height: 2.1 },
  round: { region: "any", width: 2.3, height: 2.1 },
  pavilion: { region: "any", width: 2.3, height: 3.7 },
  mound: { region: "any", width: 2.3, height: 2.1 },
  stupa: { region: "any", width: 2.3, height: 4 },
  urn: { region: "any", width: 2.3, height: 2.1 },
  cross: { region: "any", width: 2.3, height: 3 },
  nisan: { region: "any", width: 2.3, height: 1.8 },
  martyr: { region: "any", width: 2.3, height: 2.1 },
  double: { region: "any", forTwo: true, width: 4.5, height: 2.1 },
  double_shared: { region: "any", forTwo: true, width: 4.5, height: 2.2 },
  north_roofed: { region: "north", width: 2.4, height: 3.6 },
  north_balustrade: { region: "north", width: 2.9, height: 2.7 },
  north_double: { region: "north", forTwo: true, width: 4.7, height: 3.7 },
  central_ring: { region: "central", width: 3, height: 2.3 },
  central_mosaic: { region: "central", width: 2.8, height: 3.9 },
  central_double: { region: "central", forTwo: true, width: 5, height: 2.4 },
  south_canopy: { region: "south", width: 2.6, height: 3.3 },
  south_turtle: { region: "south", width: 2.7, height: 2.2 },
  south_double: { region: "south", forTwo: true, width: 4.8, height: 3.6 },
} as const satisfies Record<string, StyleInfo>;

export type TombStyle = keyof typeof STYLES;
export const TOMB_STYLES = Object.keys(STYLES) as TombStyle[];

const info = (style: TombStyle): StyleInfo => STYLES[style];

/** Tombs for a couple: side by side, with a stone each or one for both. */
export const isForTwo = (style: TombStyle) => Boolean(info(style).forTwo);
export const styleRegion = (style: TombStyle) => info(style).region;
export const tombWidth = (style: TombStyle) => info(style).width;
export const tombHeight = (style: TombStyle) => info(style).height;

export const isTombStyle = (value: unknown): value is TombStyle => typeof value === "string" && Object.hasOwn(STYLES, value);
export const isRegion = (value: unknown): value is Region => REGIONS.includes(value as Region);

/** What a family changes in a ready-made tomb; null keeps it as designed. Metres. */
export interface TombOptions {
  width: number | null;
  length: number | null;
  height: number | null;
  color: string | null;
  /** A stone bench for visitors in front. */
  bench: boolean;
  roof: boolean | null;
  /** Degrees to the left (from above) of the direction of its row. */
  turn?: number;
}

/** Room a tomb takes from head to foot. */
export const TOMB_LENGTH = 3.4;
/** How far a tomb may be stretched before its parts look wrong. */
export const STRETCH = [0.55, 1.4] as const;

/** Open tombs over which a roof on posts can stand. */
const ROOFABLE = new Set<TombStyle>(["slab", "round", "mound", "urn", "nisan", "double", "double_shared", "south_turtle", "central_ring", "central_double"]);
export const canRoof = (style: TombStyle) => ROOFABLE.has(style);

type Shaped = Pick<TombData, "style" | "roof" | "options">;
/** Whether the roof on posts stands over it: as chosen, or over the plain tombs of the founders. */
export const isRoofed = ({ style, roof, options }: Shaped) => canRoof(style) && (options?.roof ?? Boolean(roof && style === "slab"));

const stretch = (wanted: number | null | undefined, base: number) => (wanted ? Math.min(STRETCH[1], Math.max(STRETCH[0], wanted / base)) : 1);

/** Metres a tomb really takes, and how its design is stretched for that. */
export function tombSize(tomb: Shaped) {
  const base = { width: tombWidth(tomb.style), height: isRoofed(tomb) ? 3.7 : tombHeight(tomb.style) };
  const scale: [number, number, number] = [
    stretch(tomb.options?.width, base.width),
    stretch(tomb.options?.height, base.height),
    stretch(tomb.options?.length, TOMB_LENGTH),
  ];
  return { width: base.width * scale[0], height: base.height * scale[1], length: TOMB_LENGTH * scale[2], scale };
}

/** The style a grave has while nobody chose one: that of the area, except where nothing is built. */
export const automaticStyle = (status: string, area?: TombStyle | null) =>
  tombStyle(["no_grave", "unknown", "cremated_urn"].includes(status) ? null : area, status);

/** The chosen style, or the one that fits what is known about the grave. */
export function tombStyle(chosen: string | null | undefined, status: string): TombStyle {
  if (isTombStyle(chosen)) return chosen;
  if (status === "cremated_urn") return "urn";
  return status === "no_grave" || status === "unknown" ? "mound" : "slab";
}

/** Whose sign the stone carries. Other and unknown beliefs get the lotus. */
export const FAITHS = ["buddhist", "catholic", "protestant", "cao_dai", "hoa_hao", "islam", "none"] as const;
export type Faith = (typeof FAITHS)[number];

export const isFaith = (value: unknown): value is Faith => FAITHS.includes(value as Faith);
export const isChristian = (faith?: Faith | null) => faith === "catholic" || faith === "protestant";
/** No bowl of incense stands on these graves until somebody lights some. */
export const withoutIncense = (faith?: Faith | null) => faith === "protestant" || faith === "islam";

interface Carved {
  full_name: string;
  saint_name?: string | null;
  religion?: string | null;
  avatar_url?: string | null;
}

/**
 * What a stone says of a person: Christians with the name of their saint, and
 * the photo unless the family does not want one. Islam allows no pictures.
 */
export function carve(person: Carved, chosenFaith?: string | null, withPortrait: boolean | null = true) {
  const faith = isFaith(chosenFaith) ? chosenFaith : isFaith(person.religion) ? person.religion : null;
  const saint = isChristian(faith) ? person.saint_name?.trim() : "";
  return {
    name: saint ? `${saint} ${person.full_name}` : person.full_name,
    faith,
    portrait: withPortrait === false || faith === "islam" ? null : person.avatar_url || null,
  };
}

/** On stones and monuments these words are Vietnamese, whatever the language of the app. */
export const MARTYR = "LIỆT SĨ";
export const MONUMENT = "TỔ QUỐC GHI CÔNG";

export interface Resident {
  name: string;
  /** Lines under the name: years, generation, anniversary. */
  lines: string[];
  /** Built for someone still alive: the letters are red by custom. */
  prepared?: boolean;
  faith?: Faith | null;
  /** Address of the photo on the stone. */
  portrait?: string | null;
  /** The stone of a martyr: a gold star and the title, the same on every grave. */
  martyr?: boolean;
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
  options?: TombOptions;
  burning?: boolean;
  laid?: Laid | null;
}

/** What a tomb shows of a grave; `GraveSummary` has all of it. */
interface TombSource {
  id: string;
  stoneName: string;
  gender: string | null;
  generation: number | null;
  birthYear: number | null;
  deathYear: number | null;
  prepared: boolean;
  style: TombStyle;
  incenseBurning: boolean;
  laid?: Laid | null;
  faith: Faith | null;
  options: TombOptions;
  portrait: string | null;
  anniversary: { label: string } | null;
  partner: { stoneName: string; birthYear: number | null; deathYear: number | null; prepared: boolean; faith: Faith | null; portrait: string | null; anniversary: string | null } | null;
}

type Translate = (key: "generation" | "anniversaryOn", values: Record<string, string | number>) => string;

const years = (from: number | null, to: number | null, alive: boolean) =>
  from || to ? `${from ?? "?"} – ${to ?? (alive ? "" : "?")}` : "";

export function tombOf(grave: TombSource, t: Translate): TombData {
  const { partner } = grave;
  return {
    id: grave.id,
    style: grave.style,
    options: grave.options,
    name: grave.stoneName,
    prepared: grave.prepared,
    faith: grave.faith,
    portrait: grave.portrait,
    burning: grave.incenseBurning,
    laid: grave.laid,
    lines: [
      grave.generation ? t("generation", { number: grave.generation }) : "",
      years(grave.birthYear, grave.deathYear, grave.prepared),
      grave.anniversary ? t("anniversaryOn", { date: grave.anniversary.label }) : "",
    ],
    partner: partner && {
      name: partner.stoneName,
      prepared: partner.prepared,
      faith: partner.faith,
      portrait: partner.portrait,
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
