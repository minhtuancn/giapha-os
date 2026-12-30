/** Days as written, YYYY-MM-DD, and the answers to them; shared by the server and the page. */

const OFFSET = 7 * 3_600_000;

/** The day of a moment in Vietnam, which has one time zone and no summer time. */
export const dayInVietnam = (moment: string | Date | number) => new Date(new Date(moment).getTime() + OFFSET).toISOString().slice(0, 10);

/** The day of a date made from year, month and day on this machine. */
export const localDay = (date: Date) => [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");

export interface ReplySummary {
  /** People who come, with those they bring. */
  coming: number;
  mine: { isComing: boolean; guests: number } | null;
  people: Array<{ id: string; name: string | null; isComing: boolean; guests: number }>;
}

export const replyKey = (subject: string, occursOn: string) => `${subject}|${occursOn}`;

/** The most people one account may announce. */
export const MOST_GUESTS = 50;
