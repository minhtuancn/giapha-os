"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  ArrowRight,
  Calendar,
  Globe,
  Image,
  Search,
  ShieldCheck,
  TreePine,
  Users,
} from "lucide-react";
import PricingTable, { StartFreeLabel } from "./PricingTable";
import LunarCalendarBadge from "./LunarCalendarBadge";

export default function LandingPage() {
  const t = useTranslations("landing");

  const features = [
    { icon: TreePine, title: t("featureTreeTitle"), description: t("featureTreeDescription"), color: "text-emerald-600", background: "bg-emerald-50 dark:bg-emerald-900/30" },
    { icon: Users, title: t("featureMembersTitle"), description: t("featureMembersDescription"), color: "text-blue-600", background: "bg-blue-50 dark:bg-blue-900/30" },
    { icon: Calendar, title: t("featureCalendarTitle"), description: t("featureCalendarDescription"), color: "text-violet-600", background: "bg-violet-50 dark:bg-violet-900/30" },
    { icon: Image, title: t("featureGalleryTitle"), description: t("featureGalleryDescription"), color: "text-rose-600", background: "bg-rose-50 dark:bg-rose-900/30" },
    { icon: Search, title: t("featureSearchTitle"), description: t("featureSearchDescription"), color: "text-cyan-600", background: "bg-cyan-50 dark:bg-cyan-900/30" },
    { icon: ShieldCheck, title: t("featureSharingTitle"), description: t("featureSharingDescription"), color: "text-amber-600", background: "bg-amber-50 dark:bg-amber-900/30" },
  ];

  const steps = [
    { title: t("stepOneTitle"), description: t("stepOneDescription") },
    { title: t("stepTwoTitle"), description: t("stepTwoDescription") },
    { title: t("stepThreeTitle"), description: t("stepThreeDescription") },
  ];

  return (
    <div className="w-full space-y-20 pb-16">
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-blue-50 to-slate-50 dark:from-slate-900 dark:to-slate-950" />
        <div className="relative z-10 mx-auto max-w-6xl px-4 py-20 text-center sm:py-28">
          <p className="mb-8 inline-flex items-center gap-2 rounded-full bg-blue-100 px-4 py-1.5 text-sm font-medium text-blue-700 dark:bg-blue-900/50 dark:text-blue-300">
            <Globe className="size-4" aria-hidden="true" />
            {t("eyebrow")}
          </p>
          <h1 className="mx-auto mb-6 max-w-5xl font-serif text-4xl font-bold leading-[1.1] tracking-tight text-slate-900 dark:text-slate-100 sm:text-5xl md:text-6xl lg:text-7xl">
            {t("heroTitlePrefix")} <span className="text-blue-600 dark:text-blue-400">{t("heroTitleAccent")}</span>
            <br />
            {t("heroTitleSuffix")}
          </h1>
          <p className="mx-auto mb-10 max-w-3xl text-lg leading-relaxed text-slate-500 dark:text-slate-400 sm:text-xl">
            {t("heroDescription")}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <Link href="/login" className="group inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-blue-500 px-8 py-4 text-base font-bold text-white shadow-lg shadow-blue-500/20 transition-transform hover:-translate-y-0.5 hover:bg-blue-600">
              <StartFreeLabel />
              <ArrowRight className="size-5 transition-transform group-hover:translate-x-1" aria-hidden="true" />
            </Link>
            <Link href="/about" className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl border border-slate-200 bg-white px-8 py-4 text-base font-bold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700">
              {t("learnMore")}
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4">
        <LunarCalendarBadge />
      </section>

      <section className="mx-auto max-w-6xl px-4">
        <div className="mb-12 text-center">
          <h2 className="mb-4 font-serif text-3xl font-bold text-slate-900 dark:text-slate-100 sm:text-4xl">{t("featuresHeading")}</h2>
          <p className="mx-auto max-w-2xl text-slate-500 dark:text-slate-400">{t("featuresDescription")}</p>
        </div>
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {features.map(({ icon: Icon, title, description, color, background }) => (
            <article key={title} className="flex flex-col gap-3 rounded-2xl border border-slate-100 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-800">
              <div className={`flex size-11 items-center justify-center rounded-xl ${background}`}>
                <Icon className={`size-5 ${color}`} aria-hidden="true" />
              </div>
              <h3 className="font-bold leading-snug text-slate-800 dark:text-slate-200">{title}</h3>
              <p className="flex-1 text-sm leading-relaxed text-slate-500 dark:text-slate-400">{description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4">
        <div className="mb-12 text-center">
          <h2 className="mb-4 font-serif text-3xl font-bold text-slate-900 dark:text-slate-100 sm:text-4xl">{t("stepsHeading")}</h2>
          <p className="mx-auto max-w-2xl text-slate-500 dark:text-slate-400">{t("stepsDescription")}</p>
        </div>
        <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
          {steps.map(({ title, description }, index) => (
            <div key={title} className="text-center">
              <div className="mx-auto mb-4 flex size-16 items-center justify-center rounded-2xl bg-blue-100 dark:bg-blue-900/50">
                <span className="text-2xl font-bold text-blue-600 dark:text-blue-400">{index + 1}</span>
              </div>
              <h3 className="mb-2 text-lg font-bold text-slate-800 dark:text-slate-200">{title}</h3>
              <p className="text-sm leading-relaxed text-slate-500 dark:text-slate-400">{description}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-4xl px-4 text-center">
        <div className="rounded-3xl bg-gradient-to-br from-blue-500 to-blue-700 p-10 shadow-xl md:p-16">
          <h2 className="mb-4 font-serif text-3xl font-bold text-white sm:text-4xl">{t("ctaTitle")}</h2>
          <p className="mx-auto mb-8 max-w-xl text-blue-100">{t("ctaDescription")}</p>
          <Link href="/login" className="group inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-white px-8 py-4 text-base font-bold text-blue-600 shadow-lg transition-transform hover:-translate-y-0.5 hover:bg-blue-50">
            <StartFreeLabel />
            <ArrowRight className="size-5 transition-transform group-hover:translate-x-1" aria-hidden="true" />
          </Link>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4">
        <PricingTable />
      </section>
    </div>
  );
}
