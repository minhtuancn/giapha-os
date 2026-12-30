"use client";

import Link from "next/link";
import SearchSelect from "@/components/SearchSelect";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import Tabs from "@/components/tools/Tabs";
import ToolCard from "@/components/tools/ToolCard";
import { lapLaSo, lunar2solar, solar2lunar } from "@/lib/tuvi";
import type { BirthPerson } from "@/lib/tuvi/load";
import { gioiTinhOf, lunarBirthYear } from "@/lib/tuvi/tuoi";
import type { GioiTinh } from "@/lib/tuvi/types";
import Advice from "./Advice";
import ChartSheet from "./ChartSheet";
import DayView from "./DayView";
import HourSelect from "./HourSelect";
import WorkView from "./WorkView";
import YearFacts from "./YearFacts";
import { FIELD, FIELD_LABEL, THIS_YEAR, yearOf } from "./YearPicker";
import YearView from "./YearView";

interface Form {
  personId: string;
  gender: GioiTinh;
  lunar: boolean;
  day: string;
  month: string;
  year: string;
  /** Hour of the clock, null when nobody remembers. */
  hour: number | null;
}

const text = (value: number | null) => (value ? String(value) : "");
function formOf(person?: BirthPerson): Form {
  // A lunar year alone is all that some records have.
  const lunar = Boolean(person && !person.birthYear && person.lunarYear);
  return {
    personId: person?.id ?? "",
    gender: gioiTinhOf(person?.gender ?? null),
    lunar,
    day: text(person?.birthDay ?? null),
    month: text(person?.birthMonth ?? null),
    year: text((lunar ? person?.lunarYear : person?.birthYear) ?? null),
    hour: person?.birthHour ?? null,
  };
}

/** The solar day of what was typed, or null when there is no such day. */
function solarDay({ lunar, day, month }: Form, year: number) {
  const [d, m] = [Number(day), Number(month)];
  if (!(d >= 1 && d <= 31 && m >= 1 && m <= 12)) return null;
  try {
    const at = lunar ? lunar2solar(d, m, year) : { day: d, month: m, year };
    const date = new Date(Date.UTC(at.year, at.month - 1, at.day));
    if (date.getUTCDate() !== at.day || date.getUTCMonth() !== at.month - 1) return null;
    if (lunar && solar2lunar(at.day, at.month, at.year).day !== d) return null;
    return at;
  } catch {
    return null;
  }
}

export default function TuViStudio({ people, initialId }: { people: BirthPerson[]; initialId?: string }) {
  const t = useTranslations("tuVi");
  const [form, setForm] = useState(() => formOf(people.find(({ id }) => id === initialId)));
  const set = (values: Partial<Form>) => setForm((before) => ({ ...before, ...values }));
  const person = people.find(({ id }) => id === form.personId);
  const year = yearOf(form);
  const at = year ? solarDay(form, year) : null;
  const birthYear = at ? solar2lunar(at.day, at.month, at.year).year : person && String(person.birthYear) === form.year ? lunarBirthYear(person) : year;
  const [today] = useState(() => new Date());
  const thisYear = solar2lunar(today.getDate(), today.getMonth() + 1, today.getFullYear()).year;
  const now = person?.deceased ? null : thisYear;

  const chart = useMemo(
    () => (at && form.hour !== null ? lapLaSo({ hoTen: person?.name ?? "", ngay: at.day, thang: at.month, nam: at.year, gio: form.hour, gioiTinh: form.gender }) : null),
    [at, form.hour, form.gender, person],
  );

  const number = (key: "day" | "month" | "year", min: number, max: number) => (
    <label className="block">
      <span className={FIELD_LABEL}>{t(key)}</span>
      <input type="number" inputMode="numeric" min={min} max={max} value={form[key]} onChange={(event) => set({ [key]: event.target.value })} className={FIELD} />
    </label>
  );

  const needYear = <ToolCard><p className="text-base text-stone-700 dark:text-stone-200">{t("needYear")}</p></ToolCard>;

  return (
    <div className="space-y-6">
      <ToolCard title={t("whose")}>
        <div className="grid grid-cols-6 gap-3">
          <label className="col-span-6 block sm:col-span-4">
            <span className={FIELD_LABEL}>{t("member")}</span>
            <SearchSelect value={form.personId} onChange={(next) => setForm(formOf(people.find(({ id }) => id === next)))} options={people.map(({ id, name, birthYear }) => ({ value: id, label: birthYear ? `${name} (${birthYear})` : name }))} empty={t("byHand")} className={FIELD} />
          </label>
          <label className="col-span-3 block sm:col-span-1">
            <span className={FIELD_LABEL}>{t("gender")}</span>
            <select value={form.gender} onChange={(event) => set({ gender: Number(event.target.value) as GioiTinh })} className={FIELD}>
              <option value={1}>{t("male")}</option>
              <option value={-1}>{t("female")}</option>
            </select>
          </label>
          <label className="col-span-3 block sm:col-span-1">
            <span className={FIELD_LABEL}>{t("calendar")}</span>
            <select value={form.lunar ? "lunar" : "solar"} onChange={(event) => set({ lunar: event.target.value === "lunar" })} className={FIELD}>
              <option value="solar">{t("solar")}</option>
              <option value="lunar">{t("lunar")}</option>
            </select>
          </label>
          <div className="col-span-6 grid grid-cols-3 gap-3 sm:col-span-3">
            {number("day", 1, 31)}
            {number("month", 1, 12)}
            {number("year", 1000, THIS_YEAR + 1)}
          </div>
          <label className="col-span-6 block sm:col-span-3">
            <span className={FIELD_LABEL}>{t("hour")}</span>
            <HourSelect value={form.hour} onChange={(hour) => set({ hour })} className={FIELD} />
          </label>
        </div>
        <p className="mt-3 text-sm text-stone-600 dark:text-stone-300">
          {t("notSaved")}{" "}
          {person && (
            <Link href={`/dashboard/members/${person.id}/edit`} className="font-semibold text-teal-700 underline dark:text-teal-300">
              {t("editMember")}
            </Link>
          )}
        </p>
      </ToolCard>

      <Tabs
        label={t("title")}
        first={person?.deceased ? "chart" : "day"}
        tabs={[
          { key: "day", name: t("tabs.day"), panel: <DayView year={birthYear} gender={form.gender} /> },
          {
            key: "year",
            name: t("tabs.year"),
            panel: birthYear ? (
              <>
                <YearView key={birthYear} year={birthYear} gender={form.gender} thisYear={thisYear} />
                <ToolCard title={t("yearTitle")}>
                  <YearFacts year={birthYear} gender={form.gender} />
                </ToolCard>
              </>
            ) : needYear,
          },
          {
            key: "chart",
            name: t("tabs.chart"),
            panel: (
              <>
                {chart && at && birthYear && form.hour !== null && <Advice question={{ topic: "chart", who: { year: birthYear, gender: form.gender }, birth: { ...at, hour: form.hour }, at: now }} />}
                <ToolCard title={t("chartTitle")} desc={t("chartDesc")}>
                  {chart && birthYear ? (
                    <ChartSheet key={`${form.personId}${form.day}${form.month}${form.year}${form.hour}`} chart={chart} birthYear={birthYear} year={now} />
                  ) : (
                    <p className="text-base text-stone-700 dark:text-stone-200">{t(form.day && form.month && year && !at ? "noSuchDay" : at ? "needHour" : "needDate")}</p>
                  )}
                </ToolCard>
              </>
            ),
          },
          { key: "work", name: t("tabs.work"), panel: birthYear ? <WorkView year={birthYear} gender={form.gender} /> : needYear },
        ]}
      />
      <p className="text-sm text-stone-600 dark:text-stone-300">{t("disclaimer")}</p>
    </div>
  );
}
