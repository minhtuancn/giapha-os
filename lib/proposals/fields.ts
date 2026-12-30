// What a member can propose about a person, shared by the form, the server and the review page.

import { HISTORY_FIELDS } from "@/lib/history/changes";

/** One line of the form and of the review: a date is one, whatever columns hold it. */
export const DATE_PARTS = {
  birth: ["birth_day", "birth_month", "birth_year"],
  death: ["death_day", "death_month", "death_year"],
  lunar_death: ["lunar_death_day", "lunar_death_month", "lunar_death_year"],
} as const;
export type DateField = keyof typeof DATE_PARTS;

/** Text columns with the longest text they take. */
export const TEXTS = { full_name: 200, other_names: 200, place_of_birth: 300, note: 5000 } as const;
export type TextField = keyof typeof TEXTS;

const LIMITS: Record<string, [number, number]> = { day: [1, 31], month: [1, 12], year: [1, 2200] };
const DATE_COLUMNS = Object.values(DATE_PARTS).flat() as string[];
export const PROPOSED_COLUMNS = [...Object.keys(TEXTS), "gender", "birth_hour", "is_deceased", ...DATE_COLUMNS];

export type Values = Record<string, string | number | boolean | null>;
type Row = Record<string, unknown>;

/** Only what differs from the record and could be right; null when something cannot be. */
export function changedValues(given: Row, person: Row): Values | null {
  const values: Values = {};
  for (const [column, longest] of Object.entries(TEXTS)) {
    if (!(column in given)) continue;
    const text = String(given[column] ?? "").trim();
    if (text.length > longest || (column === "full_name" && !text)) return null;
    if (text !== String(person[column] ?? "").trim()) values[column] = text || null;
  }
  for (const column of [...DATE_COLUMNS, "birth_hour"]) {
    if (!(column in given)) continue;
    const value = given[column] === "" || given[column] === null ? null : Number(given[column]);
    const [least, most] = column === "birth_hour" ? [0, 23] : LIMITS[column.slice(column.lastIndexOf("_") + 1)];
    if (value !== null && !(Number.isInteger(value) && value >= least && value <= most)) return null;
    if (value !== (person[column] ?? null)) values[column] = value;
  }
  if ("gender" in given && given.gender !== person.gender) {
    if (!["male", "female", "other"].includes(String(given.gender))) return null;
    values.gender = String(given.gender);
  }
  if ("is_deceased" in given && Boolean(given.is_deceased) !== Boolean(person.is_deceased)) values.is_deceased = Boolean(given.is_deceased);
  return values;
}

/**
 * What is saved: a corrected day comes with all its parts, and with the lunar
 * date cleared unless that was corrected too, so that it is counted again.
 */
export function withCalendars(values: Values, record: Row): Row {
  const saved: Row = { ...values };
  for (const event of ["birth", "death"] as const) {
    const solar = DATE_PARTS[event].some((column) => column in values);
    const lunar = DATE_PARTS[event].some((column) => `lunar_${column}` in values);
    if (!solar && !lunar) continue;
    for (const column of DATE_PARTS[event]) {
      saved[column] = values[column] ?? (column in values ? null : record[column] ?? null);
      saved[`lunar_${column}`] = solar && !lunar ? null : (`lunar_${column}` in values ? values[`lunar_${column}`] : record[`lunar_${column}`] ?? null);
    }
    saved[`lunar_${event}_is_leap_month`] = !solar && Boolean(record[`lunar_${event}_is_leap_month`]);
  }
  return saved;
}

export interface Line {
  field: string;
  before: string | null;
  after: string | null;
}

const written = (row: Row, field: string): string | null => {
  if (field in DATE_PARTS) {
    const parts = DATE_PARTS[field as DateField].map((column) => row[column]);
    return parts.some((part) => part != null) ? parts.map((part) => part ?? "?").join("/") : null;
  }
  const value = row[field];
  return value === null || value === undefined || value === "" || value === false ? null : String(value);
};

/** The proposal as lines to read: what the record says, and what it should say. */
export function linesOf(values: Values, record: Row): Line[] {
  const after = { ...record, ...values };
  const fields = [...HISTORY_FIELDS, "birth_hour"].filter((field) => (field in DATE_PARTS ? DATE_PARTS[field as DateField].some((column) => column in values) : field in values));
  return fields.map((field) => ({ field, before: written(record, field), after: written(after, field) }));
}
