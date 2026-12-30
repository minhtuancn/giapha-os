"use client";

import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { type ReactNode, useId, useState } from "react";
import { useDisplay } from "@/components/DisplayProvider";
import { type TextSize, useTheme } from "@/components/ThemeProvider";
import { keepCookie, LOCALE_NAMES } from "@/i18n/choose";
import { locales } from "@/i18n/routing";
import { CLOCKS, DATE_STYLES, dates, type Display, DISPLAY_COOKIE, writeDisplay } from "@/utils/dates";

const SAMPLE = "2026-09-02T14:05:00+07:00";

/** One question with a few answers side by side, each large enough for a finger. */
function Choice<T extends string | number>({ title, hint, value, options, onChange }: { title: string; hint?: string; value: T; options: ReadonlyArray<{ value: T; label: ReactNode }>; onChange: (value: T) => void }) {
  const name = useId();
  return (
    <fieldset>
      <legend className="text-base font-semibold text-stone-800 dark:text-stone-100">{title}</legend>
      {hint && <p className="mt-0.5 text-sm text-stone-600 dark:text-stone-300">{hint}</p>}
      <div className="mt-2 flex flex-wrap gap-2">
        {options.map((option) => (
          <label
            key={option.value}
            className="flex min-h-11 cursor-pointer items-center rounded-xl border border-stone-300 bg-white px-4 text-base text-stone-800 has-checked:border-teal-600 has-checked:bg-teal-50 has-checked:font-semibold has-checked:text-teal-900 has-focus-visible:ring-2 has-focus-visible:ring-teal-500 dark:border-stone-600 dark:bg-stone-800 dark:text-stone-100 dark:has-checked:border-teal-400 dark:has-checked:bg-teal-950 dark:has-checked:text-teal-100"
          >
            <input type="radio" name={name} className="sr-only" checked={option.value === value} onChange={() => onChange(option.value)} />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** How the app looks in this browser. Every choice counts at once. */
export default function DisplaySettings() {
  const t = useTranslations("preferences");
  const router = useRouter();
  const { chosen, choose, textSize, setTextSize } = useTheme();
  // Shown at once; the page follows when the server has rendered it again.
  const [display, setDisplay] = useState<Display>(useDisplay());
  const [locale, setLocale] = useState(useLocale());

  const change = (next: Partial<Display>) => {
    const wanted = { ...display, ...next };
    setDisplay(wanted);
    keepCookie(DISPLAY_COOKIE, writeDisplay(wanted));
    router.refresh();
  };
  const sizes: Array<{ value: TextSize; label: ReactNode }> = [
    { value: 0, label: t("sizeUsual") },
    { value: 1, label: <span className="text-lg">{t("sizeLarge")}</span> },
    { value: 2, label: <span className="text-xl">{t("sizeLarger")}</span> },
  ];

  return (
    <div className="space-y-6">
      <Choice
        title={t("language")}
        value={locale}
        options={locales.map((value) => ({ value: value as string, label: <span lang={value}>{LOCALE_NAMES[value]}</span> }))}
        onChange={(value) => {
          setLocale(value);
          keepCookie("NEXT_LOCALE", value);
          router.refresh();
        }}
      />
      <Choice title={t("textSize")} value={textSize} options={sizes} onChange={setTextSize} />
      <Choice
        title={t("theme")}
        value={chosen ?? "device"}
        options={[{ value: "device", label: t("themeDevice") }, { value: "light", label: t("themeLight") }, { value: "dark", label: t("themeDark") }]}
        onChange={(value) => choose(value === "device" ? null : (value as "light" | "dark"))}
      />
      <Choice title={t("dateStyle")} hint={t("dateStyleHint")} value={display.date} options={DATE_STYLES.map((value) => ({ value, label: dates({ ...display, date: value }).day(SAMPLE) }))} onChange={(date) => change({ date })} />
      <Choice title={t("clock")} value={display.clock} options={CLOCKS.map((value) => ({ value, label: dates({ ...display, clock: value }).moment(SAMPLE).split(" ").slice(1).join(" ") }))} onChange={(clock) => change({ clock })} />
    </div>
  );
}
