import config from "@/app/config";
import { maskName, shouldMask } from "@/utils/privacy";
import { formatAgeCard } from "@/utils/ageHelpers";
import { getDb } from "@/lib/db";
import { timingSafeEqual } from "crypto";
import {
  CalendarDots,
  MagnifyingGlass,
  TreeEvergreen,
  User,
  UsersThree,
} from "@phosphor-icons/react";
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
    return <span className="text-sky-500" title={maleLabel}>♂</span>;
  if (gender === "female")
    return <span className="text-rose-400" title={femaleLabel}>♀</span>;
  return <User weight="duotone" className="size-3.5 text-stone-400" />;
}

export default async function PublicFamilyTreePage({
  params,
  searchParams,
}: PageProps) {
  const { token } = await params;
  const { page: pageParam, q } = await searchParams;
  const t = await getTranslations("public");
  const tSearch = await getTranslations("search");
  const page = Math.max(1, parseInt(pageParam ?? "1", 10));

  const db = getDb();

  const [{ data: tokenSetting }, { data: enabledSetting }] = await Promise.all([
    db.from("family_settings").select("setting_value").eq("setting_key", "public_share_token").maybeSingle(),
    db.from("family_settings").select("setting_value").eq("setting_key", "public_share_enabled").maybeSingle(),
  ]);

  const isEnabled = enabledSetting?.setting_value === "true";
  const storedToken = tokenSetting?.setting_value ?? "";
  const isValidToken =
    storedToken.length > 0 &&
    token.length === storedToken.length &&
    timingSafeEqual(Buffer.from(token), Buffer.from(storedToken));

  if (!isEnabled || !isValidToken) {
    return (
      <div className="min-h-screen bg-stone-50 dark:bg-stone-900 flex flex-col items-center justify-center p-4">
        <div className="max-w-md w-full text-center bg-white dark:bg-stone-800 rounded-2xl shadow-sm border border-stone-200 dark:border-stone-700 p-8">
          <div className="w-14 h-14 bg-stone-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <TreeEvergreen weight="duotone" className="size-7 text-stone-400" />
          </div>
          <h1 className="text-xl font-serif font-bold text-stone-800 mb-2">
            {t("invalidLinkTitle")}
          </h1>
          <p className="text-stone-500 text-sm">
            {t("invalidLinkContactDescription")}
          </p>
        </div>
      </div>
    );
  }

  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  let query = db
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
            <TreeEvergreen weight="duotone" className="size-5 text-amber-600 shrink-0" />
            <h1 className="font-serif font-bold text-stone-800 text-lg">
              {config.siteName}
            </h1>
          </div>
          <div className="flex items-center gap-2.5 text-xs">
            <Link weight="duotone"
              href={`/public/${token}/tree`}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-50 text-amber-700 border border-amber-200/60 rounded-lg hover:bg-amber-100 font-medium transition-colors"
            >
              <TreeEvergreen weight="duotone" className="size-3.5" />
              {t("tree")}
            </Link>
            <Link weight="duotone"
              href={`/public/${token}/kinship`}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-violet-50 text-violet-700 border border-violet-200/60 rounded-lg hover:bg-violet-100 font-medium transition-colors"
            >
              <UsersThree weight="duotone" className="size-3.5" />
              {t("kinship")}
            </Link>
            <div className="flex items-center gap-1 text-stone-400">
              <UsersThree weight="duotone" className="size-3.5" />
              <span>{t("memberCount", { count: count ?? 0 })}</span>
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-4xl mx-auto w-full px-4 sm:px-6 py-6 space-y-4">
        <form method="get" className="relative">
          <MagnifyingGlass weight="duotone" className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-stone-400 pointer-events-none" />
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder={tSearch("publicMemberPlaceholder")}
            className="w-full pl-9 pr-4 py-2.5 text-sm rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 shadow-sm focus:outline-none focus:ring-2 focus:ring-amber-400 focus:border-transparent"
          />
          {q && (
            <Link weight="duotone"
              href="?"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-stone-400 hover:text-stone-600"
            >
              {t("clear")}
            </Link>
          )}
        </form>

        {q && (
          <p className="text-sm text-stone-500">
            {t("searchResults", { query: q, count: count ?? 0 })}
          </p>
        )}

        <div className="bg-white dark:bg-stone-800 rounded-2xl border border-stone-200 dark:border-stone-700 shadow-sm overflow-hidden">
          {persons && persons.length > 0 ? (
            <ul className="divide-y divide-stone-100">
              {(persons as PublicPerson[]).map((person) => (
                <li
                  key={person.id}
                  className="flex items-center gap-3 px-4 py-3 hover:bg-stone-50 transition-colors"
                >
                  <div className="w-8 h-8 rounded-full bg-stone-100 flex items-center justify-center shrink-0 text-lg">
                        <GenderIcon gender={person.gender} maleLabel={t("male")} femaleLabel={t("female")} />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`font-medium text-stone-900 dark:text-stone-100 truncate ${person.is_deceased ? "line-through text-stone-400" : ""}`}
                      >
                        {shouldMask(person.is_deceased) ? maskName(person.full_name) : person.full_name}
                      </span>
                      {person.is_in_law && (
                        <span className="text-xs bg-purple-50 text-purple-600 border border-purple-100 px-1.5 py-0.5 rounded-full">
                          {t("inLaw")}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 text-xs text-stone-400 mt-0.5">
                      {(person.birth_year || person.death_year) && (
                        <span className="flex items-center gap-1">
                          <CalendarDots weight="duotone" className="size-3" />
                          {formatAgeCard(person)}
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
            <div className="text-center py-12 text-stone-400">
              <UsersThree weight="duotone" className="size-10 mx-auto mb-3 opacity-40" />
              <p className="text-sm">{t("noMembers")}</p>
            </div>
          )}
        </div>

        {totalPages > 1 && (
          <nav className="flex items-center justify-center gap-2">
            {page > 1 && (
              <Link weight="duotone"
                href={`?${new URLSearchParams({ ...(q ? { q } : {}), page: String(page - 1) })}`}
                className="px-4 py-2 text-sm rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 hover:bg-stone-50 transition-colors"
              >
                ← {t("previous")}
              </Link>
            )}
            <span className="text-sm text-stone-500 dark:text-stone-400">
              {t("pageOf", { page, total: totalPages })}
            </span>
            {page < totalPages && (
              <Link weight="duotone"
                href={`?${new URLSearchParams({ ...(q ? { q } : {}), page: String(page + 1) })}`}
                className="px-4 py-2 text-sm rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 hover:bg-stone-50 transition-colors"
              >
                {t("next")} →
              </Link>
            )}
          </nav>
        )}
      </main>

      <footer className="border-t border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 py-4 text-center text-xs text-stone-400">
        {config.siteName} · {t("publicView")}
      </footer>
    </div>
  );
}
