import { z } from "zod";
import { lunarToSolar, solarToLunar } from "@/lib/calendar/lunar";
import { FAITH_NAMES, faithOf, isUnknownFaith } from "./words";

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
  /** Of a change of many: whose records were written, and whether that was taken back. */
  saved?: string[];
  undone?: true;
  /** Records left alone: somebody else changed them in the meantime. */
  left?: number;
}

/** For the model, so that it knows what came of what it suggested. Without names. */
export function outcomeOf(proposal: Proposal): string {
  const what = { add: "thêm một người", change: "sửa một người", many: "sửa nhiều người", link: "nối hai người", unlink: "gỡ quan hệ", event: "tạo sự kiện", grave: "ghi mộ phần", merge: "gộp hai hồ sơ trùng" }[proposal.kind];
  const { done } = proposal;
  if (!done) return `${what}${proposal.kind === "many" ? ` (${proposal.rows.length})` : ""}: chưa lưu`;
  if (done.saved) return `${what}: ${done.undone ? "đã lưu rồi hoàn tác" : `đã lưu ${done.saved.length}`}${done.left ? `, ${done.left} chưa lưu được` : ""}`;
  return `${what}: ${done.person || done.event ? "đã lưu" : "người dùng đã bỏ qua"}`;
}

/** One record of a change of many: what it says now, and what it should say. */
export interface Row {
  id: string;
  name: string;
  about: string;
  before: Fields;
  fields: Fields;
}
/** Records in one card; more can no longer be looked through. */
export const MOST_ROWS = 300;

/** A change the assistant suggests. Nothing is saved until the user agrees to it. */
export type Proposal = { id: string; done?: Done } & (
  | { kind: "add"; person: Fields; links: Array<Who & { role: LinkRole }>; same: Option[] }
  /** `review`: from someone who may not edit; it goes to those who may. */
  | { kind: "change"; who: Who; fields: Fields; branches?: Record<string, string>; review?: true }
  | { kind: "event"; event: EventFields }
  /** Written together, and only where the record still says `before`. `branches` names the ids in the rows. */
  | { kind: "many"; rows: Row[]; branches?: Record<string, string> }
  /** `other` is the parent, spouse or child of `who`. */
  | { kind: "link"; role: LinkRole; who: Who; other: Who; adopted?: true }
  /** Where somebody is buried; what is not said stays as it was. */
  | { kind: "grave"; who: Who; grave: GraveFields }
  /** A wrong link between two people; both stay. */
  | { kind: "unlink"; role: LinkRole; linkId: string; who: Option; other: Option }
  /** Two records of one person: `drop` goes into `keep`, unless the user keeps the other. */
  | { kind: "merge"; keep: Option; drop: Option }
);

// Models write "1920" as often as 1920, and "" for what they do not know.
const blank = (value: unknown) => (value === "" || value === null || value === "null" ? undefined : value);
// A number a model fills in only because the field is there: 0 where 0 means nothing, or spaces.
const number = (min: number, max: number) =>
  z.preprocess((value) => {
    const given = blank(typeof value === "string" ? value.trim() : value);
    return given === "" || (min > 0 && (given === 0 || given === "0")) ? undefined : given;
  }, z.coerce.number().int().min(min).max(max).optional());
const text = (max: number) => z.preprocess(blank, z.string().trim().max(max).optional());
const flag = z.preprocess((value) => (value === "true" ? true : value === "false" ? false : blank(value)), z.boolean().optional());
const thisYear = () => new Date().getFullYear();

export const details = z.object({
  gender: z.preprocess(blank, z.enum(["male", "female", "other"]).optional()),
  birth_year: number(1, 2200),
  birth_month: number(1, 12),
  birth_day: number(1, 31),
  birth_date_is_lunar: flag,
  birth_hour: number(0, 23),
  birth_order: number(1, 30),
  death_year: number(1, 2200),
  death_month: number(1, 12),
  death_day: number(1, 31),
  death_date_is_lunar: flag,
  is_deceased: flag,
  other_names: text(200),
  place_of_birth: text(300),
  address: text(500),
  occupation_detail: text(300),
  note: text(2000),
  religion: z.preprocess((value) => (typeof value === "string" ? (isUnknownFaith(value) ? undefined : (faithOf(value) ?? value)) : blank(value)), z.enum(FAITH_NAMES).optional()),
  saint_name: text(200),
  birth_name: text(200),
  common_name: text(200),
  religious_title: text(200),
  civil_title: text(200),
  company: text(300),
  position: text(300),
  education_level: text(200),
  school_name: text(300),
  career_description: text(3000),
  hobbies: text(500),
  last_words: text(2000),
  is_in_law: flag,
  generation: number(1, 100),
});
/** What can be emptied again. A date goes with all its parts. */
export const CLEARABLE = [
  "birth_date", "death_date", "birth_hour", "birth_order", "other_names", "place_of_birth", "address", "occupation_detail", "note", "religion", "saint_name", "birth_name", "common_name", "religious_title",
  "civil_title", "company", "position", "education_level", "school_name", "career_description", "hobbies", "last_words", "branch",
] as const;
const DATE = ["year", "month", "day"].flatMap((part) => ["", "lunar_"].map((calendar) => [calendar, part] as const));
export const dateColumns = (event: "birth" | "death") => DATE.map(([calendar, part]) => `${calendar}${event}_${part}`);

export function cleared(wanted: ReadonlyArray<(typeof CLEARABLE)[number]>): Fields {
  const empty = (columns: string[]) => columns.map((column) => [column, null] as const);
  return Object.fromEntries(wanted.flatMap((key) => (key === "birth_date" ? empty(dateColumns("birth")) : key === "death_date" ? empty(dateColumns("death")) : empty([key === "branch" ? "branch_id" : key]))));
}
/** An event as its form sends it; models say `date`. */
export const eventFields = z
  .object({ name: z.string().trim().min(1).max(255), date: z.preprocess(blank, z.iso.date().optional()), lunar_day: number(1, 30), lunar_month: number(1, 12), location: text(300), content: text(2000) })
  .transform(({ date, ...event }) => ({ ...event, ...(date && { event_date: date }) }));
export const graveFields = z.object({
  cemetery_name: text(300),
  cemetery_address: text(500),
  gps_lat: z.preprocess(blank, z.coerce.number().min(-90).max(90).optional()),
  gps_lng: z.preprocess(blank, z.coerce.number().min(-180).max(180).optional()),
  epitaph: text(1000),
});
export type GraveFields = z.infer<typeof graveFields>;
export type EventFields = z.infer<typeof eventFields>;
export type Details = z.infer<typeof details>;

/** Both calendars, as the member form stores them. Says what is wrong with a date that cannot be. */
export function personFields(given: Details): Fields {
  const { death_date_is_lunar: lunar, birth_date_is_lunar: lunarBirth, death_year: year, death_month: month, death_day: day, ...rest } = given;
  const fields: Fields = Object.fromEntries(Object.entries(rest).filter(([, value]) => value !== undefined)) as Fields;
  if ((given.birth_year ?? 0) > thisYear() || (year ?? 0) > thisYear()) throw new Error("Năm ở tương lai, hãy hỏi lại người dùng.");
  if (given.birth_year && year && year < given.birth_year) throw new Error("Năm mất trước năm sinh, hãy hỏi lại người dùng.");
  if (lunarBirth && (given.birth_month || given.birth_day)) {
    const { birth_year, birth_month, birth_day } = given;
    delete fields.birth_month;
    delete fields.birth_day;
    if (birth_month) fields.lunar_birth_month = birth_month;
    if (birth_day) fields.lunar_birth_day = birth_day;
    if (birth_year && birth_month && birth_day) {
      const solar = lunarToSolar({ year: birth_year, month: birth_month, day: birth_day, isLeapMonth: false });
      Object.assign(fields, { lunar_birth_year: birth_year, birth_year: solar.year, birth_month: solar.month, birth_day: solar.day });
    }
  } else if (given.birth_year && given.birth_month && given.birth_day) {
    const date = solarToLunar({ year: given.birth_year, month: given.birth_month, day: given.birth_day });
    Object.assign(fields, { lunar_birth_year: date.year, lunar_birth_month: date.month, lunar_birth_day: date.day, lunar_birth_is_leap_month: date.isLeapMonth });
  }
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
