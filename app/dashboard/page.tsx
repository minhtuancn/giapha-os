import { getDb } from "@/lib/db";
import { getTodayLunar } from "@/utils/dateHelpers";
import { getUserFamilies } from "@/utils/familyAuth";
import { getAccountNames } from "@/utils/accountNames";
import { getProfile, getUser } from "@/utils/auth/queries";
import { redirect } from "next/navigation";
import Link from "next/link";
import {
  ArrowRight,
  Crown,
  FlowerLotus,
  PlusCircle,
  Ticket,
  TreeStructure,
  UsersThree,
} from "@phosphor-icons/react/ssr";
import { getLocale, getTranslations } from "next-intl/server";
import HeroPanel, { HERO_PRIMARY, HERO_SECONDARY } from "@/components/HeroPanel";
import FamilyDefaultsClient from "@/components/FamilyDefaultsClient";
import DailyFortuneCard from "@/components/DailyFortuneCard";
import InstallApp from "@/components/InstallApp";
import PlanBanner from "@/components/PlanBanner";
import AccountNotes from "@/components/dashboard/AccountNotes";
import FamilyBoard from "@/components/dashboard/FamilyBoard";
import FamilySwitch from "@/components/dashboard/FamilySwitch";
import { familyOverview } from "@/lib/dashboard/overview";
import { getReader } from "@/lib/feed/reader";
import { getPlanTier } from "@/lib/plan";
export const dynamic = "force-dynamic";

const ROLE_BADGE: Record<string, string> = {
  owner: "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300",
  admin: "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300",
  editor: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300",
  member: "bg-stone-100 text-stone-600 dark:bg-stone-700 dark:text-stone-300",
};

interface Props {
  searchParams: Promise<{ family?: string | string[] }>;
}

export default async function PersonalHomePage({ searchParams }: Props) {
  const t = await getTranslations("personalHome");
  const tf = await getTranslations("families");
  const tNav = await getTranslations("nav");
  const td = await getTranslations("dashboardWorkflow");
  const tDash = await getTranslations("dashboardFamily");
  const user = await getUser();
  if (!user) redirect("/login");

  const db = getDb();

  const [families, prefsResult, profile] = await Promise.all([
    getUserFamilies(user.id),
    db
      .from("user_preferences")
      .select("default_family_id")
      .eq("user_id", user.id)
      .maybeSingle(),
    getProfile(),
  ]);
  const { data: prefs } = prefsResult;
  const defaultFamilyId =
    (prefs as { default_family_id?: string | null } | null)?.default_family_id ?? null;

  // Member counts per family
  const counts = await Promise.all(
    families.map(async (f) => {
      const [countRes, planTier] = await Promise.all([
        db
          .from("persons")
          .select("id", { count: "exact", head: true })
          .eq("family_id", f.id)
          .execute(),
        getPlanTier(f.id),
      ]);
      return { familyId: f.id, count: countRes.count ?? 0, planTier };
    }),
  );
  const countMap = new Map(counts.map((c) => [c.familyId, c.count]));
  const planMap = new Map(counts.map((c) => [c.familyId, c.planTier]));

  const defaultFamily =
    families.find((f) => f.id === defaultFamilyId) ?? families[0] ?? null;

  const wanted = (await searchParams).family;
  const shown = families.find(({ slug }) => slug === wanted) ?? defaultFamily;
  const summary = counts.find(({ familyId }) => familyId === shown?.id);
  const [reader, overview, names] = await Promise.all([
    getReader(user.id, profile?.role),
    shown ? familyOverview(shown, tDash("ancestorDay")) : null,
    getAccountNames([user.id]),
  ]);
  const name = names.get(user.id);

  const lunar = getTodayLunar();
  const now = new Date();
  const todayLabel = now.toLocaleDateString(await getLocale(), {
    timeZone: "Asia/Ho_Chi_Minh",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const todayLunarLabel = `${td("dashboardHome.lunarCalendar")}: ${lunar.lunarDayStr} ${td("dashboardHome.lunarYear", { year: lunar.lunarYear })}`;

  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      <div className="space-y-6 sm:space-y-8">
        <HeroPanel
          eyebrow={name ? t("greetingName", { name }) : t("greeting")}
          title={t("title")}
          description={
            <>
              <p className="text-base font-semibold text-white">{todayLabel}</p>
              <p>{todayLunarLabel}</p>
            </>
          }
          watermark={<TreeStructure weight="duotone" />}
        >
          {shown && (
            <>
              <Link href={`/f/${shown.slug}/tree`} className={HERO_PRIMARY}>
                <TreeStructure weight="duotone" className="size-5" aria-hidden="true" />
                {tNav("tree")}
              </Link>
              <Link href={`/f/${shown.slug}/graves`} className={HERO_SECONDARY}>
                <FlowerLotus weight="duotone" className="size-5" aria-hidden="true" />
                {tNav("graves")}
              </Link>
            </>
          )}
          <Link href="/families" className={HERO_SECONDARY}>
            <UsersThree weight="duotone" className="size-5" aria-hidden="true" />
            {t("myFamilies")}
          </Link>
        </HeroPanel>

        {shown && overview && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-serif text-xl font-bold text-stone-900 dark:text-stone-100">
                <Link href={`/f/${shown.slug}/dashboard`} className="hover:text-teal-700 dark:hover:text-teal-300">
                  {shown.name}
                </Link>
              </h2>
              {families.length > 1 && <FamilySwitch value={shown.slug} families={families.map(({ slug, name }) => ({ slug, name }))} />}
            </div>
            <AccountNotes userId={user.id} familyId={shown.id} />
            <FamilyBoard family={shown} overview={overview} reader={reader} canEdit={["owner", "admin", "editor"].includes(shown.my_role)} />
          </section>
        )}

        <InstallApp dismissible />

        {shown && summary?.planTier === "free" && <PlanBanner tier="free" memberCount={summary.count} memberMax={50} familyId={shown.id} />}

        {/* Someone with one family sees it above. */}
        {families.length !== 1 && (
        <section>
          <h2 className="mb-3 font-serif text-xl font-bold text-stone-900 dark:text-stone-100">
            {t("myFamilies")}
          </h2>
          {families.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-stone-300 dark:border-stone-600 p-10 text-center">
              <p className="text-stone-500 dark:text-stone-400 mb-4">
                {t("noFamilies")}
              </p>
              <div className="flex flex-wrap justify-center gap-3">
                <Link
                  href="/families/new"
                  className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700"
                >
                  <PlusCircle weight="duotone" className="size-4" />
                  {t("createFamily")}
                </Link>
                <Link
                  href="/families"
                  className="inline-flex items-center gap-2 rounded-xl border border-stone-300 dark:border-stone-600 px-4 py-2 text-sm font-semibold text-stone-700 dark:text-stone-200 hover:border-teal-400"
                >
                  <Ticket weight="duotone" className="size-4" />
                  {t("joinFamily")}
                </Link>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {families.map((fam) => (
                <div
                  key={fam.id}
                  className="group rounded-2xl border border-stone-200/70 dark:border-stone-700/70 bg-white dark:bg-stone-800 p-4 sm:p-5 shadow-sm hover:border-teal-400 hover:shadow-md transition-all"
                >
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <h3 className="font-bold text-stone-800 dark:text-stone-100 leading-snug">
                      {fam.name}
                    </h3>
                    <FamilyDefaultsClient
                      familyId={fam.id}
                      isDefault={fam.id === defaultFamily?.id}
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 mt-2 mb-3">
                    <span
                      className={`text-xs px-2 py-0.5 rounded-full font-semibold ${ROLE_BADGE[fam.my_role] ?? ROLE_BADGE.member}`}
                    >
                      {fam.my_role === "owner"
                        ? tf("roleOwner")
                        : fam.my_role === "admin"
                          ? tf("roleAdmin")
                          : fam.my_role === "editor"
                            ? tf("roleEditor")
                            : tf("roleMember")}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs text-stone-500 dark:text-stone-400">
                      <UsersThree className="size-3.5" />
                      {t("memberCount", { count: countMap.get(fam.id) ?? 0 })}
                    </span>
                    {planMap.get(fam.id) === "free" && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600 dark:text-amber-400">
                        <Crown weight="fill" className="size-3.5" />
                        {t("freePlan")}
                      </span>
                    )}
                    {planMap.get(fam.id) === "pro" && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-teal-600 dark:text-teal-400">
                        <Crown weight="fill" className="size-3.5" />
                        Pro
                      </span>
                    )}
                  </div>
                  <Link
                    href={`/f/${fam.slug}/dashboard`}
                    className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-stone-100 dark:bg-stone-700/60 px-3 py-2 text-sm font-semibold text-stone-700 dark:text-stone-200 group-hover:bg-teal-600 group-hover:text-white transition-colors"
                  >
                    {t("openFamily")}
                    <ArrowRight weight="bold" className="size-4" />
                  </Link>
                </div>
              ))}
            </div>
          )}
          <p className="mt-3 text-xs text-stone-500 dark:text-stone-400">{t("chooseFamilyHint")}</p>
        </section>
        )}

        <DailyFortuneCard
          favLinks={families.slice(0, 6).map((f) => ({
            label: f.name,
            href: `/f/${f.slug}/tree`,
            icon: "🌳",
          }))}
        />
      </div>
    </main>
  );
}
