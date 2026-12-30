// What a visitor brings to a grave.

export const GIFTS = ["incense", "candle", "flower", "fruit", "tea", "condolence"] as const;
export type Gift = (typeof GIFTS)[number];
export const isGift = (value: unknown): value is Gift => GIFTS.includes(value as Gift);

/** White and yellow for mourning, lotus for the pure, red roses for thanks; with their colour in the 3D scene. */
export const FLOWERS = { chrysanthemum: "#f2c14e", lotus: "#f29ab2", lily: "#fbfaf4", rose: "#b3202c" } as const;
export type Flower = keyof typeof FLOWERS;
export const isFlower = (value: unknown): value is Flower => typeof value === "string" && Object.hasOwn(FLOWERS, value);

/** Flowers and fruit lie at the grave this long. */
export const FRESH_DAYS = 7;

export interface Respects {
  kind: Gift;
  offering: Flower | "";
  message: string;
}

/** Null when it is none of the known gifts, or words without words. */
export function readRespects(value: unknown): Respects | null {
  const from = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  const kind = from.kind ?? "incense";
  if (!isGift(kind)) return null;
  const message = typeof from.message === "string" ? from.message.trim().slice(0, 500) : "";
  if (kind === "condolence" && !message) return null;
  return { kind, message, offering: kind !== "flower" ? "" : isFlower(from.offering) ? from.offering : "chrysanthemum" };
}

/** What lies at a grave now, for its picture. */
export interface Laid {
  flower: Flower | null;
  fruit: boolean;
  tea: boolean;
  candle: boolean;
}

/** From all that was brought, the newest flowers and what is still fresh. */
export function laidNow(gifts: Array<{ kind?: string | null; offering?: string | null; created_at: string | Date }>, now = Date.now()): Laid | null {
  const fresh = gifts.filter(({ created_at }) => now - new Date(created_at).getTime() < FRESH_DAYS * 86_400_000).sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  if (!fresh.length) return null;
  const has = (kind: Gift, hours = FRESH_DAYS * 24) => fresh.some((gift) => gift.kind === kind && now - new Date(gift.created_at).getTime() < hours * 3_600_000);
  const flowers = fresh.find(({ kind }) => kind === "flower");
  const laid: Laid = { flower: flowers ? (isFlower(flowers.offering) ? flowers.offering : "chrysanthemum") : null, fruit: has("fruit"), tea: has("tea", 24), candle: has("candle", 24) };
  return laid.flower || laid.fruit || laid.tea || laid.candle ? laid : null;
}

export const OCCASIONS = ["usual", "anniversary", "thanhMinh", "newYear", "mourning", "martyr"] as const;
export type Occasion = (typeof OCCASIONS)[number];
/** So many sentences are suggested for each, `visitWords.<occasion>.<number>` in the messages. */
export const WORDS_EACH = 4;

/** What lies at a tomb two share; of their flowers those of the first. */
export function laidTogether(all: Array<Laid | null | undefined>): Laid | null {
  const [first, ...others] = all.filter((laid) => laid != null);
  if (!first) return null;
  return others.reduce((both, laid) => ({ flower: both.flower ?? laid.flower, fruit: both.fruit || laid.fruit, tea: both.tea || laid.tea, candle: both.candle || laid.candle }), first);
}
