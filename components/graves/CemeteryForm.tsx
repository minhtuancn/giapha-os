"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { type FormEvent, type ReactNode, useId, useState, useTransition } from "react";
import { type CemeteryInput, saveCemetery } from "@/app/actions/cemeteries";
import { CEMETERY_KINDS, type CemeterySummary } from "@/lib/graves/overview";
import { REGIONS } from "@/lib/graves/tomb";
import PlaceInput from "@/components/PlaceInput";
import { inputOf, NEW_CEMETERY } from "./cemeteryInput";

function Field({ label, wide = false, children }: { label: string; wide?: boolean; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div className={wide ? "sm:col-span-2" : ""}>
      <label htmlFor={id} className="mb-1 block text-sm font-semibold text-stone-700 dark:text-stone-200">
        {label}
      </label>
      {children(id)}
    </div>
  );
}

/** Adds a cemetery, or changes what is written about one. */
export default function CemeteryForm({ cemetery, onDone, onCancel }: { cemetery?: CemeterySummary; onDone?: () => void; onCancel: () => void }) {
  const t = useTranslations("cemeteries");
  const tTomb = useTranslations("tombStyles");
  const router = useRouter();
  const [input, setInput] = useState<CemeteryInput>(cemetery ? inputOf(cemetery) : NEW_CEMETERY);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const set = (values: Partial<CemeteryInput>) => setInput((before) => ({ ...before, ...values }));
  const measured = input.boundary.length >= 3;
  const style = "input-base min-h-11 w-full text-base";

  const submit = (event: FormEvent) => {
    event.preventDefault();
    startTransition(async () => {
      setError(null);
      const result = await saveCemetery(cemetery?.id ?? null, input).catch(() => ({ ok: false, error: "failed" }) as const);
      if (!result.ok) return setError(t(`errors.${result.error}`));
      if (cemetery) {
        router.refresh();
        onDone?.();
      } else {
        router.push(`/dashboard/cemeteries/${result.id}`);
      }
    });
  };

  return (
    <form onSubmit={submit} className="grid gap-4 rounded-3xl border border-stone-200 bg-white p-5 sm:grid-cols-2 sm:p-6 dark:border-stone-700 dark:bg-stone-900">
      <Field label={t("name")} wide>
        {(id) => <input id={id} required maxLength={200} value={input.name} onChange={(event) => set({ name: event.target.value })} className={style} />}
      </Field>
      <Field label={t("address")} wide>
        {(id) => <PlaceInput id={id} value={input.address} onChange={(address) => set({ address })} className={style} />}
      </Field>
      <Field label={t("kind")}>
        {(id) => (
          <select id={id} value={input.kind} onChange={(event) => set({ kind: event.target.value })} className={style}>
            {CEMETERY_KINDS.map((kind) => (
              <option key={kind} value={kind}>
                {t(`kinds.${kind}`)}
              </option>
            ))}
          </select>
        )}
      </Field>
      <Field label={t("region")}>
        {(id) => (
          <select id={id} value={input.region} onChange={(event) => set({ region: event.target.value })} className={style}>
            {REGIONS.map((region) => (
              <option key={region} value={region}>
                {tTomb(`regions.${region}`)}
              </option>
            ))}
          </select>
        )}
      </Field>
      {cemetery && (
        <>
          <Field label={t("manager")}>
            {(id) => <input id={id} maxLength={120} value={input.managerName} onChange={(event) => set({ managerName: event.target.value })} className={style} />}
          </Field>
          <Field label={t("managerPhone")}>
            {(id) => <input id={id} type="tel" maxLength={40} value={input.managerPhone} onChange={(event) => set({ managerPhone: event.target.value })} className={style} />}
          </Field>
          {measured ? (
            <p className="text-base text-stone-600 sm:col-span-2 dark:text-stone-300">{t("areaFromMap", { area: input.area ?? 0 })}</p>
          ) : (
            <Field label={t("area")}>
              {(id) => (
                <input
                  id={id}
                  type="number"
                  inputMode="decimal"
                  min={1}
                  step="any"
                  value={input.area ?? ""}
                  onChange={(event) => set({ area: event.target.value ? Number(event.target.value) : null })}
                  className={style}
                />
              )}
            </Field>
          )}
          <Field label={t("noteLabel")} wide>
            {(id) => <textarea id={id} rows={3} maxLength={2000} value={input.description} onChange={(event) => set({ description: event.target.value })} className={style} />}
          </Field>
        </>
      )}
      {error && (
        <p role="alert" className="text-base text-rose-700 sm:col-span-2 dark:text-rose-300">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2 sm:col-span-2">
        <button type="submit" disabled={pending} className="btn-primary min-h-11 disabled:opacity-60">
          {pending ? t("saving") : cemetery ? t("save") : t("create")}
        </button>
        <button type="button" onClick={onCancel} className="btn min-h-11">
          {t("cancel")}
        </button>
      </div>
    </form>
  );
}
