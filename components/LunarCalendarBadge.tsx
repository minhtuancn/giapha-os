import { MoonStars, Sun, YinYang } from "@phosphor-icons/react/ssr";
import { getLunarDate, getCanChiDay, getHoangDaoDay } from "@/utils/canChi";
import { useTranslations } from "next-intl";

export default function LunarCalendarBadge() {
  const t = useTranslations("landing");
  const now = new Date();
  const lunar = getLunarDate(now);
  const dayCanChi = getCanChiDay(now);
  const isHoangDao = getHoangDaoDay(now);

  const weekdays = [t("weekdaySunday"), t("weekdayMonday"), t("weekdayTuesday"), t("weekdayWednesday"), t("weekdayThursday"), t("weekdayFriday"), t("weekdaySaturday")];
  const weekday = weekdays[now.getDay()];
  const dd = String(now.getDate()).padStart(2, "0");
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const yyyy = now.getFullYear();

  return (
    <div className="bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 shadow-sm rounded-xl px-5 py-3 flex items-center justify-center gap-3 text-sm font-medium text-stone-700 dark:text-stone-300 mx-auto max-w-2xl">
      <span className="flex items-center gap-1.5 shrink-0">
        <Sun weight="duotone" className="size-5 text-amber-500" />
        {t("calendarSolar")}: {weekday}, {dd}/{mm}/{yyyy}
      </span>
      <span className="text-stone-300 dark:text-stone-500 hidden sm:inline">|</span>
      <span className="flex items-center gap-1.5 shrink-0">
        <MoonStars weight="duotone" className="size-5 text-teal-600 dark:text-teal-400" />
        {t("calendarLunar")}: {lunar.day}/{lunar.month}{lunar.isLeap ? ` ${t("calendarLeap")}` : ""} &middot; {lunar.canChiYear}
      </span>
      <span className="text-stone-300 dark:text-stone-500 hidden sm:inline">|</span>
      <span className="flex items-center gap-1.5 shrink-0 text-teal-600 dark:text-teal-400">
        <YinYang weight="duotone" className="size-5" />
        {t("calendarDay", { day: dayCanChi })} {isHoangDao ? `— ${t("calendarAuspicious")}` : ""}
      </span>
    </div>
  );
}
