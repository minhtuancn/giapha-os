import Image from "next/image";
import { GenderSign } from "@/components/icons";
import config from "@/app/config";
import { maskName, shouldMask } from "@/utils/privacy";
import { formatAgeCard } from "@/utils/ageHelpers";
import { getDb } from "@/lib/db";
import { resolvePublicShare } from "@/lib/family/public-share";
import {
  CalendarDots,
  MagnifyingGlass,
  TreeEvergreen,
  User,
  UsersThree,
} from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

const PAGE_SIZE = 50;

interface PageProps {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ page?: string; q?: string }>;
}

interface PublicPerson {
  id: string;
  full_name: string;
  gender: "male" | "female" | "other";
  birth_year: number | null;
  death_year: number | null;
  is_deceased: boolean;
  is_in_law: boolean;
  generation: number | null;
  birth_order: number | null;
}

function GenderIcon({ gender, maleLabel, femaleLabel }: { gender: "male" | "female" | "other"; maleLabel: string; femaleLabel: string }) {
  if (gender === "male")
    return <GenderSign gender="male" title={maleLabel} className="inline size-4 text-sky-500" />;
  if (gender === "female")
    return <GenderSign gender="female" title={femaleLabel} className="inline size-4 text-rose-400" />;
  return <User weight="duotone" className="size-3.5 text-stone-500 dark:text-stone-400" />;
}

export default async function PublicFamilyTreePage({
  params,
  searchParams,
}: PageProps) {
  const tAge = await getTranslations("age");
  const { token } = await params;
  const { page: pageParam, q } = await searchParams;
  const t = await getTranslations("public");
  const tSearch = await getTranslations("search");
  const page = Math.max(1, parseInt(pageParam ?? "1", 10));

  const familyId = await resolvePublicShare(token);

  if (!familyId) {
    return (
      <div className="min-h-screen bg-stone-50 dark:bg-stone-900 flex flex-col items-center justify-center p-4">
        <div className="max-w-md w-full text-center bg-white dark:bg-stone-800 rounded-2xl shadow-sm border border-stone-200 dark:border-stone-700 p-8">
          <div className="w-14 h-14 bg-stone-100 rounded-full flex items-center justify-center mx-auto mb-4 dark:bg-stone-700">
            <TreeEvergreen weight="duotone" className="size-7 text-stone-500 dark:text-stone-400" />
          </div>
          <h1 className="text-xl font-serif font-bold text-stone-800 mb-2 dark:text-stone-100">
            {t("invalidLinkTitle")}
          </h1>
          <p className="text-stone-500 text-sm dark:text-stone-400">
            {t("invalidLinkContactDescription")}
          </p>
        </div>
      </div>
    );
  }

  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  let query = getDb(familyId)
    .from("persons")
    .select(
      "id, full_name, gender, birth_year, death_year, is_deceased, is_in_law, generation, birth_order",
      { count: "exact" },
    )
    .order("generation", { ascending: true, nullsFirst: false })
    .order("birth_order", { ascending: true, nullsFirst: false })
    .order("birth_year", { ascending: true, nullsFirst: false });

  if (q?.trim()) {
    query = query.ilike("full_name", `%${q.trim()}%`);
  }

  const { data: persons, count } = await query.range(from, to).execute();

  const totalPages = count ? Math.ceil(count / PAGE_SIZE) : 1;

  return (
    <div className="min-h-screen bg-stone-50 dark:bg-stone-900 flex flex-col">
      <header className="sticky top-0 z-20 bg-white/90 dark:bg-stone-800/90 backdrop-blur border-b border-stone-200 dark:border-stone-700">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Image src="/logo.svg" alt="" width={28} height={28} className="size-7 shrink-0" />
            <h1 className="font-serif font-bold text-stone-800 text-lg dark:text-stone-100">
              {config.siteName}
            </h1>
          </div>
          <div className="flex items-center gap-2.5 text-xs">
            <Link
              href={`/public/${token}/tree`}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-50 text-amber-700 border border-amber-200/60 rounded-lg hover:bg-teal-100 font-medium transition-colors dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800/60 dark:hover:bg-teal-900/40"
            >
              <TreeEvergreen weight="duotone" className="size-3.5" />
              {t("tree")}
            </Link>
            <Link
              href={`/public/${token}/kinship`}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-teal-50 text-teal-700 border border-teal-200/60 rounded-lg hover:bg-teal-100 font-medium transition-colors dark:bg-teal-900/30 dark:text-teal-300 dark:border-teal-800/60 dark:hover:bg-teal-900/40"
            >
              <UsersThree weight="duotone" className="size-3.5" />
              {t("kinship")}
            </Link>
            <div className="flex items-center gap-1 text-stone-500 dark:text-stone-400">
              <UsersThree weight="duotone" className="size-3.5" />
              <span>{t("memberCount", { count: count ?? 0 })}</span>
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-4xl mx-auto w-full px-4 sm:px-6 py-6 space-y-4">
        <form method="get" className="relative">
          <MagnifyingGlass weight="duotone" className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-stone-500 dark:text-stone-400 pointer-events-none" />
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder={tSearch("publicMemberPlaceholder")}
            className="w-full pl-9 pr-4 py-2.5 text-sm rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 shadow-sm focus:outline-none focus:ring-2 focus:ring-teal-400 focus:border-transparent"
          />
          {q && (
            <Link
              href="?"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-stone-500 dark:text-stone-400 hover:text-stone-600 dark:hover:text-stone-300"
            >
              {t("clear")}
            </Link>
          )}
        </form>

        {q && (
          <p className="text-sm text-stone-500 dark:text-stone-400">
            {t("searchResults", { query: q, count: count ?? 0 })}
          </p>
        )}

        <div className="bg-white dark:bg-stone-800 rounded-2xl border border-stone-200 dark:border-stone-700 shadow-sm overflow-hidden">
          {persons && persons.length > 0 ? (
            <ul className="divide-y divide-stone-100 dark:divide-stone-700">
              {(persons as PublicPerson[]).map((person) => (
                <li
                  key={person.id}
                  className="flex items-center gap-3 px-4 py-3 hover:bg-stone-50 transition-colors dark:hover:bg-stone-700"
                >
                  <div className="w-8 h-8 rounded-full bg-stone-100 flex items-center justify-center shrink-0 text-lg dark:bg-stone-700">
                        <GenderIcon gender={person.gender} maleLabel={t("male")} femaleLabel={t("female")} />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`font-medium text-stone-900 dark:text-stone-100 truncate ${person.is_deceased ? "line-through text-stone-500" : ""}`}
                      >
                        {shouldMask(person.is_deceased) ? maskName(person.full_name) : person.full_name}
                      </span>
                      {person.is_in_law && (
                        <span className="text-xs bg-purple-50 text-purple-600 border border-purple-100 px-1.5 py-0.5 rounded-full dark:bg-purple-900/30 dark:text-purple-400 dark:border-purple-800">
                          {t("inLaw")}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                      {(person.birth_year || person.death_year) && (
                        <span className="flex items-center gap-1">
                          <CalendarDots weight="duotone" className="size-3" />
                          {formatAgeCard(person, tAge)}
                        </span>
                      )}
                      {person.generation && (
                        <span>{t("generation", { generation: person.generation })}</span>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <div className="text-center py-12 text-stone-500 dark:text-stone-400">
              <UsersThree weight="duotone" className="size-10 mx-auto mb-3 opacity-40" />
              <p className="text-sm">{t("noMembers")}</p>
            </div>
          )}
        </div>

        {totalPages > 1 && (
          <nav className="flex items-center justify-center gap-2">
            {page > 1 && (
              <Link
                href={`?${new URLSearchParams({ ...(q ? { q } : {}), page: String(page - 1) })}`}
                className="px-4 py-2 text-sm rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 hover:bg-stone-50 transition-colors dark:hover:bg-stone-700"
              >
                ← {t("previous")}
              </Link>
            )}
            <span className="text-sm text-stone-500 dark:text-stone-400">
              {t("pageOf", { page, total: totalPages })}
            </span>
            {page < totalPages && (
              <Link
                href={`?${new URLSearchParams({ ...(q ? { q } : {}), page: String(page + 1) })}`}
                className="px-4 py-2 text-sm rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 hover:bg-stone-50 transition-colors dark:hover:bg-stone-700"
              >
                {t("next")} →
              </Link>
            )}
          </nav>
        )}
      </main>

      <footer className="border-t border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 py-4 text-center text-xs text-stone-500 dark:text-stone-400">
        {config.siteName} · {t("publicView")}
      </footer>
    </div>
  );
}
