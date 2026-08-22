import { getDb } from "@/lib/db";
import { getTodayLunar } from "@/utils/dateHelpers";
import { computeEventsAsync } from "@/utils/eventHelpers";
import { getUserFamilies } from "@/utils/familyAuth";
import { getUser } from "@/utils/auth/queries";
import { redirect } from "next/navigation";
import Link from "next/link";
import {
  ArrowRight,
  Crown,
  PlusCircle,
  Ticket,
  UsersThree,
  UserCircle,
} from "@phosphor-icons/react/ssr";
import { getTranslations } from "next-intl/server";
import FamilyDefaultsClient from "@/components/FamilyDefaultsClient";
import DailyFortuneCard from "@/components/DailyFortuneCard";
import NewsFeed from "@/components/social/NewsFeed";
import PlanBanner from "@/components/PlanBanner";
import WeatherCard from "@/components/WeatherCard";
import { getPlanTier } from "@/lib/plan";
import FamilyFeed, {
  FeedEvent,
  FeedGrave,
  FeedMember,
  FeedPhoto,
} from "@/components/FamilyFeed";

export const dynamic = "force-dynamic";

const ROLE_BADGE: Record<string, string> = {
  owner: "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300",
  admin: "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300",
  editor: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300",
  member: "bg-stone-100 text-stone-600 dark:bg-stone-700 dark:text-stone-300",
};

export default async function PersonalHomePage() {
  const t = await getTranslations("personalHome");
  const tf = await getTranslations("families");
  const td = await getTranslations("dashboardWorkflow");
  const user = await getUser();
  if (!user) redirect("/login");

  const db = getDb();

  const families = await getUserFamilies(user.id);

  // User's default family preference
  const { data: prefs } = await db
    .from("user_preferences")
    .select("default_family_id")
    .eq("user_id", user.id)
    .maybeSingle();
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

  // ── Feed data for the default family ──────────────────────────────
  let feedEvents: FeedEvent[] = [];
  let newestMembers: FeedMember[] = [];
  let photos: FeedPhoto[] = [];
  let graves: FeedGrave[] = [];
  let todayLabel = "";
  let todayLunarLabel = "";

      // Plan banner for default family
    let planTier = "free";
    let planMemberCount = 0;
    let planMemberMax = 50;
    if (defaultFamily) {
      planTier = await getPlanTier(defaultFamily.id);
      const { count } = await db
        .from("persons")
        .select("id", { count: "exact", head: true })
        .eq("family_id", defaultFamily.id)
        .execute();
      planMemberCount = count ?? 0;
      planMemberMax = planTier === "pro" ? Infinity : 50;
    }

    if (defaultFamily) {
    const [personsRes, customEventsRes, photosRes, gravesRes] =
      await Promise.all([
        db
          .from("persons")
          .select(
            "id, full_name, birth_year, birth_month, birth_day, death_year, death_month, death_day, lunar_death_year, lunar_death_month, lunar_death_day, lunar_death_is_leap_month, is_deceased, gender, generation, created_at, avatar_url",
          )
          .eq("family_id", defaultFamily.id)
          .execute(),
        db
          .from("custom_events")
          .select("id, name, content, event_date, location, created_by")
          .eq("family_id", defaultFamily.id)
          .execute(),
        db
          .from("person_photos")
          .select("id, person_id, storage_path, caption, created_at")
          .order("created_at", { ascending: false })
          .execute(),
        db
          .from("grave_records")
          .select(
            "id, person_id, cemetery_name, gps_lat, gps_lng, is_prepared",
          )
          .eq("family_id", defaultFamily.id)
          .order("updated_at", { ascending: false })
          .execute(),
      ]);

    const persons = (personsRes.data ?? []) as any[];
    const personsMap = new Map(persons.map((p) => [p.id, p]));

    // Events (giỗ, sinh nhật, sự kiện) in the next 30 days
    const allEvents = await computeEventsAsync(
      persons,
      (customEventsRes.data ?? []) as any[],
    );
    feedEvents = allEvents
      .filter((e) => e.daysUntil >= 0 && e.daysUntil <= 30)
      .slice(0, 10)
      .map((e, idx) => ({
        id: `${e.personId ?? "custom"}-${e.type}-${idx}`,
        type: e.type as FeedEvent["type"],
        personName: e.personName,
        personId: e.personId,
        dateLabel: e.eventDateLabel,
        daysUntil: e.daysUntil,
      }));

    // Newest members
    newestMembers = [...persons]
      .sort(
        (a, b) =>
          new Date(b.created_at ?? 0).getTime() -
          new Date(a.created_at ?? 0).getTime(),
      )
      .slice(0, 5)
      .map((p) => ({
        id: p.id,
        full_name: p.full_name,
        avatar_url: p.avatar_url ?? null,
        created_at: p.created_at ?? "",
        birth_year: p.birth_year ?? null,
      }));

    // Fresh photos (this family's persons only)
    const famPhotoData = ((photosRes.data ?? []) as any[]).filter((ph) =>
      personsMap.has(ph.person_id),
    );
    photos = famPhotoData.slice(0, 6).map((ph) => ({
      id: ph.id,
      person_id: ph.person_id,
      storage_path: ph.storage_path,
      caption: ph.caption ?? null,
      created_at: ph.created_at ?? "",
      person_name: personsMap.get(ph.person_id)?.full_name ?? "?",
    }));

    // Graves with coordinates
    graves = ((gravesRes.data ?? []) as any[]).slice(0, 5).map((g) => ({
      id: g.id,
      person_id: g.person_id,
      person_name: personsMap.get(g.person_id)?.full_name ?? "?",
      cemetery_name: g.cemetery_name ?? null,
      gps_lat: g.gps_lat ?? null,
      gps_lng: g.gps_lng ?? null,
      is_prepared: g.is_prepared ?? null,
    }));

    const lunar = getTodayLunar();
    const now = new Date();
    todayLabel = now.toLocaleDateString("vi-VN", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
    todayLunarLabel = `${td("dashboardHome.lunarCalendar")}: ${lunar.lunarDayStr} ${td("dashboardHome.lunarYear", { year: lunar.lunarYear })}`;
  }

  return (
    <main className="min-h-screen bg-stone-50 dark:bg-stone-900 p-4 sm:p-6 lg:p-8">
      <div className="max-w-6xl mx-auto space-y-6 sm:space-y-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 sm:gap-4">
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-medium text-amber-600">
              {t("greeting")}
            </p>
            <h1 className="text-xl sm:text-2xl lg:text-3xl font-serif font-bold text-stone-800 dark:text-stone-100 break-words">
              {t("title")}
            </h1>
          </div>
          <Link
            href="/families"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-amber-700 transition-colors w-full sm:w-auto"
          >
            <UsersThree weight="duotone" className="size-4" />
            {t("myFamilies")}
          </Link>
        </div>

        {/* Lịch âm dương + ngày tốt xấu + liên kết nhanh */}
        <DailyFortuneCard
          favLinks={families.slice(0, 9).map((f: any) => ({
            label: f.name,
            href: `/f/${f.slug}/tree`,
            icon: '🌳',
          }))}
        />

        {/* Thời tiết — location from profile setting with Hanoi fallback */}
        <WeatherCard lat={21.0285} lon={105.8542} locationLabel="Hà Nội" />

        {/* Plan Upgrade Banner for default family */}
        {defaultFamily && planTier === "free" && (
          <PlanBanner
            tier={planTier}
            memberCount={planMemberCount}
            memberMax={planMemberMax}
            familyId={defaultFamily.id}
            className="mb-6"
          />
        )}

        {/* Family list — clear cards */}
        <section>
          <h2 className="text-sm font-bold uppercase tracking-widest text-stone-400 mb-3">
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
                  className="inline-flex items-center gap-2 rounded-xl bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700"
                >
                  <PlusCircle weight="duotone" className="size-4" />
                  {t("createFamily")}
                </Link>
                <Link
                  href="/families"
                  className="inline-flex items-center gap-2 rounded-xl border border-stone-300 dark:border-stone-600 px-4 py-2 text-sm font-semibold text-stone-700 dark:text-stone-200 hover:border-amber-400"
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
                  className="group rounded-2xl border border-stone-200/70 dark:border-stone-700/70 bg-white dark:bg-stone-800 p-4 sm:p-5 shadow-sm hover:border-amber-400 hover:shadow-md transition-all"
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
                      className={`text-[11px] px-2 py-0.5 rounded-full font-semibold ${ROLE_BADGE[fam.my_role] ?? ROLE_BADGE.member}`}
                    >
                      {fam.my_role === "owner"
                        ? tf("roleOwner")
                        : fam.my_role === "admin"
                          ? tf("roleAdmin")
                          : fam.my_role === "editor"
                            ? tf("roleEditor")
                            : tf("roleMember")}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs text-stone-400">
                      <UsersThree className="size-3.5" />
                      {t("memberCount", { count: countMap.get(fam.id) ?? 0 })}
                    </span>
                    {planMap.get(fam.id) === "free" && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                        <Crown weight="fill" className="size-3.5" />
                        Gói Miễn phí
                      </span>
                    )}
                    {planMap.get(fam.id) === "pro" && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-600 dark:text-teal-400">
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
          <p className="mt-3 text-xs text-stone-400">{t("chooseFamilyHint")}</p>
        </section>

        {/* Social news feed across all families */}
        <section>
          <h2 className="text-sm font-bold uppercase tracking-widest text-stone-400 mb-3">
            {t("activityFeed")}
          </h2>
          <NewsFeed
            families={families.map((f: any) => ({ id: f.id, name: f.name }))}
          />
        </section>

        {/* Default family feed */}
        {defaultFamily && (
          <section>
            <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-widest text-stone-400 mb-3">
              <UserCircle weight="duotone" className="size-4 text-amber-600" />
              {t("defaultFamilyFeed")}: {defaultFamily.name}
            </h2>
            <FamilyFeed
              familySlug={defaultFamily.slug}
              events={feedEvents}
              newestMembers={newestMembers}
              photos={photos}
              graves={graves}
              todayLabel={todayLabel}
              todayLunarLabel={todayLunarLabel}
            />
          </section>
        )}
      </div>
    </main>
  );
}
