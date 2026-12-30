import { randomInt } from "node:crypto";
import { getDb } from "@/lib/db";

/** Where the browser of somebody new keeps who sent them, for a month. */
export const REFERRAL_COOKIE = "referral";
export const REFERRAL_DAYS = 30;

// Without letters and digits that look alike: codes are also read out.
const LETTERS = "abcdefghjkmnpqrstuvwxyz23456789";
export const isReferralCode = (value: unknown): value is string => typeof value === "string" && /^[a-z2-9]{8}$/.test(value);

/** The code of a user's link, made when it is first asked for. */
export async function referralCodeOf(userId: string): Promise<string> {
  const db = getDb();
  const read = async () => ((await db.from("profiles").select("referral_code").eq("id", userId).maybeSingle()).data?.referral_code as string | null) ?? null;
  const known = await read();
  if (known) return known;
  const code = Array.from({ length: 8 }, () => LETTERS[randomInt(LETTERS.length)]).join("");
  // `in` makes it an update of many, which may ask for an empty column.
  await db.from("profiles").update({ referral_code: code }).in("id", [userId]).eq("referral_code", null).execute();
  // Asked for twice at once, the first code counts.
  const kept = await read();
  if (!kept) throw new Error("The referral code cannot be saved");
  return kept;
}

/** Whose link brought somebody, from the code in their browser. */
export async function referrerOf(code: unknown): Promise<string | null> {
  if (!isReferralCode(code)) return null;
  const { data } = await getDb().from("profiles").select("id").eq("referral_code", code).eq("is_active", true).maybeSingle();
  return (data?.id as string | undefined) ?? null;
}

export async function broughtBy(userId: string): Promise<number> {
  const { count } = await getDb().from("profiles").select("id", { count: "exact", head: true }).eq("referred_by", userId).execute();
  return count ?? 0;
}
