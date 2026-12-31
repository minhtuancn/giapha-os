import "server-only";
import { getDb } from "@/lib/db";
import { isMissingRowError } from "@/lib/db/types";
import { passOn } from "@/lib/family/kin";
import { changesOf } from "@/lib/history/changes";
import type { AuthResult } from "@/utils/api/auth";
import { logAudit } from "@/utils/auditLog";
import { completeDates } from "@/utils/completeDates";

/** What may be written to a person's record. */
export const PERSON_FIELDS = [
  "full_name", "gender", "birth_year", "birth_month", "birth_day", "birth_hour",
  "death_year", "death_month", "death_day",
  "lunar_birth_year", "lunar_birth_month", "lunar_birth_day", "lunar_birth_is_leap_month",
  "lunar_death_year", "lunar_death_month", "lunar_death_day", "lunar_death_is_leap_month",
  "is_deceased", "is_in_law", "birth_order", "generation",
  "other_names", "place_of_birth", "avatar_url", "note",
  "birth_name", "common_name", "saint_name",
  "religion", "religious_title", "civil_title",
  "career_description", "privacy_level", "branch_id",
  "marital_status", "national_id",
  "occupation_detail", "company", "position",
  "education_level", "school_name", "achievements",
  "hobbies", "last_words", "social_links",
  "address", "email",
];

type Row = Record<string, any>;

/**
 * Saves a correction to a person the caller may edit: into the record, the
 * history of the family and the caller's other families, and to its webhooks.
 * Whether the caller may do so is for the caller of this function to check.
 * With `unless`, nothing is written if these columns no longer say what they say
 * in `existing`: compared by the database in the same statement.
 */
export async function updatePerson(auth: AuthResult, existing: Row, given: Row, unless: { changed?: string[] } = {}): Promise<{ person: Row } | { error: string }> {
  const values = valuesOf(given);
  let write = getDb(existing.family_id).from("persons").update(values).eq("id", existing.id);
  for (const column of unless.changed ?? []) write = write.eq(column, existing[column] ?? null);
  const { data: person, error } = await write.select("*").single();
  if (error && unless.changed && isMissingRowError(error)) return { error: "CHANGED" };
  if (error || !person) return { error: error ? "DB_ERROR" : "NOT_FOUND" };

  await announceUpdate(auth, existing, person);
  return { person };
}

/** The columns of a correction that a person record takes, its dates made whole. */
export function valuesOf(given: Row): Row {
  const values = completeDates(Object.fromEntries(PERSON_FIELDS.filter((key) => key in given).map((key) => [key, given[key]])));
  if (typeof values.full_name === "string") values.full_name = values.full_name.trim();
  return values;
}

/** Tells the history of the family, the caller's other families and the webhooks of a correction already written. */
export async function announceUpdate(auth: AuthResult, existing: Row, person: Row): Promise<void> {
  const changes = changesOf(existing, person);
  if (changes.length) await logAudit({ userId: auth.userId, familyId: person.family_id }, { personId: person.id, personName: person.full_name, action: "update", changes });
  await passOn(auth, existing, person);
  try {
    const { dispatchEvent } = await import("@/lib/webhooks/dispatcher");
    void dispatchEvent(person.family_id, "member.updated", person);
  } catch (webhookError) {
    console.error("[persons] A webhook was not sent:", webhookError);
  }
}
