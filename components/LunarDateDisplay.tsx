import { solarToLunar, formatLunarDisplay } from "@/lib/calendar/lunar";
import type { LunarDate } from "@/types";

interface Props {
  solarYear: number | null;
  solarMonth: number | null;
  solarDay: number | null;
  lunarYear: number | null;
  lunarMonth: number | null;
  lunarDay: number | null;
  isLeapMonth?: boolean;
  label?: string;
}

export default function LunarDateDisplay({
  solarYear, solarMonth, solarDay,
  lunarYear, lunarMonth, lunarDay,
  isLeapMonth = false,
  label,
}: Props) {
  const hasSolar = solarYear !== null && solarMonth !== null && solarDay !== null;
  const hasStoredLunar = lunarYear !== null && lunarMonth !== null && lunarDay !== null;

  if (!hasSolar && !hasStoredLunar) return null;

  let lunarDisplay: LunarDate | null = null;

  if (hasStoredLunar && hasSolar) {
    try {
      const computed = solarToLunar({ year: solarYear!, month: solarMonth!, day: solarDay! });
      lunarDisplay = {
        year: lunarYear!,
        month: lunarMonth!,
        day: lunarDay!,
        isLeapMonth,
        ganZhiYear: computed.ganZhiYear,
        ganZhiMonth: computed.ganZhiMonth,
        ganZhiDay: computed.ganZhiDay,
      };
    } catch {
      lunarDisplay = null;
    }
  } else if (hasSolar) {
    try {
      lunarDisplay = solarToLunar({ year: solarYear!, month: solarMonth!, day: solarDay! });
    } catch {
      lunarDisplay = null;
    }
  }

  const solarStr = hasSolar
    ? `${solarDay!.toString().padStart(2, "0")}/${solarMonth!.toString().padStart(2, "0")}/${solarYear}`
    : null;

  const lunarStr = lunarDisplay ? formatLunarDisplay(lunarDisplay) : null;

  return (
    <div className="space-y-0.5">
      {label && (
        <span className="text-sm font-medium text-stone-600 dark:text-stone-400">{label}: </span>
      )}
      {solarStr && (
        <span className="text-sm text-stone-900 dark:text-stone-100">{solarStr}</span>
      )}
      {lunarStr && (
        <p className="text-xs text-stone-500 dark:text-stone-400 ml-0">{lunarStr}</p>
      )}
    </div>
  );
}
