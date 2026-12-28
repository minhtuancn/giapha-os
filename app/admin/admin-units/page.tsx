import { MapPin } from "@phosphor-icons/react/ssr";
import { getLocale, getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { PLACES_SOURCE, provinces, wardCount, wardsOf } from "@/lib/places/vietnam";
import { getIsAdmin } from "@/utils/auth/queries";
import AdminUnitsClient from "./AdminUnitsClient";

export const dynamic = "force-dynamic";

export default async function AdminUnitsPage() {
  if (!(await getIsAdmin())) redirect("/dashboard");
  const [t, locale] = await Promise.all([getTranslations("admin.adminUnits"), getLocale()]);
  const date = new Date(`${PLACES_SOURCE.asOf}T00:00:00Z`).toLocaleDateString(locale, { timeZone: "UTC" });

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
      <header>
        <h1 className="flex items-center gap-2 font-serif text-2xl font-bold text-stone-900 dark:text-stone-100">
          <MapPin weight="duotone" className="size-6 text-teal-600 dark:text-teal-400" />
          {t("title")}
        </h1>
        <p className="mt-1 text-base text-stone-600 dark:text-stone-300">{t("summary", { provinces: provinces.length, wards: wardCount })}</p>
        <p className="mt-1 text-sm text-stone-600 dark:text-stone-300">
          {t("asOf", { date })}{" "}
          <a href={PLACES_SOURCE.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-teal-700 underline dark:text-teal-300">
            {PLACES_SOURCE.name}
          </a>
          . {t("update")}
        </p>
      </header>
      <AdminUnitsClient provinces={provinces.map(({ id, name, code }) => ({ id, name, code, count: wardsOf(id).length }))} />
    </div>
  );
}
