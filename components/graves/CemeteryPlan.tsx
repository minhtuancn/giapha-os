"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { type FormEvent, useMemo, useState, useTransition } from "react";
import { addGrave, arrangeGraves, markPlot, placeGrave, type PlotState, saveCemetery } from "@/app/actions/cemeteries";
import type { CemeterySummary, GraveSummary } from "@/lib/graves/overview";
import { fits, MAX_COLUMNS, MAX_ROWS, occupiedPlots, type Plot, plotKey, plotSpan, planTombs } from "@/lib/graves/plan";
import { inputOf } from "./cemeteryInput";

/** Rows of plots as seen from above, the gate at the bottom. */
export default function CemeteryPlan({ cemetery, graves, loose, canEdit }: { cemetery: CemeterySummary; graves: GraveSummary[]; /** Graves without any cemetery. */ loose: GraveSummary[]; canEdit: boolean }) {
  const t = useTranslations("cemeteries");
  const router = useRouter();
  const { plan } = cemetery;
  const [size, setSize] = useState({ rows: String(plan?.rows ?? 6), columns: String(plan?.columns ?? 8) });
  const [selected, setSelected] = useState<Plot | null>(null);
  const [choice, setChoice] = useState("");
  const [looseId, setLooseId] = useState("");
  const [message, setMessage] = useState<{ text: string; bad: boolean } | null>(null);
  const [pending, startTransition] = useTransition();

  const tombs = useMemo(() => planTombs(graves), [graves]);
  const covered = useMemo(() => (plan ? occupiedPlots(plan, tombs) : new Map<string, string | null>()), [plan, tombs]);
  const byId = useMemo(() => new Map(graves.map((grave) => [grave.id, grave])), [graves]);
  const nameOf = (id: string) => {
    const grave = byId.get(id);
    return [grave?.name, grave?.partner?.name].filter(Boolean).join(" · ");
  };
  const waiting = tombs.filter(({ plot }) => !plot);

  const run = (action: () => Promise<{ ok: boolean; error?: string }>, done?: () => void) =>
    startTransition(async () => {
      setMessage(null);
      const result = await action().catch(() => ({ ok: false, error: "failed" }));
      if (!result.ok) return setMessage({ text: t(`errors.${result.error ?? "failed"}` as "errors.failed"), bad: true });
      done?.();
      router.refresh();
    });

  const resize = (event: FormEvent) => {
    event.preventDefault();
    run(() => saveCemetery(cemetery.id, { ...inputOf(cemetery), rows: Number(size.rows), columns: Number(size.columns) }), () => setSelected(null));
  };

  const number = (key: "rows" | "columns", most: number) => (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold text-stone-700 dark:text-stone-200">{t(key)}</span>
      <input
        type="number"
        inputMode="numeric"
        required
        min={1}
        max={most}
        value={size[key]}
        onChange={(event) => setSize((before) => ({ ...before, [key]: event.target.value }))}
        className="input-base min-h-11 w-28 text-base"
      />
    </label>
  );

  const built = new Set(cemetery.design.built.map((plot) => plotKey(...plot)));
  /** What a plot without a grave of the family is. */
  const stateOf = (key: string): PlotState => (covered.get(key) === null ? "taken" : built.has(key) ? "built" : "free");
  const STATES = { free: t("freePlot"), taken: t("otherFamily"), built: t("builtPlot") };
  const joining = loose.some(({ id }) => id === looseId) ? looseId : (loose[0]?.id ?? "");
  const occupant = selected && covered.get(plotKey(...selected));
  // Who fits here; moving someone who already has a place is fine too.
  const candidates = plan && selected && occupant === undefined ? tombs.filter((tomb) => fits(plan, covered, tomb, selected)) : [];
  const chosen = candidates.some(({ id }) => id === choice) ? choice : (candidates.find(({ plot }) => !plot)?.id ?? candidates[0]?.id ?? "");

  return (
    <section aria-labelledby="cemetery-plan" className="space-y-4">
      <h2 id="cemetery-plan" className="text-lg font-bold text-stone-900 dark:text-stone-100">
        {t("plan")}
      </h2>
      <p className="max-w-prose text-base text-stone-600 dark:text-stone-300">{plan ? t("planHint") : t("noPlan")}</p>

      {plan && (
        <>
          <div className="overflow-x-auto rounded-3xl border border-stone-200 bg-emerald-50/60 p-3 sm:p-4 dark:border-stone-700 dark:bg-stone-900">
            <div className="mx-auto w-max">
              <div className="grid gap-1.5" style={{ gridTemplateColumns: `1.75rem repeat(${plan.columns}, 3.25rem)` }}>
                {Array.from({ length: plan.rows }, (_, index) => index + 1).flatMap((row) => [
                  <span key={`row${row}`} className="self-center text-center text-sm font-semibold text-stone-600 dark:text-stone-300" aria-hidden="true">
                    {row}
                  </span>,
                  ...Array.from({ length: plan.columns }, (_, index) => index + 1).map((column) => {
                    const id = covered.get(plotKey(row, column));
                    const tomb = id ? tombs.find((other) => other.id === id) : undefined;
                    if (tomb?.plot && tomb.plot[1] !== column) return null;
                    const active = selected?.[0] === row && selected[1] === column;
                    const look = tomb
                      ? "border-teal-700 bg-teal-700 text-white"
                      : stateOf(plotKey(row, column)) === "built"
                        ? "border-teal-700 bg-teal-50 text-teal-900 dark:border-teal-500 dark:bg-teal-900/40"
                        : id === null
                        ? "border-stone-400 bg-stone-300 text-stone-700 dark:border-stone-500 dark:bg-stone-600 dark:text-stone-100"
                        : "border-dashed border-stone-300 bg-white/70 dark:border-stone-600 dark:bg-stone-800";
                    const what = tomb ? nameOf(tomb.id) : STATES[stateOf(plotKey(row, column))];
                    return (
                      <button
                        key={`${row}-${column}`}
                        type="button"
                        title={what}
                        aria-pressed={active}
                        aria-label={`${t("plot", { row, column })}: ${what}`}
                        onClick={() => {
                          setSelected(active ? null : [row, column]);
                          setMessage(null);
                        }}
                        style={{ gridColumn: `${column + 1} / span ${tomb ? plotSpan(tomb.style) : 1}`, gridRow: row }}
                        className={`flex h-14 items-center justify-center overflow-hidden rounded-t-2xl rounded-b-md border px-0.5 text-center text-xs leading-tight font-semibold ${look} ${active ? "ring-3 ring-amber-500" : ""}`}
                      >
                        <span className="line-clamp-3">{tomb ? byId.get(tomb.id)?.name.split(" ").slice(-2).join(" ") : ""}</span>
                      </button>
                    );
                  }),
                ])}
              </div>
              <p className="mt-3 ml-7 border-t-4 border-double border-amber-700 pt-1 text-center text-sm font-semibold text-amber-800 dark:text-amber-300">{t("gate")}</p>
            </div>
          </div>
          <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-stone-700 dark:text-stone-200">
            <li className="flex items-center gap-2"><span className="size-4 rounded bg-teal-700" />{t("legendFamily")}</li>
            <li className="flex items-center gap-2"><span className="size-4 rounded border border-teal-700 bg-teal-50 dark:border-teal-500 dark:bg-teal-900/40" />{t("legendBuilt")}</li>
            <li className="flex items-center gap-2"><span className="size-4 rounded bg-stone-300 dark:bg-stone-600" />{t("legendTaken")}</li>
            <li className="flex items-center gap-2"><span className="size-4 rounded border border-dashed border-stone-400" />{t("legendFree")}</li>
          </ul>

          {selected && (
            <div className="space-y-3 rounded-2xl border border-stone-200 bg-white p-4 dark:border-stone-700 dark:bg-stone-900">
              <p className="text-base font-semibold text-stone-900 dark:text-stone-100">
                {t("plot", { row: selected[0], column: selected[1] })}: {occupant ? nameOf(occupant) : STATES[stateOf(plotKey(...selected))]}
              </p>
              {canEdit && (
                <div className="flex flex-wrap items-end gap-2">
                  {candidates.length > 0 && (
                    <>
                      <label className="min-w-56 flex-1 sm:max-w-sm">
                        <span className="sr-only">{t("choose")}</span>
                        <select value={chosen} onChange={(event) => setChoice(event.target.value)} className="input-base min-h-11 w-full text-base">
                          {candidates.map(({ id, plot }) => (
                            <option key={id} value={id}>
                              {nameOf(id)}
                              {plot ? ` (${t("plot", { row: plot[0], column: plot[1] })})` : ""}
                            </option>
                          ))}
                        </select>
                      </label>
                      <button type="button" disabled={pending} onClick={() => run(() => placeGrave(cemetery.id, chosen, selected))} className="btn-primary min-h-11 disabled:opacity-60">
                        {t("putHere")}
                      </button>
                    </>
                  )}
                  {occupant && (
                    <button type="button" disabled={pending} onClick={() => run(() => placeGrave(cemetery.id, occupant, null))} className="btn min-h-11 disabled:opacity-60">
                      {t("removeFromPlan")}
                    </button>
                  )}
                  {!occupant &&
                    (["built", "taken", "free"] as const).filter((state) => state !== stateOf(plotKey(...selected))).map((state) => (
                      <button key={state} type="button" disabled={pending} onClick={() => run(() => markPlot(cemetery.id, selected, state))} className="btn min-h-11 disabled:opacity-60">
                        {t(({ built: "buildCell", taken: "takeCell", free: "clearPlot" } as const)[state])}
                      </button>
                    ))}
                </div>
              )}
            </div>
          )}

          {waiting.length > 0 && (
            <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 dark:border-amber-700 dark:bg-amber-950/40">
              <p className="text-base font-semibold text-amber-900 dark:text-amber-200">{t("notPlaced", { count: waiting.length })}</p>
              <p className="mt-1 text-sm text-stone-700 dark:text-stone-200">{waiting.map(({ id }) => nameOf(id)).join(", ")}</p>
              {canEdit && (
                <button
                  type="button"
                  disabled={pending}
                  onClick={() =>
                    run(async () => {
                      const result = await arrangeGraves(cemetery.id);
                      if (result.ok) setMessage({ text: t("arranged", { placed: result.placed, left: result.left }), bad: false });
                      return result;
                    })
                  }
                  className="btn mt-3 min-h-11 disabled:opacity-60"
                >
                  {t("arrange")}
                </button>
              )}
            </div>
          )}
        </>
      )}
      {message && (
        <p role={message.bad ? "alert" : "status"} className={`text-base ${message.bad ? "text-rose-700 dark:text-rose-300" : "text-teal-800 dark:text-teal-300"}`}>
          {message.text}
        </p>
      )}

      {canEdit && loose.length > 0 && (
        <div className="flex flex-wrap items-end gap-3">
          <label className="min-w-56 flex-1 sm:max-w-sm">
            <span className="mb-1 block text-sm font-semibold text-stone-700 dark:text-stone-200">{t("looseGraves")}</span>
            <select value={joining} onChange={(event) => setLooseId(event.target.value)} className="input-base min-h-11 w-full text-base">
              {loose.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <button type="button" disabled={pending} onClick={() => run(() => addGrave(cemetery.id, joining))} className="btn min-h-11 disabled:opacity-60">
            {t("addGrave")}
          </button>
        </div>
      )}

      {canEdit && (
        <form onSubmit={resize} className="flex flex-wrap items-end gap-3">
          {number("rows", MAX_ROWS)}
          {number("columns", MAX_COLUMNS)}
          <button type="submit" disabled={pending} className={`${plan ? "btn" : "btn-primary"} min-h-11 disabled:opacity-60`}>
            {t("save")}
          </button>
        </form>
      )}
    </section>
  );
}
