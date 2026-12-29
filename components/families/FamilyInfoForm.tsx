"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { type FormEvent, useState, useTransition } from "react";
import { type FamilyInfo, updateFamilyInfo } from "@/app/actions/families";

const field = "input-base min-h-11 w-full text-base";
const caption = "mb-1 block text-sm font-semibold text-stone-700 dark:text-stone-200";

/** The name of a family and what describes it, for its admins. */
export default function FamilyInfoForm({ id, initial }: { id: string; initial: FamilyInfo }) {
  const t = useTranslations("familyDetail");
  const tActions = useTranslations("actions");
  const router = useRouter();
  const [info, setInfo] = useState(initial);
  const [message, setMessage] = useState<{ text: string; failed: boolean } | null>(null);
  const [pending, startTransition] = useTransition();
  const set = (change: Partial<FamilyInfo>) => {
    setMessage(null);
    setInfo((before) => ({ ...before, ...change }));
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    startTransition(async () => {
      const { error } = await updateFamilyInfo(id, info).catch(() => ({ error: t("saveFailed") }));
      setMessage({ text: error ?? t("saved"), failed: Boolean(error) });
      if (!error) router.refresh();
    });
  };

  const number = (key: "gio_to_lunar_day" | "gio_to_lunar_month", max: number) => (
    <select id={key} value={info[key]} onChange={(event) => set({ [key]: Number(event.target.value) })} className={field}>
      {Array.from({ length: max }, (_, index) => index + 1).map((value) => (
        <option key={value} value={value}>{value}</option>
      ))}
    </select>
  );

  return (
    <form onSubmit={submit} aria-label={t("editTitle")} className="grid gap-4 rounded-3xl border border-stone-200 bg-white p-5 sm:grid-cols-2 sm:p-6 dark:border-stone-700 dark:bg-stone-900">
      <div className="sm:col-span-2">
        <label htmlFor="family-name" className={caption}>{t("name")}</label>
        <input id="family-name" required minLength={3} maxLength={120} value={info.name} onChange={(event) => set({ name: event.target.value })} className={field} />
      </div>
      <div className="sm:col-span-2">
        <label htmlFor="family-description" className={caption}>{t("description")}</label>
        <textarea id="family-description" rows={4} maxLength={1000} value={info.description} onChange={(event) => set({ description: event.target.value })} className={field} />
      </div>
      <div className="sm:col-span-2">
        <label htmlFor="family-region" className={caption}>{t("region")}</label>
        <select id="family-region" value={info.kinship_region} onChange={(event) => set({ kinship_region: event.target.value })} className={field}>
          <option value="bac">{t("regionNorth")}</option>
          <option value="trung">{t("regionCentral")}</option>
          <option value="nam">{t("regionSouth")}</option>
        </select>
      </div>
      <div className="sm:col-span-2">
        <label htmlFor="family-day" className={caption}>{t("ancestorDayName")}</label>
        <input id="family-day" maxLength={120} value={info.gio_to_name} onChange={(event) => set({ gio_to_name: event.target.value })} className={field} />
      </div>
      <div>
        <label htmlFor="gio_to_lunar_day" className={caption}>{t("ancestorDay")}</label>
        {number("gio_to_lunar_day", 30)}
      </div>
      <div>
        <label htmlFor="gio_to_lunar_month" className={caption}>{t("ancestorMonth")}</label>
        {number("gio_to_lunar_month", 12)}
      </div>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <button type="submit" disabled={pending} className="btn-primary min-h-11 disabled:opacity-60">
          {pending ? tActions("saving") : tActions("save")}
        </button>
        {message && (
          <p role={message.failed ? "alert" : "status"} className={message.failed ? "text-rose-700 dark:text-rose-300" : "text-teal-800 dark:text-teal-300"}>
            {message.text}
          </p>
        )}
      </div>
    </form>
  );
}
