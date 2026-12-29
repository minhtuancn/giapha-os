/** What changed in a member's record, as shown on the history page. */

export interface Change {
  field: string;
  /** Null for private details: the history says that they changed, not to what. */
  before: string | null;
  after: string | null;
}

type Row = Record<string, unknown>;

/** Columns that read as one thing. Lunar dates follow from the others, except the anniversary. */
const DATES = { birth: "birth", death: "death", lunar_death: "lunar_death" } as const;
const PRIVATE = new Set(["national_id", "address", "email", "social_links", "avatar_url"]);
const SINGLE = [
  "full_name", "gender", "is_deceased", "is_in_law", "birth_order", "generation", "other_names", "place_of_birth", "note",
  "birth_name", "common_name", "saint_name", "religion", "religious_title", "civil_title", "career_description", "privacy_level",
  "marital_status", "occupation_detail", "company", "position", "education_level", "school_name", "achievements", "hobbies", "last_words",
  "national_id", "address", "email", "social_links", "avatar_url", "branch_id",
];
export const HISTORY_FIELDS = [...Object.keys(DATES), ...SINGLE];
const LONGEST = 200;

const text = (value: unknown): string | null => {
  if (value === null || value === undefined || value === "" || value === false) return null;
  if (typeof value === "object") return Object.keys(value).length ? JSON.stringify(value) : null;
  return String(value).slice(0, LONGEST);
};
const date = (row: Row, name: string) =>
  [row[`${name}_day`], row[`${name}_month`], row[`${name}_year`]].some((part) => part != null)
    ? [row[`${name}_day`], row[`${name}_month`], row[`${name}_year`]].map((part) => part ?? "?").join("/")
    : null;

/** Forms send every field back; only those that differ count. */
export function changesOf(before: Row, after: Row): Change[] {
  const pairs: Array<[string, string | null, string | null]> = [
    ...Object.keys(DATES).map((name): [string, string | null, string | null] => [name, date(before, name), date(after, name)]),
    ...SINGLE.map((name): [string, string | null, string | null] => [name, text(before[name]), text(after[name])]),
  ];
  return pairs
    .filter(([, was, is]) => was !== is)
    // An id says nothing to a reader.
    .map(([field, was, is]) => (PRIVATE.has(field) || field === "branch_id" ? { field, before: null, after: null } : { field, before: was, after: is }));
}
