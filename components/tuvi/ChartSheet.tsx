"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import type { Cung, LaSoData, NguHanh } from "@/lib/tuvi";
import { DO_SANG, laSaoXau, Y_NGHIA_CUNG, Y_NGHIA_SAO } from "@/lib/tuvi/yNghia";
import { canChiNam } from "@/lib/tuvi/tuoi";

const INK: Record<NguHanh, string> = {
  Kim: "text-stone-600 dark:text-stone-300",
  Mộc: "text-emerald-700 dark:text-emerald-300",
  Thủy: "text-sky-800 dark:text-sky-300",
  Hỏa: "text-rose-700 dark:text-rose-300",
  Thổ: "text-amber-800 dark:text-amber-300",
};
/** Where each of the twelve places lies on the sheet, Tý at the bottom: [row, column]. */
const PLACE: Array<[number, number]> = [[4, 3], [4, 2], [4, 1], [3, 1], [2, 1], [1, 1], [1, 2], [1, 3], [1, 4], [2, 4], [3, 4], [4, 4]];
const MAIN = 14;

const inRange = (range: string, age: number) => {
  const [from, to] = range.split("-").map(Number);
  return age >= from && age <= to;
};

/** The twelve palaces around the person; one of them opened below. `year` is the lunar year to look at, for the living. */
export default function ChartSheet({ chart, birthYear, year }: { chart: LaSoData; birthYear: number; year: number | null }) {
  const t = useTranslations("tuVi");
  const { info, palaces } = chart;
  const [open, setOpen] = useState(1);
  const age = year ? year - birthYear + 1 : null;
  const branch = year ? canChiNam(year).split(" ")[1] : null;
  const decade = age ? palaces.find(({ daiHan }) => inRange(daiHan, age)) : undefined;
  const annual = palaces.find(({ tieuHan }) => tieuHan === branch);
  const shown = palaces.find(({ id }) => id === open)!;
  const main = (cung: Cung) => cung.sao.filter(({ id }) => id <= MAIN);
  const opposite = palaces.find(({ viTri }) => viTri === ((shown.viTri + 5) % 12) + 1)!;
  const minor = shown.sao.filter(({ id }) => id > MAIN && id < 300);
  const changes = shown.sao.filter(({ id }) => id >= 300);
  const facts = [
    [t("solarBirth"), info.ngaySinhDuong],
    [t("lunarBirth"), info.ngaySinhAm],
    [t("destiny"), info.banMenh],
    [t("bureau"), info.menhCuc],
    [t("rulers"), `${info.menhChu} / ${info.thanChu}`],
  ];

  return (
    <div className="space-y-5">
      <div className="mx-auto grid max-w-4xl grid-cols-4 grid-rows-[repeat(4,minmax(7.5rem,auto))] gap-1 sm:gap-1.5">
        {palaces.map((cung) => {
          const [row, column] = PLACE[cung.viTri - 1];
          return (
            <button
              key={cung.id}
              type="button"
              aria-pressed={open === cung.id}
              onClick={() => setOpen(cung.id)}
              style={{ gridRow: row, gridColumn: column }}
              className="flex min-w-0 flex-col rounded-lg border border-stone-300 bg-white p-1 text-left text-[11px] leading-tight aria-pressed:border-teal-600 aria-pressed:ring-2 aria-pressed:ring-teal-600 sm:rounded-xl sm:p-2.5 sm:text-sm dark:border-stone-600 dark:bg-stone-800"
            >
              <span className="flex w-full flex-wrap justify-between gap-x-1">
                <span className="font-bold text-stone-900 dark:text-stone-100">{cung.ten}</span>
                <span className="text-stone-600 dark:text-stone-300">{cung.chi}</span>
              </span>
              <span className="mt-1 flex-1 space-y-0.5">
                {main(cung).map((sao) => (
                  <span key={sao.id} className={`block font-semibold ${INK[sao.nguHanh]}`}>
                    {sao.ten} <span className="font-normal">({sao.trangThai})</span>
                  </span>
                ))}
                {cung.sao.filter(({ id }) => id >= 300).map(({ id, ten }) => (
                  <span key={id} className="block text-stone-700 dark:text-stone-200">{ten}</span>
                ))}
              </span>
              <span className="mt-1 text-stone-600 dark:text-stone-300">{cung.daiHan}</span>
              <span className="flex flex-wrap gap-1 font-semibold text-teal-800 dark:text-teal-300">
                {cung.laThan && <span>{t("bodyPalace")}</span>}
                {cung === decade && <span>{t("decadeNow")}</span>}
                {cung === annual && <span>{t("yearNow")}</span>}
              </span>
            </button>
          );
        })}
        <div className="col-span-2 col-start-2 row-span-2 row-start-2 flex flex-col items-center justify-center rounded-xl bg-amber-50 p-2 text-center dark:bg-stone-900">
          <p className="font-serif text-base font-bold text-stone-900 sm:text-2xl dark:text-stone-100">{info.hoTen || t("title")}</p>
          <dl className="mt-1 space-y-0.5 text-xs sm:mt-3 sm:space-y-1 sm:text-sm">
            {facts.map(([label, value]) => (
              <div key={label}>
                <dt className="inline text-stone-600 dark:text-stone-300">{label}: </dt>
                <dd className="inline font-semibold text-stone-900 dark:text-stone-100">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-1 hidden text-sm text-stone-700 sm:block dark:text-stone-200">{info.amDuongMenh}. {info.sinhKhac}.</p>
        </div>
      </div>

      <section aria-live="polite" className="space-y-3 rounded-2xl border border-stone-200 p-4 sm:p-5 dark:border-stone-700">
        <div>
          <h3 className="font-serif text-xl font-bold text-stone-900 dark:text-stone-100">{t("palace", { name: shown.ten, place: shown.chi })}</h3>
          <p className="text-base text-stone-700 dark:text-stone-200">{Y_NGHIA_CUNG[shown.ten]}</p>
          <p className="mt-1 text-sm text-stone-600 dark:text-stone-300">
            {[t("decade", { range: shown.daiHan }), shown.laThan && t("bodyHere"), shown.coTuan && t("tuan"), shown.coTriet && t("triet")].filter(Boolean).join(" · ")}
          </p>
        </div>
        {main(shown).length === 0 && (
          <p className="text-base text-stone-700 dark:text-stone-200">{t("noMainStar", { palace: opposite.ten, stars: main(opposite).map(({ ten }) => ten).join(", ") || "–" })}</p>
        )}
        <ul className="space-y-2">
          {[...main(shown), ...changes].map((sao) => (
            <li key={sao.id} className="text-base text-stone-700 dark:text-stone-200">
              <strong className={INK[sao.nguHanh]}>{sao.ten}</strong>
              {sao.trangThai && ` (${DO_SANG[sao.trangThai]})`}: {Y_NGHIA_SAO[sao.ten]}
            </li>
          ))}
        </ul>
        {([["goodStars", false], ["badStars", true]] as const).map(([label, bad]) => (
          <p key={label} className="text-sm text-stone-700 dark:text-stone-200">
            <strong>{t(label)}: </strong>
            {minor.filter(({ ten }) => laSaoXau(ten) === bad).map(({ ten }) => ten).join(", ") || "–"}
          </p>
        ))}
      </section>
    </div>
  );
}
