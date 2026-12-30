"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  ArrowRight,
  CalendarDots,
  FlowerLotus,
  ShieldCheck,
  Tree,
  UsersThree,
} from "@phosphor-icons/react";
import DemoTree3D from "@/components/tree3d/DemoTree3D";
import PricingTable, { StartFreeLabel } from "./PricingTable";

export default function LandingPage() {
  const t = useTranslations("landing");
  const tBrand = useTranslations("metadata");

  const features = [
    { icon: Tree, title: t("featureTreeTitle"), description: t("featureTreeDescription") },
    { icon: UsersThree, title: t("featureMembersTitle"), description: t("featureMembersDescription") },
    { icon: CalendarDots, title: t("featureCalendarTitle"), description: t("featureCalendarDescription") },
    { icon: ShieldCheck, title: t("featureSharingTitle"), description: t("featureSharingDescription") },
  ];

  return (
    <div className="w-full space-y-20 pb-16">
      <section className="relative overflow-hidden bg-gradient-to-b from-teal-50 via-stone-50 to-stone-50 dark:from-teal-950/60 dark:via-stone-900 dark:to-stone-900">
        <div className="mx-auto grid grid-cols-1 max-w-7xl items-center gap-6 px-4 pb-8 pt-12 sm:px-6 lg:min-h-[calc(100dvh-4rem)] lg:grid-cols-[1.05fr_1fr] lg:gap-10 lg:px-8 lg:py-10">
          <div className="text-center lg:text-left">
            <p className="mb-6 inline-flex items-center gap-2 rounded-full bg-teal-100 px-4 py-1.5 text-sm font-medium text-teal-800 dark:bg-teal-900/50 dark:text-teal-200">
              <Tree weight="duotone" className="size-4" aria-hidden="true" />
              {t("eyebrow")}
            </p>
            <h1 className="mb-5 text-balance font-serif text-4xl font-bold leading-[1.15] tracking-tight text-stone-900 sm:text-5xl xl:text-6xl dark:text-stone-100">
              {t("heroTitle")} <span className="text-teal-700 dark:text-teal-300">{t("heroTitleAccent")}</span>
            </h1>
            <p className="mb-3 font-serif text-xl font-semibold text-amber-700 dark:text-amber-300">{tBrand("slogan")}</p>
            <p className="mx-auto mb-8 max-w-xl text-lg leading-relaxed text-stone-600 lg:mx-0 dark:text-stone-300">
              {t("heroDescription")}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 lg:justify-start">
              <Link href="/login" className="group inline-flex min-h-12 items-center gap-2 rounded-2xl bg-amber-500 px-7 py-3.5 text-base font-bold text-stone-950 shadow-lg shadow-amber-500/20 transition hover:-translate-y-0.5 hover:bg-amber-400">
                <StartFreeLabel />
                <ArrowRight weight="bold" className="size-5 transition-transform group-hover:translate-x-1" aria-hidden="true" />
              </Link>
              <Link href="/gia-pha-cong-khai" className="inline-flex min-h-12 items-center gap-2 rounded-2xl border border-stone-300 bg-white px-7 py-3.5 text-base font-bold text-stone-700 transition-colors hover:border-teal-500 hover:text-teal-700 dark:border-stone-600 dark:bg-stone-800 dark:text-stone-200">
                {t("viewPublic")}
              </Link>
              <Link href="/nghia-trang" className="inline-flex min-h-12 items-center gap-2 rounded-2xl border border-stone-300 bg-white px-7 py-3.5 text-base font-bold text-stone-700 transition-colors hover:border-teal-500 hover:text-teal-700 dark:border-stone-600 dark:bg-stone-800 dark:text-stone-200">
                {t("viewCemeteries")}
              </Link>
            </div>
          </div>
          <figure>
            <div className="h-80 sm:h-[28rem] lg:h-[34rem]">
              <DemoTree3D />
            </div>
            <figcaption className="text-center text-sm text-stone-500 dark:text-stone-400">{t("demoCaption")}</figcaption>
          </figure>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-10 text-center">
          <h2 className="mb-3 font-serif text-3xl font-bold text-stone-900 sm:text-4xl dark:text-stone-100">{t("featuresHeading")}</h2>
          <p className="mx-auto max-w-2xl text-stone-600 dark:text-stone-400">{t("featuresDescription")}</p>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <article className="relative flex flex-col justify-end overflow-hidden rounded-3xl bg-gradient-to-br from-teal-900 via-teal-800 to-emerald-700 p-7 text-white sm:col-span-2 lg:row-span-2">
            <FlowerLotus weight="duotone" className="pointer-events-none absolute -right-10 -top-10 size-64 text-white/10" aria-hidden="true" />
            <FlowerLotus weight="duotone" className="mb-16 size-10 text-amber-300" aria-hidden="true" />
            <h3 className="font-serif text-2xl font-bold">{t("featureGravesTitle")}</h3>
            <p className="mt-2 max-w-md leading-relaxed text-teal-50">{t("featureGravesDescription")}</p>
          </article>
          {features.map(({ icon: Icon, title, description }) => (
            <article key={title} className="rounded-3xl border border-stone-200 bg-white p-6 transition hover:-translate-y-1 hover:border-teal-300 hover:shadow-md dark:border-stone-700 dark:bg-stone-800 dark:hover:border-teal-700">
              <Icon weight="duotone" className="mb-4 size-8 text-teal-600 dark:text-teal-300" aria-hidden="true" />
              <h3 className="font-serif text-lg font-bold text-stone-900 dark:text-stone-100">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-stone-600 dark:text-stone-300">{description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-4xl px-4 text-center">
<div className="rounded-3xl bg-gradient-to-br from-teal-600 to-teal-800 p-10 shadow-xl md:p-16">
           <h2 className="mb-4 font-serif text-3xl font-bold text-white sm:text-4xl">{t("ctaTitle")}</h2>
           <p className="mx-auto mb-8 max-w-xl text-teal-100">{t("ctaDescription")}</p>
           <Link href="/login" className="group inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-white px-8 py-4 text-base font-bold text-teal-700 shadow-lg transition-transform hover:-translate-y-0.5 hover:bg-amber-50">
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
