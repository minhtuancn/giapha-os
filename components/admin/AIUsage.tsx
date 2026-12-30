import { getTranslations } from "next-intl/server";
import type { Usage, Used } from "@/lib/assistant/usage";
import { getDates } from "@/lib/display";

const CARD = "rounded-2xl border border-stone-200 bg-white p-4 sm:p-5 dark:border-stone-700 dark:bg-stone-800";
const HEAD = "font-semibold text-stone-900 dark:text-stone-100";
const SOFT = "text-sm text-stone-600 dark:text-stone-300";

/** How much the assistant was asked: by day, family, user and model. */
export default async function AIUsage({ usage: { days, total, families, people, models } }: { usage: Usage }) {
  const [t, dates] = await Promise.all([getTranslations("admin.aiUsage"), getDates()]);
  const most = Math.max(1, ...days.map(({ questions }) => questions));
  const count = (value: number) => value.toLocaleString("vi-VN");
  const list = (title: string, rows: Used[]) => (
    <section className={CARD}>
      <h3 className={HEAD}>{title}</h3>
      <ul className="mt-2 divide-y divide-stone-100 dark:divide-stone-700">
        {rows.map(({ name, questions, tokens }, place) => (
          <li key={place} className="flex min-h-11 items-center justify-between gap-3 py-2">
            <span className="min-w-0 break-words text-base text-stone-800 dark:text-stone-100">{name || t("unknown")}</span>
            <span className={`shrink-0 text-right tabular-nums ${SOFT}`}>
              <span className={HEAD}>{count(questions)}</span>
              <span className="block">{count(tokens)} {t("tokens").toLowerCase()}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
  return (
    <section aria-labelledby="ai-usage" className="space-y-4">
      <div>
        <h2 id="ai-usage" className="font-serif text-xl font-bold text-stone-900 dark:text-stone-100">{t("title")}</h2>
        <p className={SOFT}>{t("privacy")}</p>
      </div>
      {total.questions === 0 ? (
        <p className={`${CARD} text-base text-stone-600 dark:text-stone-300`}>{t("none")}</p>
      ) : (
        <>
          <dl className="grid grid-cols-3 gap-3">
            {(["questions", "tokens", "own"] as const).map((key) => (
              <div key={key} className={CARD}>
                <dt className={SOFT}>{t(key)}</dt>
                <dd className="text-xl font-bold text-stone-900 sm:text-2xl dark:text-stone-100">{count(total[key])}</dd>
              </div>
            ))}
          </dl>
          <section className={CARD}>
            <h3 className={HEAD}>{t("perDay")}</h3>
            <div className="mt-8 flex h-36 items-end gap-0.5 border-b border-stone-300 dark:border-stone-600" aria-hidden="true">
              {days.map(({ day, questions }) => (
                <div key={day} className="group relative flex h-full flex-1 items-end">
                  <div className="w-full rounded-t bg-teal-600 group-hover:bg-teal-800 dark:bg-teal-500 dark:group-hover:bg-teal-300" style={{ height: `${(questions / most) * 100}%` }} />
                  <span className="pointer-events-none absolute bottom-full left-1/2 z-10 hidden -translate-x-1/2 whitespace-nowrap rounded-lg bg-stone-900 px-2 py-1 text-xs text-white group-first:left-0 group-first:translate-x-0 group-last:left-auto group-last:right-0 group-last:translate-x-0 group-hover:block">
                    {dates.day(day)}: {count(questions)}
                  </span>
                </div>
              ))}
            </div>
            <p className={`mt-1 flex justify-between ${SOFT}`} aria-hidden="true">
              <span>{dates.day(days[0].day)}</span>
              <span>{dates.day(days.at(-1)!.day)}</span>
            </p>
            <details className="mt-2">
              <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold text-teal-700 dark:text-teal-300">{t("table")}</summary>
              <table className="w-full text-left text-sm text-stone-800 dark:text-stone-100">
                <thead><tr><th scope="col" className="py-1">{t("day")}</th><th scope="col" className="py-1 text-right">{t("questions")}</th></tr></thead>
                <tbody>
                  {days.filter(({ questions }) => questions > 0).map(({ day, questions }) => (
                    <tr key={day}><td className="py-1">{dates.day(day)}</td><td className="py-1 text-right tabular-nums">{count(questions)}</td></tr>
                  ))}
                </tbody>
              </table>
            </details>
          </section>
          <div className="grid gap-4 md:grid-cols-2">
            {list(t("families"), families)}
            {list(t("people"), people)}
            {list(t("models"), models)}
          </div>
        </>
      )}
    </section>
  );
}
