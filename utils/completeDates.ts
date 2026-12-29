import { lunarToSolar, solarToLunar } from "@/utils/dateConversion";

type Fields = Record<string, unknown>;
const PARTS = ["year", "month", "day"] as const;

/**
 * Dates of a person as they come from a photo, a file or another app: whoever has
 * a date of death has died, and a full date is kept in both calendars.
 * Whatever the sender said itself stays.
 */
export function completeDates(given: Fields): Fields {
  const fields = { ...given };
  for (const event of ["birth", "death"] as const) {
    const read = (prefix: string) => PARTS.map((part) => Number(fields[`${prefix}_${part}`]) || 0);
    const [year, month, day] = read(event);
    const lunar = read(`lunar_${event}`);
    if (event === "death" && fields.is_deceased === undefined && [year, month, day, ...lunar].some(Boolean)) fields.is_deceased = true;
    if (year && month && day && !lunar.some(Boolean)) {
      const found = solarToLunar(year, month, day);
      if (found) {
        Object.assign(fields, {
          [`lunar_${event}_year`]: found.year,
          [`lunar_${event}_month`]: found.month,
          [`lunar_${event}_day`]: found.day,
          [`lunar_${event}_is_leap_month`]: found.isLeapMonth,
        });
      }
    } else if (lunar.every(Boolean) && !month && !day) {
      const found = lunarToSolar(lunar[0], lunar[1], lunar[2], Boolean(fields[`lunar_${event}_is_leap_month`]));
      if (found) for (const part of PARTS) fields[`${event}_${part}`] = found[part];
    }
  }
  return fields;
}
