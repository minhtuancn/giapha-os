import Footer from "@/components/Footer";
import PublicDashboard from "@/components/PublicDashboard";
import PublicHeader from "@/components/PublicHeader";
import { getDb } from "@/lib/db";
import { computeEvents } from "@/utils/eventHelpers";
import config from "./config";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import {
  Network,
  Users,
  Bell,
  Bot,
  LogIn,
  TreeDeciduous,
  ArrowRight,
} from "lucide-react";

async function getPublicShareToken() {
  const db = getDb();

  const [{ data: enabledSetting }, { data: tokenSetting }] = await Promise.all([
    db.from("family_settings").select("setting_value").eq("setting_key", "public_share_enabled").maybeSingle(),
    db.from("family_settings").select("setting_value").eq("setting_key", "public_share_token").maybeSingle(),
  ]);

  if (enabledSetting?.setting_value !== "true" || !tokenSetting?.setting_value) return null;
  return tokenSetting.setting_value;
}

async function getPublicDashboardData() {
  const db = getDb();

  const { data: setting } = await db
    .from("family_settings")
    .select("setting_value")
    .eq("setting_key", "public_dashboard_enabled")
    .maybeSingle();

  if (setting?.setting_value !== "true") return null;

  const [membersRes, announcementsRes] = await Promise.all([
    db
      .from("persons")
      .select(
        "id, full_name, is_deceased, gender, birth_year, birth_month, birth_day, death_year, death_month, death_day, generation, created_at",
      )
      .order("created_at", { ascending: false })
      .execute(),
    db
      .from("announcements")
      .select("*")
      .or("expires_at.is.null,expires_at.gt." + new Date().toISOString())
      .order("is_pinned", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(10)
      .execute(),
  ]);

  const persons = membersRes.data ?? [];
  const announcements = announcementsRes.data ?? [];

  const generations = new Set(persons.map((p) => p.generation).filter(Boolean));
  const stats = {
    totalMembers: persons.length,
    totalGenerations: generations.size,
    totalBranches: 0,
    totalLiving: persons.filter((p) => !p.is_deceased).length,
    totalDeceased: persons.filter((p) => p.is_deceased).length,
  };

  const { count: branchCount } = await db
    .from("branches")
    .select("id", { count: "exact", head: true })
    .execute();
  stats.totalBranches = branchCount ?? 0;

  const allEvents = computeEvents(persons);
  const upcomingEvents = allEvents
    .filter((e) => e.daysUntil >= 0 && e.daysUntil <= 30 && e.type !== "custom_event")
    .slice(0, 8)
    .map((e) => ({
      personName: e.personName,
      type: e.type as "birthday" | "death_anniversary",
      daysUntil: e.daysUntil,
      dateLabel: e.eventDateLabel,
      isDeceased: e.isDeceased,
    }));

  const recentMembers = persons.slice(0, 5).map((p) => ({
    id: p.id as string,
    full_name: p.full_name as string,
    is_deceased: p.is_deceased as boolean,
    gender: p.gender as "male" | "female" | "other",
    birth_year: (p.birth_year ?? null) as number | null,
  }));

  return { stats, announcements, upcomingEvents, recentMembers };
}

export default async function HomePage() {
  const [dashboardData, publicShareToken] = await Promise.all([
    getPublicDashboardData(),
    getPublicShareToken(),
  ]);
  const t = await getTranslations("landing");
  const tp = await getTranslations("public");

  const FEATURES = [
    {
      icon: Network,
      title: t("featureTreeTitle"),
      desc: t("featureTreeDesc"),
      color: "text-amber-600",
      bg: "bg-amber-50",
    },
    {
      icon: Users,
      title: t("featureProfileTitle"),
      desc: t("featureProfileDesc"),
      color: "text-blue-600",
      bg: "bg-blue-50",
    },
    {
      icon: Bell,
      title: t("featureRemindersTitle"),
      desc: t("featureRemindersDesc"),
      color: "text-rose-600",
      bg: "bg-rose-50",
    },
    {
      icon: Bot,
      title: t("featureAITitle"),
      desc: t("featureAIDesc"),
      color: "text-purple-600",
      bg: "bg-purple-50",
    },
  ];

  return (
    <div className="min-h-screen bg-[#fafaf9] dark:bg-stone-900 flex flex-col">
      <PublicHeader siteName={config.siteName} />

      <main className="flex-1">
        {/* ── Welcome Header ── */}
        <section className="relative overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(circle_800px_at_50%_-30%,#fef3c7,transparent)] pointer-events-none" />
          <div className="max-w-5xl mx-auto px-4 py-12 sm:py-16 text-center relative z-10">
            <h1 className="text-4xl sm:text-5xl font-serif font-bold text-stone-900 dark:text-stone-100 tracking-tight leading-tight mb-4">
              {config.siteName}
            </h1>
            <p className="text-lg text-stone-500 dark:text-stone-400 max-w-2xl mx-auto leading-relaxed mb-8">
              {tp("publicTagline")}
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center items-center">
              {publicShareToken && (
                <Link
                  href={`/public/${publicShareToken}/tree`}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-stone-900 hover:bg-stone-800 dark:bg-stone-700 dark:hover:bg-stone-600 text-white font-semibold text-sm transition-all shadow-md hover:shadow-lg hover:-translate-y-0.5"
                >
                  <TreeDeciduous className="size-4" />
                  {tp("viewFamilyTree")}
                  <ArrowRight className="size-4" />
                </Link>
              )}
              <Link
                href="/login"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-semibold text-sm transition-all shadow-sm hover:shadow-amber-200 hover:-translate-y-0.5"
              >
                <LogIn className="size-4" />
                {tp("loginNow")}
              </Link>
            </div>
          </div>
        </section>

        {/* ── Public Dashboard Data (if available) ── */}
        {dashboardData && (
          <PublicDashboard
            siteName={config.siteName}
            stats={dashboardData.stats}
            announcements={dashboardData.announcements}
            upcomingEvents={dashboardData.upcomingEvents}
            recentMembers={dashboardData.recentMembers}
          />
        )}

        {/* ── Compact Feature Highlights ── */}
        <section className="max-w-5xl mx-auto px-4 py-12 sm:py-16">
          <h2 className="text-2xl sm:text-3xl font-serif font-bold text-stone-900 dark:text-stone-100 text-center mb-8">
            {t("allFeaturesTitle")}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {FEATURES.map((f, i) => (
              <div
                key={i}
                className="bg-white dark:bg-stone-800 p-5 rounded-2xl border border-stone-100 dark:border-stone-700 shadow-sm hover:shadow-md transition-shadow flex flex-col gap-3"
              >
                <div className={`size-10 rounded-xl ${f.bg} flex items-center justify-center`}>
                  <f.icon className={`size-5 ${f.color}`} />
                </div>
                <h3 className="font-bold text-stone-800 dark:text-stone-200 font-serif leading-snug text-sm">{f.title}</h3>
                <p className="text-stone-500 dark:text-stone-400 text-sm leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ── CTA Section ── */}
        <section className="max-w-3xl mx-auto px-4 pb-12 sm:pb-16">
          <div className="bg-gradient-to-br from-amber-50 to-orange-50 dark:from-amber-900/20 dark:to-orange-900/20 border border-amber-200 dark:border-amber-800 rounded-2xl p-8 text-center space-y-4">
            <h3 className="font-bold font-serif text-stone-800 dark:text-stone-200 text-lg">
              {tp("areYouMember")}
            </h3>
            <p className="text-stone-500 dark:text-stone-400 text-sm max-w-md mx-auto">
              {tp("loginCTADesc")}
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center items-center pt-2">
              <Link
                href="/login"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-semibold text-sm transition-all shadow-sm hover:-translate-y-0.5"
              >
                <LogIn className="size-4" />
                {tp("loginNow")}
              </Link>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
