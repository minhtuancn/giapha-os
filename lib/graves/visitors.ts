import type { Redis } from "ioredis";
import { z } from "zod";

/** Who is in a cemetery right now. Kept for seconds in Redis and never written down. */
export interface Visitor {
  /** Tells figures apart; not the id of the account. */
  id: string;
  name: string;
  gender: string | null;
  x: number;
  z: number;
  /** Which way they look, in radians. */
  yaw: number;
  /** The grave where they lit incense during this visit. */
  lit: string | null;
  me?: true;
}

/** Without a sign of life for this long, somebody has left. */
export const GONE_MS = 12_000;
/** More figures than this would only hide the graves. */
const MAX_SHOWN = 30;

const metres = z.number().min(-500).max(500);
export const visitInput = z.object({
  /** The cemetery as the page groups the graves. */
  place: z.string().trim().max(300),
  /** Where I stand; null while I only look and am not shown to others. */
  me: z.object({ x: metres, z: metres, yaw: z.number().min(-1000).max(1000), lit: z.guid().nullable() }).nullable(),
});
export type Visit = z.infer<typeof visitInput>;

type Stored = Omit<Visitor, "id" | "me"> & { at: number };

const keyOf = (family: string, place: string) => `visitors:${family}:${place}`;
const round = (value: number) => Math.round(value * 100) / 100;

/** Notes where I am, or that I do not want to be seen, and tells who else is there. */
export async function meet(redis: Redis, family: string, user: { id: string; tag: (id: string) => string; who: () => Promise<{ name: string; gender: string | null }> }, { place, me }: Visit, now = Date.now()): Promise<Visitor[]> {
  const key = keyOf(family, place);
  if (me) {
    const mine: Stored = { ...(await user.who()), x: round(me.x), z: round(me.z), yaw: round(me.yaw), lit: me.lit, at: now };
    await redis.hset(key, user.id, JSON.stringify(mine));
    await redis.expire(key, 60);
  } else {
    await redis.hdel(key, user.id);
  }

  const visitors: Visitor[] = [];
  const gone: string[] = [];
  for (const [id, text] of Object.entries(await redis.hgetall(key))) {
    const { at, ...visitor } = JSON.parse(text) as Stored;
    if (now - at > GONE_MS) gone.push(id);
    else visitors.push({ id: user.tag(id), ...visitor, ...(id === user.id && { me: true as const }) });
  }
  if (gone.length) await redis.hdel(key, ...gone);
  // Always the same ones, and oneself among them.
  return visitors.sort((a, b) => Number(Boolean(b.me)) - Number(Boolean(a.me)) || a.id.localeCompare(b.id)).slice(0, MAX_SHOWN);
}

/** How many are to be seen in each of these cemeteries now. */
export async function countVisitors(redis: Redis, family: string, places: string[], now = Date.now()): Promise<Record<string, number>> {
  const counts = await Promise.all(
    places.map(async (place) => {
      const here = await redis.hvals(keyOf(family, place));
      return [place, here.filter((text) => now - (JSON.parse(text) as Stored).at <= GONE_MS).length] as const;
    }),
  );
  return Object.fromEntries(counts.filter(([, count]) => count > 0));
}
