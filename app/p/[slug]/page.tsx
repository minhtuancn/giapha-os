import { GenderSign } from "@/components/icons";
import config from "@/app/config";
import { maskName, shouldMask } from "@/utils/privacy";
import { formatAgeCard } from "@/utils/ageHelpers";
import { getDb } from "@/lib/db";
import {
  CalendarDots,
  MagnifyingGlass,
  TreeEvergreen,
  User,
  UsersThree,
} from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { decodeSlug } from "@/utils/slugify";

const PAGE_SIZE = 50;

interface PageProps {
  params: Promise<{ slug: string }>;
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

// Marketplace Themes Mapping
const themes: Record<string, any> = {
  classic: {
    bg: "bg-stone-50 dark:bg-stone-900",
    header: "bg-white/90 dark:bg-stone-800/90 border-stone-200",
    text: "text-stone-800 dark:text-stone-100",
    card: "bg-white dark:bg-stone-800 border-stone-200",
    primary: "text-amber-600",
    primaryBg: "bg-amber-50 text-amber-700 border-amber-200/60",
    hover: "hover:bg-stone-50",
  },
  modern: {
    bg: "bg-slate-50 dark:bg-slate-900",
    header: "bg-white/90 dark:bg-slate-800/90 border-slate-200",
    text: "text-slate-900 dark:text-slate-100",
    card: "bg-white dark:bg-slate-800 border-slate-200 shadow-md rounded-2xl",
    primary: "text-blue-600",
    primaryBg: "bg-blue-50 text-blue-700 border-blue-200/60",
    hover: "hover:bg-slate-50",
  },
  zen: {
    bg: "bg-[#f4f7f4] dark:bg-[#1a2e1a]",
    header: "bg-[#e8efe8]/90 dark:bg-[#253f25]/90 border-[#c5d8c5]",
    text: "text-[#2d4a2d] dark:text-[#d3e5d3]",
    card: "bg-white dark:bg-[#2a452a] border-[#d4e2d4]",
    primary: "text-[#3a753a]",
    primaryBg: "bg-[#eaf4ea] text-[#2c5f2c] border-[#b8d8b8]",
    hover: "hover:bg-[#f9fbf9]",
  },
  lotus: {
    bg: "bg-[#fff5f8] dark:bg-[#3d1a26]",
    header: "bg-[#ffe4ed]/90 dark:bg-[#4d2433]/90 border-[#ffb3cf]",
    text: "text-[#5e223b] dark:text-[#ffdae6]",
    card: "bg-white dark:bg-[#4a2231] border-[#ffd1e3]",
    primary: "text-[#d14b7e]",
    primaryBg: "bg-[#fff0f5] text-[#b33966] border-[#ffc2da]",
    hover: "hover:bg-[#fffbfc]",
  },
};

export default async function PublicMarketplacePage({
  params,
  searchParams,
}: PageProps) {
  const tAge = await getTranslations("age");
  const { slug } = await params;
  const { page: pageParam, q } = await searchParams;
  const t = await getTranslations("public");
  const tSearch = await getTranslations("search");
  const page = Math.max(1, parseInt(pageParam ?? "1", 10));

  const db = getDb();

  // Find family by slug
  const { data: family } = await db.from("families").select("id, name").eq("slug", decodeSlug(slug)).maybeSingle();

  if (!family) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <h1>{t("familyNotFound")}</h1>
      </div>
    );
  }

  // Get marketplace public profile
  const { data: publicProfile } = await db
    .from("family_public_profiles")
    .select("*")
    .eq("family_id", family.id)
    .maybeSingle();

  if (!publicProfile?.is_listed_public) {
    return (
      <div className="min-h-screen bg-stone-50 dark:bg-stone-900 flex flex-col items-center justify-center p-4">
        <div className="max-w-md w-full text-center bg-white dark:bg-stone-800 rounded-2xl shadow-sm border border-stone-200 dark:border-stone-700 p-8">
          <div className="w-14 h-14 bg-stone-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <TreeEvergreen weight="duotone" className="size-7 text-stone-500 dark:text-stone-400" />
          </div>
          <h1 className="text-xl font-serif font-bold text-stone-800 mb-2">
            {t("private")}
          </h1>
          <p className="text-stone-500 text-sm">
            {t("notPublic")}
          </p>
        </div>
      </div>
    );
  }

  const themeKey = publicProfile.theme_template || "classic";
  const tks = themes[themeKey] || themes["classic"];

  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  // Recreate db client with tenant scope so it reads the correct family
  const tenantDb = getDb(family.id);

  let query = tenantDb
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
  const _totalPages = count ? Math.ceil(count / PAGE_SIZE) : 1;

  return (
    <div className={`min-h-screen flex flex-col ${tks.bg}`}>
      <header className={`sticky top-0 z-20 backdrop-blur border-b ${tks.header}`}>
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className={`p-2 rounded-xl ${tks.primaryBg}`}>
              <TreeEvergreen weight="duotone" className={`size-6 ${tks.primary}`} />
            </div>
            <div>
              <h1 className={`font-serif font-bold text-xl ${tks.text}`}>
                {publicProfile.display_name || family.name}
              </h1>
              {publicProfile.founder_name && (
                <p className="text-xs opacity-70">{t("founder", { name: publicProfile.founder_name })}</p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2.5 text-xs">
            <div className="flex items-center gap-1 text-stone-500">
              <UsersThree weight="duotone" className="size-4" />
              <span className="font-medium text-sm">{count ?? 0}</span>
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-4xl mx-auto w-full px-4 sm:px-6 py-8 space-y-6">
        <form method="get" className="relative">
          <MagnifyingGlass weight="duotone" className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-stone-500 dark:text-stone-400 pointer-events-none" />
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder={tSearch("publicMemberPlaceholder")}
            className="w-full pl-9 pr-4 py-3 text-sm rounded-xl border border-stone-200 dark:border-stone-700 bg-white/50 dark:bg-stone-800/50 backdrop-blur shadow-sm focus:outline-none focus:ring-2 focus:ring-amber-400 focus:border-transparent"
          />
          {q && (
            <Link
              href="?"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-stone-500 dark:text-stone-400 hover:text-stone-600"
            >
              {t("clear")}
            </Link>
          )}
        </form>

        <div className={`border shadow-sm overflow-hidden rounded-2xl ${tks.card}`}>
          {persons && persons.length > 0 ? (
            <ul className="divide-y divide-stone-100/10">
              {(persons as PublicPerson[]).map((person) => (
                <li
                  key={person.id}
                  className={`flex items-center gap-3 px-4 py-3 transition-colors ${tks.hover}`}
                >
                  <div className="w-10 h-10 rounded-full bg-stone-100 flex items-center justify-center shrink-0 text-lg">
                        <GenderIcon gender={person.gender} maleLabel={t("male")} femaleLabel={t("female")} />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`font-medium ${tks.text} truncate ${person.is_deceased ? "line-through opacity-50" : ""}`}
                      >
                        {shouldMask(person.is_deceased) ? maskName(person.full_name) : person.full_name}
                      </span>
                      {person.is_in_law && (
                        <span className="text-xs bg-stone-100 text-stone-600 px-1.5 py-0.5 rounded-full">
                          {t("inLaw")}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 text-xs opacity-60 mt-0.5">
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
            <div className="text-center py-12 opacity-50">
              <UsersThree weight="duotone" className="size-10 mx-auto mb-3" />
              <p className="text-sm">{t("noMembers")}</p>
            </div>
          )}
        </div>
      </main>

      <footer className="py-6 text-center text-xs opacity-50">
        {config.siteName}
      </footer>
    </div>
  );
}
