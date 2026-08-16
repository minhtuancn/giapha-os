"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  ArrowRight,
  CalendarDots,
  FileText,
  GitBranch,
  Globe,
  Images,
  MagnifyingGlass,
  ShieldCheck,
  Translate,
  Tree,
  UserCircle,
  UsersThree,
  Note,
} from "@phosphor-icons/react";
import PricingTable, { StartFreeLabel } from "./PricingTable";
import HeritageCalendar from "./home/HeritageCalendar";
import SampleFamilyCard from "./home/SampleFamilyCard";

export default function LandingPage() {
  const t = useTranslations("landing");

const features = [
     { icon: Tree, title: t("featureTreeTitle"), description: t("featureTreeDescription"), color: "text-teal-600", background: "bg-teal-50 dark:bg-teal-900/30" },
     { icon: UsersThree, title: t("featureMembersTitle"), description: t("featureMembersDescription"), color: "text-teal-600", background: "bg-teal-50 dark:bg-teal-900/30" },
     { icon: CalendarDots, title: t("featureCalendarTitle"), description: t("featureCalendarDescription"), color: "text-teal-600", background: "bg-teal-50 dark:bg-teal-900/30" },
     { icon: Images, title: t("featureGalleryTitle"), description: t("featureGalleryDescription"), color: "text-teal-600", background: "bg-teal-50 dark:bg-teal-900/30" },
     { icon: MagnifyingGlass, title: t("featureSearchTitle"), description: t("featureSearchDescription"), color: "text-teal-600", background: "bg-teal-50 dark:bg-teal-900/30" },
     { icon: ShieldCheck, title: t("featureSharingTitle"), description: t("featureSharingDescription"), color: "text-teal-600", background: "bg-teal-50 dark:bg-teal-900/30" },
     { icon: UserCircle, title: t("featurePersonalTitle"), description: t("featurePersonalDescription"), color: "text-amber-600", background: "bg-amber-50 dark:bg-amber-900/30" },
     { icon: Note, title: t("featureSocialTitle"), description: t("featureSocialDescription"), color: "text-rose-600", background: "bg-rose-50 dark:bg-rose-900/30" },
     { icon: GitBranch, title: t("featureBranchesTitle"), description: t("featureBranchesDescription"), color: "text-emerald-600", background: "bg-emerald-50 dark:bg-emerald-900/30" },
     { icon: FileText, title: t("featureExportTitle"), description: t("featureExportDescription"), color: "text-sky-600", background: "bg-sky-50 dark:bg-sky-900/30" },
     { icon: Translate, title: t("featureMultilangTitle"), description: t("featureMultilangDescription"), color: "text-purple-600", background: "bg-purple-50 dark:bg-purple-900/30" },
   ];

  const steps = [
    { title: t("stepOneTitle"), description: t("stepOneDescription") },
    { title: t("stepTwoTitle"), description: t("stepTwoDescription") },
    { title: t("stepThreeTitle"), description: t("stepThreeDescription") },
  ];

  return (
    <div className="w-full space-y-20 pb-16">
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-teal-50/80 to-stone-50/80 dark:from-stone-900/30 dark:to-stone-950/20" />
        <div className="relative z-10 mx-auto max-w-6xl px-4 py-20 text-center sm:py-28">
<p className="mb-8 inline-flex items-center gap-2 rounded-full bg-teal-100 px-4 py-1.5 text-sm font-medium text-teal-700 dark:bg-teal-900/50 dark:text-teal-300">
             <Globe weight="duotone" className="size-4" aria-hidden="true" />
             {t("eyebrow")}
           </p>
<h1 className="mx-auto mb-6 max-w-5xl font-serif text-4xl font-bold leading-[1.1] tracking-tight text-slate-900 dark:text-slate-100 sm:text-5xl md:text-6xl lg:text-7xl">
             {t("heroTitlePrefix")} <span className="text-amber-600 dark:text-amber-400">{t("heroTitleAccent")}</span>
             <br />
             {t("heroTitleSuffix")}
           </h1>
          <p className="mx-auto mb-10 max-w-3xl text-lg leading-relaxed text-slate-500 dark:text-slate-400 sm:text-xl">
            {t("heroDescription")}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4">
<Link href="/login" className="group inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-amber-500 px-8 py-4 text-base font-bold text-white shadow-lg shadow-amber-500/20 transition-transform hover:-translate-y-0.5 hover:bg-amber-600">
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
        <HeritageCalendar />
      </section>

      {/* Public Samples Section */}
      <section className="mx-auto max-w-6xl px-4 py-12">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h2 className="font-serif text-2xl font-bold text-slate-900 dark:text-slate-100 sm:text-3xl">Gia phả công khai mẫu</h2>
            <p className="text-slate-500 dark:text-slate-400 mt-2">Tham khảo các cấu trúc gia phả được chia sẻ công khai</p>
          </div>
          <Link href="/gia-pha-cong-khai" className="hidden sm:inline-flex text-amber-600 hover:text-amber-700 font-medium items-center gap-1">
            Xem tất cả <ArrowRight className="size-4" />
          </Link>
        </div>
        
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          <SampleFamilyCard slug="demo-nguyen" name="Gia phả Họ Nguyễn" desc="Dòng họ Nguyễn tại Bắc Ninh với 5 đời" />
          <SampleFamilyCard slug="demo-tran" name="Gia phả Họ Trần" desc="Cây gia phả nhánh họ Trần tại Nam Định" />
          <SampleFamilyCard slug="demo-le" name="Gia phả Họ Lê" desc="Dòng họ Lê gốc Thanh Hóa" />
        </div>
        
        <div className="mt-6 text-center sm:hidden">
          <Link href="/gia-pha-cong-khai" className="inline-flex text-amber-600 hover:text-amber-700 font-medium items-center gap-1">
            Xem tất cả <ArrowRight className="size-4" />
          </Link>
        </div>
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
<div className="mx-auto mb-4 flex size-16 items-center justify-center rounded-2xl bg-amber-100 dark:bg-amber-900/50">
                 <span className="text-2xl font-bold text-amber-600 dark:text-amber-400">{index + 1}</span>
               </div>
              <h3 className="mb-2 text-lg font-bold text-slate-800 dark:text-slate-200">{title}</h3>
              <p className="text-sm leading-relaxed text-slate-500 dark:text-slate-400">{description}</p>
            </div>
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
