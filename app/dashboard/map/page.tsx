import { MapTrifold } from "@phosphor-icons/react/ssr";
import { getActiveFamilyDb } from "@/utils/auth/family-access";
import type { Person } from "@/types";
import MapViewWrapper from "@/components/MapViewWrapper";
import { getTranslations } from "next-intl/server";

export default async function MapPage() {
  const db = await getActiveFamilyDb();
  const t = await getTranslations("map");

  const [withLocationRes, withoutLocationRes] = await Promise.all([
    db
      .from("persons")
      .select("*")
      .not("place_of_birth", "is", null)
      .order("full_name", { ascending: true })
      .execute(),
    db
      .from("persons")
      .select("*")
      .is("place_of_birth", null)
      .order("full_name", { ascending: true })
      .execute(),
  ]);

  const withLocation: Person[] = withLocationRes.data ?? [];
  const withoutLocation: Person[] = withoutLocationRes.data ?? [];

  return (
    <div className="flex flex-col md:flex-row md:h-[calc(100vh-64px)] gap-4 p-4 md:overflow-hidden">
      {/* Sidebar */}
      <aside className="max-h-64 w-full md:max-h-none md:w-72 md:shrink-0 flex flex-col bg-white dark:bg-stone-800 rounded-2xl shadow-sm border border-stone-200/60 dark:border-stone-700 overflow-hidden">
        <div className="px-4 py-3 border-b border-stone-100 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-900/50">
          <h2 className="text-sm font-semibold text-stone-700 dark:text-stone-300">
            {t("memberList")}
          </h2>
        </div>

        {/* Tab: with location */}
        <div className="flex-1 overflow-y-auto">
          <div className="px-4 py-2 bg-amber-50 dark:bg-amber-900/20 border-b border-amber-100 dark:border-amber-800/30 sticky top-0">
            <p className="text-xs font-semibold text-amber-700 dark:text-amber-400 uppercase tracking-wider">
              {t("withLocation", { count: withLocation.length })}
            </p>
          </div>
          <ul className="divide-y divide-stone-100 dark:divide-stone-700">
            {withLocation.map((person) => (
              <li key={person.id} className="px-4 py-2.5">
                <p className="text-sm font-medium text-stone-800 dark:text-stone-200 truncate">
                  {person.full_name}
                </p>
                <p className="text-xs text-stone-500 dark:text-stone-400 truncate">{person.place_of_birth}</p>
              </li>
            ))}
            {withLocation.length === 0 && (
              <li className="px-4 py-4 text-xs text-stone-500 dark:text-stone-400 italic text-center">
                {t("noMembersWithLocation")}
              </li>
            )}
          </ul>

          {/* Tab: without location */}
          <div className="px-4 py-2 bg-stone-50 dark:bg-stone-900/40 border-y border-stone-100 dark:border-stone-700 sticky top-0">
            <p className="text-xs font-semibold text-stone-500 dark:text-stone-400 uppercase tracking-wider">
              {t("withoutLocation", { count: withoutLocation.length })}
            </p>
          </div>
          <ul className="divide-y divide-stone-100 dark:divide-stone-700">
            {withoutLocation.map((person) => (
              <li key={person.id} className="px-4 py-2.5">
                <p className="text-sm font-medium text-stone-700 dark:text-stone-300 truncate">
                  {person.full_name}
                </p>
                {person.birth_year && (
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    {t("birthYear", { year: person.birth_year })}
                  </p>
                )}
              </li>
            ))}
            {withoutLocation.length === 0 && (
              <li className="px-4 py-4 text-xs text-stone-500 dark:text-stone-400 italic text-center">
                {t("allMembersLocated")}
              </li>
            )}
          </ul>
        </div>
      </aside>

      {/* Map */}
      <main className="flex-1 min-w-0 flex flex-col">
        <div className="mb-3">
          <h1 className="flex items-center gap-2 text-xl font-bold text-stone-800 dark:text-stone-100">
            <MapTrifold weight="duotone" className="size-6 text-teal-600 dark:text-teal-400" />
            {t("title")}
          </h1>
          <p className="text-sm text-stone-500 dark:text-stone-400 mt-0.5">
            {t("description")}
          </p>
        </div>
        <div className="flex-1">
          <MapViewWrapper persons={withLocation} />
        </div>
      </main>
    </div>
  );
}
