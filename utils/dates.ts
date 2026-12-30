/** How dates are written: chosen on the preferences page, kept in a cookie. */
export const DATE_STYLES = ["DD/MM/YYYY", "MM/DD/YYYY", "YYYY-MM-DD"] as const;
export const CLOCKS = ["24", "12"] as const;
export type DateStyle = (typeof DATE_STYLES)[number];
export type Clock = (typeof CLOCKS)[number];
export interface Display {
  date: DateStyle;
  clock: Clock;
}
export const DISPLAY_COOKIE = "display";
export const USUAL: Display = { date: "DD/MM/YYYY", clock: "24" };

export const writeDisplay = ({ date, clock }: Display) => `${DATE_STYLES.indexOf(date)}.${clock}`;

export function readDisplay(cookie: string | undefined, usual: Display = USUAL): Display {
  const [date, clock] = (cookie ?? "").split(".");
  return { date: DATE_STYLES[Number.parseInt(date, 10)] ?? usual.date, clock: CLOCKS.find((known) => known === clock) ?? usual.clock };
}

type When = string | number | Date | null | undefined;

/** Days and times as in Viet Nam, wherever the server or the reader is. */
export function dates({ date: style, clock }: Display) {
  const parts = (value: When) => {
    const date = value === null || value === undefined || value === "" ? null : new Date(value);
    if (!date || Number.isNaN(date.getTime())) return null;
    const { day, month, year, hour, minute } = Object.fromEntries(
      new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
        .formatToParts(date)
        .map(({ type, value: text }) => [type, text]),
    );
    return { day: style.replace("DD", day).replace("MM", month).replace("YYYY", year), hour, minute };
  };
  const time = (hour: string, minute: string) => (clock === "24" ? `${hour}:${minute}` : `${Number(hour) % 12 || 12}:${minute} ${Number(hour) < 12 ? "AM" : "PM"}`);
  return {
    day: (value: When): string => parts(value)?.day ?? "",
    moment: (value: When): string => {
      const at = parts(value);
      return at ? `${at.day} ${time(at.hour, at.minute)}` : "";
    },
  };
}
export type Dates = ReturnType<typeof dates>;
