"use client";

import { Compass } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import LaBanSVG from "@/components/fengshui/LaBanSVG";
import Tabs from "@/components/tools/Tabs";
import ToolCard from "@/components/tools/ToolCard";
import Advice from "@/components/tuvi/Advice";
import YearFacts from "@/components/tuvi/YearFacts";
import YearPicker, { choiceOf, FIELD, FIELD_LABEL, yearOf } from "@/components/tuvi/YearPicker";
import { useHeading } from "@/hooks/useHeading";
import { DU_NIEN, tinhBatTrach } from "@/lib/fengshui/batTrach";
import { xepPhong } from "@/lib/fengshui/phong";
import { timSon24 } from "@/lib/fengshui/laBan";
import type { BirthPerson } from "@/lib/tuvi/load";
import type { Question } from "@/lib/tuvi/luanGiai";
import { xemNamXayDung } from "@/lib/tuvi/tuoi";

const GOOD = "text-emerald-800 dark:text-emerald-300";
const BAD = "text-rose-700 dark:text-rose-300";
const YEARS = 10;
type Direction = Extract<Question, { topic: "house" }>["direction"];

export default function FengShuiStudio({ people, initialId, initialDegree, thisYear }: { people: BirthPerson[]; initialId?: string; initialDegree: number; thisYear: number }) {
  const t = useTranslations("fengShui");
  const [who, setWho] = useState(() => choiceOf(people.find(({ id }) => id === initialId)));
  const [degree, setDegree] = useState(initialDegree);
  const heading = useHeading(setDegree);
  const year = yearOf(who);
  const mansions = year ? tinhBatTrach(year, who.gender === 1 ? "nam" : "nữ") : null;
  const ratings = mansions ? [...mansions.huongTot, ...mansions.huongXau] : [];
  const { son, huongChinh, batQuai } = timSon24(degree);
  const back = timSon24(degree + 180);
  const here = ratings.find(({ huong }) => huong === huongChinh);

  return (
    <div className="space-y-6">
      <ToolCard title={t("whose")} desc={t("whoseHint")}>
        <YearPicker label={t("member")} people={people} value={who} onChange={setWho} />
        {year && (
          <div className="mt-5 border-t border-stone-200 pt-4 dark:border-stone-700">
            <YearFacts year={year} gender={who.gender} />
          </div>
        )}
      </ToolCard>

      <Tabs
        label={t("title")}
        tabs={[
          {
            key: "direction",
            name: t("tabs.direction"),
            panel: (
              <>
              <div className="grid gap-6 lg:grid-cols-2">
                <ToolCard title={t("compassSection")} desc={t("compassDesc")}>
                  <LaBanSVG degree={degree} onDegree={setDegree} ratings={ratings} />
                  <label className="mt-4 block">
                    <span className={FIELD_LABEL}>{t("bearingLabel")}</span>
                    <span className="flex items-center gap-3">
                      <input type="range" min={0} max={359} value={degree} onChange={(event) => setDegree(Number(event.target.value))} className="min-h-11 min-w-0 flex-1 accent-teal-700" />
                      <input
                        type="number"
                        inputMode="numeric"
                        aria-label={t("bearingLabel")}
                        min={0}
                        max={359}
                        value={degree}
                        onChange={(event) => setDegree(Math.min(359, Math.max(0, Math.round(Number(event.target.value)) || 0)))}
                        className={`${FIELD} max-w-24`}
                      />
                    </span>
                  </label>
                  <button type="button" onClick={heading.state === "on" ? heading.stop : heading.start} aria-pressed={heading.state === "on"} className="btn mt-3 min-h-11 gap-2">
                    <Compass weight="duotone" className="size-5" aria-hidden="true" />
                    {t(heading.state === "on" ? "phoneStop" : "phoneStart")}
                  </button>
                  {heading.state === "missing" && <p role="alert" className={`mt-2 text-sm ${BAD}`}>{t("phoneMissing")}</p>}
                  <div aria-live="polite" className="mt-4 rounded-2xl bg-amber-50 p-4 text-base text-stone-800 dark:bg-stone-900 dark:text-stone-100">
                    <p className="font-serif text-xl font-bold">{t("facing", { direction: huongChinh, mountain: son })}</p>
                    <p>{t("sitting", { direction: back.huongChinh, mountain: back.son, bagua: batQuai })}</p>
                    {here && <p className={`mt-1 font-semibold ${DU_NIEN[here.sao].tot ? GOOD : BAD}`}>{here.sao}: {here.yNghia}</p>}
                  </div>
                </ToolCard>

                <ToolCard title={t("eightMansionsSection")} desc={t("eightMansionsDesc")}>
                  {mansions ? (
                    ([["favorableDirections", mansions.huongTot, GOOD], ["unfavorableDirections", mansions.huongXau, BAD]] as const).map(([label, list, ink]) => (
                      <section key={label} className="mb-5">
                        <h3 className={`text-base font-bold ${ink}`}>{t(label)}</h3>
                        <ul className="divide-y divide-stone-200 dark:divide-stone-700">
                          {list.map(({ huong, sao, yNghia, degree: middle }) => (
                            <li key={huong}>
                              <button type="button" onClick={() => setDegree(middle)} className="flex min-h-12 w-full items-center gap-3 py-2 text-left">
                                <span className="w-24 shrink-0 text-base font-semibold text-stone-900 dark:text-stone-100">{huong}</span>
                                <span className="text-sm text-stone-700 dark:text-stone-200">
                                  <strong className={ink}>{sao}.</strong> {yNghia}
                                </span>
                              </button>
                            </li>
                          ))}
                        </ul>
                      </section>
                    ))
                  ) : (
                    <p className="text-base text-stone-700 dark:text-stone-200">{t("needYear")}</p>
                  )}
                </ToolCard>
              </div>
                {year && <Advice question={{ topic: "house", who: { year, gender: who.gender }, direction: huongChinh as Direction, at: thisYear }} />}
              </>
            ),
          },
          {
            key: "rooms",
            name: t("tabs.rooms"),
            panel: (
              <ToolCard title={t("roomsTitle")} desc={t("roomsNote")}>
                {mansions ? (
                  <ul className="divide-y divide-stone-200 dark:divide-stone-700">
                    {xepPhong(mansions).map(({ key, huong }) => (
                      <li key={key} className="py-3">
                        <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">{t(`rooms.${key}.name`)}</h3>
                        <p className="mt-1 flex flex-wrap gap-2">
                          {huong.map((one) => <span key={one.huong} className="rounded-full bg-emerald-100 px-3 py-1 text-base font-semibold text-emerald-900 dark:bg-emerald-900/50 dark:text-emerald-100">{one.huong} <span className="font-normal">({one.sao})</span></span>)}
                        </p>
                        <p className="mt-1 text-base text-stone-700 dark:text-stone-200">{t(`rooms.${key}.tip`)}</p>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-base text-stone-700 dark:text-stone-200">{t("needYear")}</p>
                )}
              </ToolCard>
            ),
          },
          {
            key: "years",
            name: t("tabs.years"),
            panel: (
              <ToolCard title={t("yearsTitle")} desc={t("yearsDesc")}>
                {year ? (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-xl text-left text-base text-stone-800 dark:text-stone-100">
                      <thead className="text-sm text-stone-600 dark:text-stone-300">
                        <tr>
                          {(["year", "verdict", "age", "kimLau", "hoangOc", "tamTai"] as const).map((key) => (
                            <th key={key} scope="col" className="py-2 pr-4 font-semibold">{t(`years.${key}`)}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-200 dark:divide-stone-700">
                        {Array.from({ length: YEARS }, (_, step) => xemNamXayDung(year, thisYear + step)).map(({ nam, canChi, tuoi, kimLau, hoangOc, tamTai, tot }) => (
                          <tr key={nam}>
                            <th scope="row" className="py-2.5 pr-4 font-semibold">{nam} <span className="font-normal">{canChi}</span></th>
                            <td className={`pr-4 font-bold ${tot ? GOOD : BAD}`}>{t(tot ? "years.good" : "years.avoid")}</td>
                            <td className="pr-4">{tuoi}</td>
                            <td className={`pr-4 ${kimLau ? BAD : GOOD}`}>{kimLau ?? t("years.none")}</td>
                            <td className={`pr-4 ${hoangOc.tot ? GOOD : BAD}`}>{hoangOc.ten}</td>
                            <td className={`pr-4 ${tamTai ? BAD : GOOD}`}>{t(tamTai ? "years.hit" : "years.none")}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-base text-stone-700 dark:text-stone-200">{t("needYear")}</p>
                )}
              </ToolCard>
            ),
          },
        ]}
      />
      <p className="text-sm text-stone-600 dark:text-stone-300">{t("disclaimer")}</p>
    </div>
  );
}
