"use client";

import { useTranslations } from "next-intl";
import { DIA_CHI } from "@/lib/tuvi/constants";

/** The hour of the clock in which the traditional hour containing it begins to count: even, or 23 for the late hour of Tý. */
const start = (hour: number) => (hour === 23 ? 23 : Math.floor((hour + 1) / 2) * 2);

/** The twelve traditional hours; the value is an hour of the clock, or null when nobody remembers. */
export default function HourSelect({ value, onChange, className }: { value: number | null; onChange: (hour: number | null) => void; className: string }) {
  const t = useTranslations("tuVi");
  return (
    <select value={value === null ? "" : start(value)} onChange={(event) => onChange(event.target.value === "" ? null : Number(event.target.value))} className={className}>
      <option value="">{t("hourUnknown")}</option>
      {DIA_CHI.map(({ tenChi }, index) => (
        <option key={tenChi} value={index * 2}>
          {t("hourOption", { name: tenChi, from: Math.max(0, index * 2 - 1), to: index * 2 + 1 })}
        </option>
      ))}
      <option value={23}>{t("hourOption", { name: DIA_CHI[0].tenChi, from: 23, to: 24 })}</option>
    </select>
  );
}
