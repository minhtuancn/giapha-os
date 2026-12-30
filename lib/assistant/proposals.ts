import { z } from "zod";
import { lunarToSolar, solarToLunar } from "@/lib/calendar/lunar";

/** Someone the user may have meant. */
export interface Option {
  id: string;
  name: string;
  about: string;
  generation: number | null;
  branch_id: string | null;
}

/** A person already in the tree, or one proposed earlier in the same talk (`draft`). */
export interface Who {
  name: string;
  options: Option[];
  draft?: string;
}

export type LinkRole = "parent" | "spouse" | "child";
export type Fields = Record<string, string | number | boolean | null>;

/** What became of a proposal: the person it wrote to, or null when the user set it aside. */
export interface Done {
  person: Pick<Option, "id" | "generation" | "branch_id"> | null;
  /** An event was saved, which is no person. */
  event?: true;
}

/** A change the assistant suggests. Nothing is saved until the user agrees to it. */
export type Proposal = { id: string; done?: Done } & (
  | { kind: "add"; person: Fields; links: Array<Who & { role: LinkRole }>; same: Option[] }
  /** `review`: from someone who may not edit; it goes to those who may. */
  | { kind: "change"; who: Who; fields: Fields; review?: true }
  | { kind: "event"; event: EventFields }
  /** `other` is the parent, spouse or child of `who`. */
  | { kind: "link"; role: LinkRole; who: Who; other: Who }
);

// Models write "1920" as often as 1920, and "" for what they do not know.
const blank = (value: unknown) => (value === "" || value === null || value === "null" ? undefined : value);
const number = (min: number, max: number) => z.preprocess(blank, z.coerce.number().int().min(min).max(max).optional());
const text = (max: number) => z.preprocess(blank, z.string().trim().max(max).optional());
const flag = z.preprocess((value) => (value === "true" ? true : value === "false" ? false : blank(value)), z.boolean().optional());
const thisYear = () => new Date().getFullYear();

export const details = z.object({
  birth_year: number(1, 2200),
  birth_month: number(1, 12),
  birth_day: number(1, 31),
  birth_order: number(1, 30),
  death_year: number(1, 2200),
  death_month: number(1, 12),
  death_day: number(1, 31),
  death_date_is_lunar: flag,
  is_deceased: flag,
  other_names: text(200),
  place_of_birth: text(300),
  occupation_detail: text(300),
  note: text(2000),
});
/** An event as its form sends it; models say `date`. */
export const eventFields = z
  .object({ name: z.string().trim().min(1).max(255), date: z.preprocess(blank, z.iso.date().optional()), lunar_day: number(1, 30), lunar_month: number(1, 12), location: text(300), content: text(2000) })
  .transform(({ date, ...event }) => ({ ...event, ...(date && { event_date: date }) }));
export type EventFields = z.infer<typeof eventFields>;
export type Details = z.infer<typeof details>;

/** Both calendars, as the member form stores them. Says what is wrong with a date that cannot be. */
export function personFields(given: Details): Fields {
  const { death_date_is_lunar: lunar, death_year: year, death_month: month, death_day: day, ...rest } = given;
  const fields: Fields = Object.fromEntries(Object.entries(rest).filter(([, value]) => value !== undefined)) as Fields;
  if ((given.birth_year ?? 0) > thisYear() || (year ?? 0) > thisYear()) throw new Error("Năm ở tương lai, hãy hỏi lại người dùng.");
  if (given.birth_year && year && year < given.birth_year) throw new Error("Năm mất trước năm sinh, hãy hỏi lại người dùng.");
  if (!year && !month && !day) return fields;
  fields.is_deceased = true;
  if (lunar) {
    if (month) fields.lunar_death_month = month;
    if (day) fields.lunar_death_day = day;
    if (year) fields.death_year = year;
    if (year && month && day) {
      const solar = lunarToSolar({ year, month, day, isLeapMonth: false });
      Object.assign(fields, { lunar_death_year: year, death_year: solar.year, death_month: solar.month, death_day: solar.day });
    }
  } else {
    if (year) fields.death_year = year;
    if (month) fields.death_month = month;
    if (day) fields.death_day = day;
    if (year && month && day) {
      const date = solarToLunar({ year, month, day });
      Object.assign(fields, { lunar_death_year: date.year, lunar_death_month: date.month, lunar_death_day: date.day, lunar_death_is_leap_month: date.isLeapMonth });
    }
  }
  return fields;
}
