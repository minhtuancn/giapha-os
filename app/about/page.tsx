"use client";

import { motion } from "framer-motion";
import {ArrowLeft, GitFork, Info, Envelope, MapPin, ChatCircle, Scales, ShieldWarning, User} from "@phosphor-icons/react"
import Link from "next/link";
import { useTranslations } from "next-intl";

export default function AboutPage() {
  const t = useTranslations("public");

  return (
    <div className="relative flex min-h-screen flex-col bg-[#fafaf9] selection:bg-amber-200 selection:text-amber-900">
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,#80808008_1px,transparent_1px),linear-gradient(to_bottom,#80808008_1px,transparent_1px)] bg-size-[24px_24px]" />
      <Link href="/" className="btn absolute left-6 top-6 z-20">
        <ArrowLeft weight="duotone" className="size-4" aria-hidden="true" />
        {t("aboutBack")}
      </Link>

      <main className="relative z-10 mx-auto my-10 flex w-full max-w-3xl flex-1 items-center px-4 py-20">
        <motion.article initial={{ opacity: 0, scale: 0.98, y: 10 }} animate={{ opacity: 1, scale: 1, y: 0 }} className="w-full rounded-3xl border border-stone-200 bg-white p-8 shadow-sm dark:border-stone-700 dark:bg-stone-800 sm:p-12">
          <div className="mb-6 flex items-center gap-3">
            <div className="rounded-2xl bg-amber-100/50 p-3 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300"><Info weight="duotone" className="size-6" aria-hidden="true" /></div>
            <h1 className="title">{t("aboutTitle")}</h1>
          </div>
          <p className="mb-6 text-[15px] leading-relaxed text-stone-600 dark:text-stone-300">{t("aboutDescription")}</p>

          <section className="mb-8 rounded-2xl border border-stone-200/60 bg-stone-50 p-5 dark:border-stone-700/60 dark:bg-stone-900">
            <div className="flex items-start gap-4"><GitFork weight="duotone" className="mt-0.5 size-4 shrink-0 text-stone-600 dark:text-stone-300" aria-hidden="true" /><div><h2 className="mb-1 font-semibold text-stone-800 dark:text-stone-100">{t("aboutForkTitle")}</h2><p className="text-sm leading-relaxed text-stone-600 dark:text-stone-300">{t("aboutForkDescription")}</p></div></div>
          </section>

          <section className="mb-8 border-t border-stone-100 pt-8 dark:border-stone-700">
            <div className="mb-4 flex items-center gap-3"><div className="rounded-xl bg-rose-50 p-2.5 text-rose-600 dark:bg-rose-900/30 dark:text-rose-400"><ShieldWarning weight="duotone" className="size-5" aria-hidden="true" /></div><h2 className="text-xl font-bold text-stone-900 dark:text-stone-100">{t("aboutPrivacyTitle")}</h2></div>
            <p className="rounded-2xl border border-stone-200/60 bg-stone-50 p-6 text-[14.5px] leading-relaxed text-stone-600 dark:border-stone-700/60 dark:bg-stone-900 dark:text-stone-300">{t("aboutPrivacyDescription")}</p>
          </section>

          <section className="border-t border-stone-100 pt-8 dark:border-stone-700">
            <div className="mb-4 flex items-center gap-3"><div className="rounded-xl bg-teal-50 p-2.5 text-teal-600 dark:bg-teal-900/30 dark:text-teal-400"><Envelope weight="duotone" className="size-5" aria-hidden="true" /></div><h2 className="text-xl font-bold text-stone-900 dark:text-stone-100">{t("aboutContactTitle")}</h2></div>
            <p className="mb-6 text-[15px] leading-relaxed text-stone-600 dark:text-stone-300">{t("aboutContactDescription")}</p>
            <div className="rounded-2xl border border-amber-200/60 bg-gradient-to-br from-amber-50 to-white p-6 dark:border-amber-800/60 dark:from-amber-950/40 dark:to-stone-800">
              <div className="mb-4 flex items-center gap-3"><div className="rounded-xl bg-amber-100 p-2 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300"><User weight="duotone" className="size-5" aria-hidden="true" /></div><h3 className="font-bold text-stone-800 dark:text-stone-100">{t("aboutDeveloper")}</h3></div>
              <dl className="space-y-3 text-[14.5px] text-stone-700 dark:text-stone-200"><div className="flex gap-3"><dt className="w-20 font-semibold text-stone-900 dark:text-stone-100">{t("aboutName")}:</dt><dd>Minh Tuấn</dd></div><div className="flex gap-3"><dt className="w-20 font-semibold text-stone-900 dark:text-stone-100">Email:</dt><dd><a href="mailto:vietkeynet@gmail.com" className="font-medium text-amber-700 hover:underline dark:text-amber-300">vietkeynet@gmail.com</a></dd></div><div className="flex gap-3"><dt className="w-20 font-semibold text-stone-900 dark:text-stone-100">WhatsApp:</dt><dd><a href="https://wa.me/84912537003" target="_blank" rel="noopener noreferrer" className="font-medium text-emerald-700 hover:underline dark:text-emerald-300"><ChatCircle weight="duotone" className="mr-1 inline size-3.5" aria-hidden="true" />0912 537 003</a></dd></div><div className="flex gap-3"><dt className="w-20 font-semibold text-stone-900 dark:text-stone-100">{t("aboutAddress")}:</dt><dd><MapPin weight="duotone" className="mr-1 inline size-3.5 text-rose-500" aria-hidden="true" />{t("aboutLocation")}</dd></div><div className="flex gap-3"><dt className="w-20 font-semibold text-stone-900 dark:text-stone-100">GitHub:</dt><dd><a href="https://github.com/minhtuancn/giapha-os" target="_blank" rel="noopener noreferrer" className="font-medium text-stone-700 hover:underline dark:text-stone-200">minhtuancn/giapha-os</a></dd></div></dl>
            </div>
          </section>

          <section className="mt-6 flex items-start gap-4 border-t border-stone-100 pt-6 dark:border-stone-700"><div className="shrink-0 rounded-xl bg-emerald-50 p-2.5 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400"><Scales weight="duotone" className="size-5" aria-hidden="true" /></div><div><h2 className="mb-1 text-xl font-bold text-stone-900 dark:text-stone-100">{t("aboutLicense")}</h2><p className="text-sm text-stone-600 dark:text-stone-300">© 2024 homielab · © 2025–2026 Minh Tuấn. <a href="https://github.com/minhtuancn/giapha-os" target="_blank" rel="noopener noreferrer" className="text-amber-700 hover:underline dark:text-amber-300">minhtuancn/giapha-os</a></p></div></section>
        </motion.article>
      </main>
    </div>
  );
}
