import Link from "next/link";
import { Network, Users, Bell, BarChart2, ArrowRight } from "lucide-react";
import PricingTable from "./PricingTable";

interface MarketingHomepageProps {
  t: (key: string) => string;
  tp: (key: string) => string;
}

export default function MarketingHomepage({ t, tp }: MarketingHomepageProps) {
  const FEATURES = [
    {
      icon: Network,
      title: t("feature1Title"),
      desc: t("feature1Desc"),
      color: "text-amber-600",
      bg: "bg-amber-50 dark:bg-amber-900/30",
    },
    {
      icon: Users,
      title: t("feature2Title"),
      desc: t("feature2Desc"),
      color: "text-blue-600",
      bg: "bg-blue-50 dark:bg-blue-900/30",
    },
    {
      icon: Bell,
      title: t("feature3Title"),
      desc: t("feature3Desc"),
      color: "text-rose-600",
      bg: "bg-rose-50 dark:bg-rose-900/30",
    },
    {
      icon: BarChart2,
      title: t("feature4Title"),
      desc: t("feature4Desc"),
      color: "text-purple-600",
      bg: "bg-purple-50 dark:bg-purple-900/30",
    },
  ];

  const STEPS = [
    { step: "1", title: t("step1Title"), desc: t("step1Desc") },
    { step: "2", title: t("step2Title"), desc: t("step2Desc") },
    { step: "3", title: t("step3Title"), desc: t("step3Desc") },
  ];

  return (
    <div className="w-full space-y-20 pb-12">
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_800px_at_50%_-30%,#fef3c7,transparent)] dark:bg-[radial-gradient(circle_800px_at_50%_-30%,#78350f33,transparent)] pointer-events-none" />
        <div className="max-w-5xl mx-auto px-4 py-16 sm:py-24 text-center relative z-10">
          <h1 className="text-4xl sm:text-5xl md:text-6xl font-serif font-bold text-stone-900 dark:text-stone-100 tracking-tight leading-[1.1] max-w-4xl mx-auto mb-6">
            {t("heroTitle1")}{" "}
            <span className="text-amber-600 dark:text-amber-400">{t("heroHighlight1")}</span>
            <br />
            {t("heroTitle2")}{" "}
            <span className="text-amber-600 dark:text-amber-400">{t("heroHighlight2")}</span>
          </h1>
          <p className="text-lg sm:text-xl text-stone-500 dark:text-stone-400 max-w-2xl mx-auto leading-relaxed mb-8">
            {t("feature1Desc")}
          </p>
          <Link
            href="/register"
            className="group inline-flex items-center gap-2 px-8 py-4 text-base font-bold text-white bg-amber-500 hover:bg-amber-600 rounded-2xl shadow-lg shadow-amber-500/20 hover:shadow-xl hover:-translate-y-0.5 transition-all duration-300"
          >
            {tp("startFree")}
            <ArrowRight className="size-5 group-hover:translate-x-1 transition-transform" />
          </Link>
        </div>
      </section>

      {/* Features */}
      <section className="max-w-5xl mx-auto px-4">
        <h2 className="text-2xl sm:text-3xl font-serif font-bold text-stone-900 dark:text-stone-100 text-center mb-10">
          {t("allFeaturesTitle")}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          {FEATURES.map((f, i) => (
            <div
              key={i}
              className="bg-white dark:bg-stone-800 p-6 rounded-2xl border border-stone-100 dark:border-stone-700 shadow-sm hover:shadow-md transition-shadow flex flex-col gap-3"
            >
              <div
                className={`size-10 rounded-xl ${f.bg} flex items-center justify-center`}
              >
                <f.icon className={`size-5 ${f.color}`} />
              </div>
              <h3 className="font-bold text-stone-800 dark:text-stone-200 font-serif leading-snug">
                {f.title}
              </h3>
              <p className="text-stone-500 dark:text-stone-400 text-sm leading-relaxed">
                {f.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="max-w-5xl mx-auto px-4">
        <h2 className="text-2xl sm:text-3xl font-serif font-bold text-stone-900 dark:text-stone-100 text-center mb-10">
          {t("deployTitle")}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-8">
          {STEPS.map((s, i) => (
            <div key={i} className="flex flex-col gap-3 text-center sm:text-left">
              <div className="size-12 rounded-2xl bg-amber-500 text-white font-bold text-lg flex items-center justify-center shadow-lg shadow-amber-200 dark:shadow-amber-900/30 mx-auto sm:mx-0">
                {s.step}
              </div>
              <h3 className="font-bold text-stone-800 dark:text-stone-200">{s.title}</h3>
              <p className="text-stone-500 dark:text-stone-400 text-sm leading-relaxed">
                {s.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Pricing */}
      <section className="max-w-5xl mx-auto px-4">
        <h2 className="text-2xl sm:text-3xl font-serif font-bold text-stone-900 dark:text-stone-100 text-center mb-10">
          {tp("title")}
        </h2>
        <PricingTable t={tp} />
      </section>
    </div>
  );
}
