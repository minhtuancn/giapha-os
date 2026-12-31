import "server-only";
import { z } from "zod";
import { MOST_ROWS } from "@/lib/assistant/proposals";
import { getDb } from "@/lib/db";
import type { AuthResult } from "@/utils/api/auth";
import { updatePerson } from "./update";

const whole = (least: number, most: number) => z.number().int().min(least).max(most).nullable();
const words = (most: number) => z.string().trim().max(most).nullable();
const dates = Object.fromEntries(
  ["birth", "death", "lunar_birth", "lunar_death"].flatMap((event) => [
    [`${event}_year`, whole(1, 2200)],
    [`${event}_month`, whole(1, 12)],
    [`${event}_day`, whole(1, 31)],
  ]),
);
/** What may be written to several people at once: facts of a genealogy, no private details. */
export const correction = z
  .object({
    ...dates,
    lunar_birth_is_leap_month: z.boolean().nullable(),
    lunar_death_is_leap_month: z.boolean().nullable(),
    birth_hour: whole(0, 23),
    birth_order: whole(1, 30),
    generation: whole(1, 100),
    full_name: z.string().trim().min(1).max(200),
    gender: z.enum(["male", "female", "other"]),
    is_deceased: z.boolean(),
    is_in_law: z.boolean(),
    religion: words(100),
    branch_id: z.guid().nullable(),
    other_names: words(200), birth_name: words(200), common_name: words(200), saint_name: words(200), religious_title: words(200), civil_title: words(200), education_level: words(200),
    place_of_birth: words(300), address: words(500), occupation_detail: words(300), company: words(300), position: words(300), school_name: words(300),
    hobbies: words(500), last_words: words(2000), note: words(20_000), career_description: words(20_000),
  })
  .partial()
  .strict();
const value = z.union([z.string().max(20_000), z.number(), z.boolean(), z.null()]);
export const corrections = z.array(z.object({ id: z.guid(), fields: correction, before: z.record(z.string().max(60), value) }).refine(({ fields, before }) => Object.keys(fields).every((column) => column in before) && Object.keys(before).every((column) => column in correction.shape))).min(1).max(MOST_ROWS);
export type Corrections = z.infer<typeof corrections>;

export interface Outcome {
  saved: string[];
  /** Somebody changed these in the meantime, or they are gone; they were left alone. */
  changed: string[];
  failed: string[];
}

const same = (a: unknown, b: unknown) => (a ?? null) === (b ?? null) || ((a ?? "") === "" && (b ?? "") === "") || ((a ?? false) === false && (b ?? false) === false);

/**
 * Corrects several people of one family, each through `updatePerson`, so that
 * every one has its line in the history. A record that no longer says what the
 * reader was shown is left as it is.
 */
export async function updateMany(auth: AuthResult, familyId: string, rows: Corrections): Promise<Outcome | { error: "branch" }> {
  const db = getDb(familyId);
  const branches = [...new Set(rows.flatMap(({ fields }) => fields.branch_id ?? []))];
  if (branches.length) {
    const { data } = await db.from("branches").select("id").in("id", branches).execute();
    if ((data ?? []).length !== branches.length) return { error: "branch" };
  }
  const outcome: Outcome = { saved: [], changed: [], failed: [] };
  // One after another: each also writes to the history and to the other families of the caller.
  for (const { id, fields, before } of rows) {
    const { data: person } = await db.from("persons").select("*").eq("id", id).maybeSingle();
    if (!person || Object.entries(before).some(([column, was]) => !same(person[column], was))) {
      outcome.changed.push(id);
      continue;
    }
    const result = await updatePerson(auth, person, fields, { changed: Object.keys(before) }).catch(() => ({ error: "DB_ERROR" }));
    outcome[!("error" in result) ? "saved" : result.error === "CHANGED" ? "changed" : "failed"].push(id);
  }
  return outcome;
}
