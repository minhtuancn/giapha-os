import { lunarToSolar, solarToLunar } from "@/utils/dateConversion";

type Part = number | "";

/** One day written in both calendars. Any part can be unknown (""). */
export interface DualDate {
  day: Part;
  month: Part;
  year: Part;
  lunarDay: Part;
  lunarMonth: Part;
  lunarYear: Part;
  lunarIsLeap: boolean;
}

export const EMPTY_DUAL_DATE: DualDate = {
  day: "",
  month: "",
  year: "",
  lunarDay: "",
  lunarMonth: "",
  lunarYear: "",
  lunarIsLeap: false,
};

/** Changes the solar date; once it is complete the lunar one follows. */
export function withSolar(
  date: DualDate,
  change: Partial<Pick<DualDate, "day" | "month" | "year">>,
): DualDate {
  const next = { ...date, ...change };
  const lunar = solarToLunar(next.year, next.month, next.day);
  if (!lunar) return next;
  return {
    ...next,
    lunarDay: lunar.day,
    lunarMonth: lunar.month,
    lunarYear: lunar.year,
    lunarIsLeap: lunar.isLeapMonth,
  };
}

/** Changes the lunar date; once it is complete the solar one follows. */
export function withLunar(
  date: DualDate,
  change: Partial<Pick<DualDate, "lunarDay" | "lunarMonth" | "lunarYear" | "lunarIsLeap">>,
): DualDate {
  const next = { ...date, ...change };
  const solar = lunarToSolar(next.lunarYear, next.lunarMonth, next.lunarDay, next.lunarIsLeap);
  return solar ? { ...next, ...solar } : next;
}

/** A stored date, with the calendar that is missing filled in from the other. */
export function completeDualDate(stored: Partial<{ [K in keyof DualDate]: DualDate[K] | null }>): DualDate {
  const date: DualDate = {
    day: stored.day || "",
    month: stored.month || "",
    year: stored.year || "",
    lunarDay: stored.lunarDay || "",
    lunarMonth: stored.lunarMonth || "",
    lunarYear: stored.lunarYear || "",
    lunarIsLeap: stored.lunarIsLeap ?? false,
  };
  const hasLunar = date.lunarDay !== "" && date.lunarMonth !== "" && date.lunarYear !== "";
  return hasLunar && (date.day === "" || date.month === "" || date.year === "")
    ? withLunar(date, {})
    : withSolar(date, {});
}
