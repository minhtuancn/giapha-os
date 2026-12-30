import { useTranslations } from "next-intl";
import { formatDay } from "@/lib/graves/format";
import type { CareReport, Service } from "@/lib/care/values";
import { useDates } from "@/components/DisplayProvider";

export const money = (amount: number) => new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(amount);

/** What was asked for, seen by the family and by the worker alike. */
export function Asked({ services, note, dueOn, price }: { services: Service[]; note: string; dueOn: string | null; price?: number }) {
  const t = useTranslations("care");
  return (
    <div className="space-y-2 text-base text-stone-700 dark:text-stone-200">
      {services.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {services.map((service) => (
            <li key={service} className="rounded-full bg-teal-50 px-3 py-1 text-sm font-medium text-teal-900 dark:bg-teal-950 dark:text-teal-100">
              {t(`services.${service}`)}
            </li>
          ))}
        </ul>
      )}
      {note && <p className="break-words whitespace-pre-line">{note}</p>}
      {(dueOn || price !== undefined) && (
        <p>
          {[dueOn && t("dueBy", { day: formatDay(dueOn) }), price !== undefined && (price > 0 ? t("costs", { price: money(price) }) : t("free"))].filter(Boolean).join(" · ")}
        </p>
      )}
    </div>
  );
}

export function Reports({ reports }: { reports: CareReport[] }) {
  const t = useTranslations("care");
  const show = useDates();
  return (
    <ul className="space-y-4">
      {reports.map((report) => (
        <li key={report.id}>
          <p className="text-sm text-stone-600 dark:text-stone-300">{t("reportedAt", { time: show.moment(report.at) })}</p>
          {report.note && <p className="text-base break-words whitespace-pre-line text-stone-800 dark:text-stone-100">{report.note}</p>}
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {report.photos.map((photo, index) => (
              <a key={photo} href={photo} target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-xl bg-stone-200 dark:bg-stone-800">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photo} alt={t("photo", { number: index + 1 })} loading="lazy" className="aspect-[4/3] w-full object-cover" />
              </a>
            ))}
          </div>
        </li>
      ))}
    </ul>
  );
}
