import { Lunar, Solar } from "lunar-javascript";

const DAY = 86_400_000;

/** The next day on which a family remembers its founder; it is set in the lunar calendar. */
export function nextAncestorDay(lunarMonth: number, lunarDay: number, now = new Date()): { daysUntil: number; label: string } | null {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const year = Solar.fromYmd(today.getFullYear(), today.getMonth() + 1, today.getDate()).getLunar().getYear();
  for (let ahead = 0; ahead <= 2; ahead++) {
    try {
      const solar = Lunar.fromYmd(year + ahead, lunarMonth, lunarDay).getSolar();
      const day = new Date(solar.getYear(), solar.getMonth() - 1, solar.getDay());
      if (day >= today) {
        return { daysUntil: Math.round((day.getTime() - today.getTime()) / DAY), label: `${String(lunarDay).padStart(2, "0")}/${String(lunarMonth).padStart(2, "0")} ÂL` };
      }
    } catch {
      // The 30th is missing from some months: then the year after.
    }
  }
  return null;
}
