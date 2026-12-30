"use client";

import { useFormatter, useTranslations } from "next-intl";
import { type ReactNode, useState } from "react";
import type { Column } from "@/lib/stats/charts";

/** Checked for colour blindness on both backgrounds; a third series is people of whom the gender is not recorded. */
const SERIES = ["bg-[#0d9488] dark:bg-[#14a394]", "bg-[#c2693a] dark:bg-[#d9793f]", "bg-stone-400 dark:bg-stone-500"];

interface FrameProps {
  title: string;
  note?: string;
  /** What each series is; left out where there is one. */
  series?: string[];
  table: { head: string[]; rows: Array<Array<string | number>> };
  children: ReactNode;
}

function ChartFrame({ title, note, series, table, children }: FrameProps) {
  const t = useTranslations("stats");
  const [asTable, setAsTable] = useState(false);
  return (
    <section aria-label={title} className="card-base min-w-0 p-4 sm:p-5">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h2 className="font-serif text-lg font-bold text-stone-900 dark:text-stone-100">{title}</h2>
          {note && <p className="text-sm text-stone-600 dark:text-stone-300">{note}</p>}
        </div>
        <button type="button" onClick={() => setAsTable(!asTable)} className="min-h-11 shrink-0 text-sm font-semibold text-teal-700 hover:underline dark:text-teal-300">{asTable ? t("asChart") : t("asTable")}</button>
      </div>
      {asTable ? (
        <div className="max-h-80 overflow-auto">
          <table className="w-full text-left text-base tabular-nums text-stone-800 dark:text-stone-100">
            <thead><tr>{table.head.map((cell, index) => <th key={cell} scope="col" className={`sticky top-0 bg-white py-2 pr-3 font-semibold dark:bg-stone-800 ${index ? "text-right" : ""}`}>{cell}</th>)}</tr></thead>
            <tbody>
              {table.rows.map((row) => (
                <tr key={row[0]} className="border-t border-stone-100 dark:border-stone-700">
                  {row.map((cell, index) => (index ? <td key={index} className="py-2 pr-3 text-right">{cell}</td> : <th key={index} scope="row" className="py-2 pr-3 font-normal">{cell}</th>))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <>
          {series && (
            <ul className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-stone-700 dark:text-stone-200">
              {series.map((name, index) => <li key={name} className="flex items-center gap-1.5"><span className={`size-3 rounded-sm ${SERIES[index]}`} aria-hidden="true" />{name}</li>)}
            </ul>
          )}
          {children}
        </>
      )}
    </section>
  );
}

/** Steps for the axis: round numbers, never parts of a person. */
function ticks(most: number) {
  let step = 1;
  for (let turn = 0; most / step > 4; turn++) step *= turn % 3 === 1 ? 2.5 : 2;
  const top = Math.max(1, Math.ceil(most / step)) * step;
  return Array.from({ length: top / step + 1 }, (_, index) => index * step);
}

interface ColumnsProps {
  title: string;
  note?: string;
  /** What the columns stand for, as the head of the table. */
  axis: string;
  series: string[];
  columns: Column[];
  /** On top of each other where they are parts of one whole, side by side where they are compared. */
  stacked?: boolean;
  /** Reads a column aloud and in the hint. */
  hint?: (label: string) => string;
}

/** Upright columns; touching or pointing at one shows its numbers. */
export function Columns({ title, note, axis, series, columns, stacked, hint = (label) => label }: ColumnsProps) {
  const t = useTranslations("stats");
  const { number } = useFormatter();
  const [at, setAt] = useState<number | null>(null);
  // A series nobody is in is not worth a colour.
  const used = series.map((_, index) => index).filter((index) => index < 2 || columns.some(({ values }) => values[index] > 0));
  const heights = columns.map(({ values }) => (stacked ? used.reduce((sum, index) => sum + (values[index] ?? 0), 0) : Math.max(...used.map((index) => values[index] ?? 0))));
  const steps = ticks(Math.max(...heights, 0));
  const top = steps.at(-1)!;
  const names = used.map((index) => series[index]);
  // Columns that stand close together cannot each have their name below.
  const every = columns.length > 12 ? 2 : 1;
  const crowded = columns.length > 8;
  const shown = at !== null ? columns[at] : null;
  return (
    <ChartFrame
      title={title}
      note={note}
      series={names.length > 1 ? names : undefined}
      table={{ head: [axis, ...names, ...(stacked && names.length > 1 ? [t("total")] : [])], rows: columns.map(({ label, values }, index) => [hint(label), ...used.map((one) => values[one] ?? 0), ...(stacked && names.length > 1 ? [heights[index]] : [])]) }}
    >
      <p className="mb-1 min-h-6 text-sm text-stone-700 dark:text-stone-200" aria-live="polite">
        {shown && <><strong>{hint(shown.label)}</strong>: {used.map((index) => (names.length > 1 ? `${series[index]} ${shown.values[index] ?? 0}` : t("people", { count: shown.values[index] ?? 0 }))).join(", ")}</>}
      </p>
      <div className="flex gap-2">
        <div className="relative h-52 shrink-0 text-right text-xs tabular-nums text-stone-600 dark:text-stone-300" aria-hidden="true">
          {/* Keeps room for the widest number. */}
          <span className="invisible block min-w-7">{number(top)}</span>
          {steps.map((step) => <span key={step} className="absolute right-0 translate-y-1/2" style={{ bottom: `${(step / top) * 100}%` }}>{number(step)}</span>)}
        </div>
        <div className="min-w-0 flex-1" onPointerLeave={() => setAt(null)}>
          <div className="relative flex h-52 border-b border-stone-400 dark:border-stone-500">
            {steps.slice(1).map((step) => <span key={step} className="absolute inset-x-0 border-t border-stone-200 dark:border-stone-700" style={{ bottom: `${(step / top) * 100}%` }} aria-hidden="true" />)}
            {columns.map(({ label, values }, index) => (
              <button
                key={label}
                type="button"
                aria-label={`${hint(label)}: ${used.map((one) => `${series[one]} ${values[one] ?? 0}`).join(", ")}`}
                onPointerEnter={() => setAt(index)}
                onFocus={() => setAt(index)}
                onClick={() => setAt(index)}
                className={`relative flex h-full min-w-0 flex-1 items-end justify-center gap-0.5 rounded-t ${at === index ? "bg-stone-500/10" : ""}`}
              >
                {stacked ? (
                  <span className="flex h-full w-3/5 max-w-6 flex-col-reverse gap-0.5">
                    {used.map((one) => (values[one] ? <span key={one} className={`${SERIES[one]} last:rounded-t`} style={{ height: `${(values[one] / top) * 100}%` }} /> : null))}
                  </span>
                ) : used.map((one) => <span key={one} className={`w-1/3 max-w-4 rounded-t ${SERIES[one]}`} style={{ height: `${((values[one] ?? 0) / top) * 100}%` }} />)}
              </button>
            ))}
          </div>
          <div className="flex text-xs text-stone-600 dark:text-stone-300" aria-hidden="true">
            {columns.map(({ label }, index) => <span key={label} className="flex min-w-0 flex-1 justify-center pt-1"><span className={`whitespace-nowrap ${crowded && index % 2 ? "hidden sm:inline" : ""}`}>{index % every ? "" : label}</span></span>)}
          </div>
        </div>
      </div>
    </ChartFrame>
  );
}

interface BarsProps {
  title: string;
  note?: string;
  axis: string;
  measure: string;
  rows: Array<{ label: string; count: number; hint?: string; href?: string }>;
}

/** Lying bars, for names that need room: each has its number at the end. */
export function Bars({ title, note, axis, measure, rows }: BarsProps) {
  const { number } = useFormatter();
  const most = Math.max(...rows.map(({ count }) => count), 1);
  return (
    <ChartFrame title={title} note={note} table={{ head: [axis, measure], rows: rows.map(({ label, count }) => [label, number(count)]) }}>
      <ul className="space-y-2">
        {rows.map(({ label, count, hint }) => (
          <li key={label} title={hint} className="grid grid-cols-[minmax(5rem,30%)_1fr] items-center gap-3 text-base">
            <span className="truncate text-stone-800 dark:text-stone-100">{label}</span>
            <span className="flex items-center gap-2">
              <span className={`h-4 rounded-r ${SERIES[0]}`} style={{ width: `${(count / most) * 85}%` }} aria-hidden="true" />
              <span className="tabular-nums text-stone-800 dark:text-stone-100">{number(count)}</span>
            </span>
          </li>
        ))}
      </ul>
    </ChartFrame>
  );
}
