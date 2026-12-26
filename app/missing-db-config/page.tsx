"use client";

import { useTranslations } from "next-intl";
import Footer from "@/components/Footer";
import { motion } from "framer-motion";
import {ArrowLeft, Database, Gear, Terminal} from "@phosphor-icons/react"
import Link from "next/link";

export default function MissingDBConfigPage() {
  const t = useTranslations("setup.missingDb");
  return (
    <div className="min-h-screen flex flex-col bg-[#fafaf9] select-none selection:bg-amber-200 selection:text-amber-900 relative overflow-hidden">
      {/* Decorative background grid and blurs */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#80808008_1px,transparent_1px),linear-gradient(to_bottom,#80808008_1px,transparent_1px)] bg-size-[24px_24px] pointer-events-none"></div>
      <div className="absolute top-0 inset-x-0 h-screen overflow-hidden pointer-events-none flex justify-center">
        <div className="absolute top-[-10%] right-[-5%] w-[50vw] h-[50vw] max-w-[600px] max-h-[600px] bg-rose-300/20 rounded-full blur-[100px] mix-blend-multiply" />
        <div className="absolute bottom-[0%] left-[-10%] w-[60vw] h-[60vw] max-w-[800px] max-h-[800px] bg-amber-200/20 rounded-full blur-[120px] mix-blend-multiply" />
      </div>

      <div className="flex-1 flex items-center justify-center px-4 py-12 relative z-10 w-full">
        <motion.div
          className="max-w-2xl w-full bg-white dark:bg-stone-800 p-8 sm:p-10 rounded-3xl shadow-xl border border-rose-100 relative overflow-hidden dark:border-rose-800"
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <div className="flex items-center gap-4 mb-6">
            <div className="p-4 bg-rose-50 text-rose-600 rounded-2xl dark:bg-rose-900/30 dark:text-rose-400">
              <Database weight="duotone" className="size-8" />
            </div>
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold text-stone-900 dark:text-stone-100 tracking-tight">
                {t("title")}
              </h2>
              <p className="text-stone-500 dark:text-stone-400 font-medium">
                {t("description")}
              </p>
            </div>
          </div>

          <div className="space-y-6">
            <div className="bg-stone-50 dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-2xl p-6">
              <h3 className="font-semibold text-stone-900 dark:text-stone-100 mb-4 flex items-center gap-2">
                <Gear weight="duotone" className="size-5 text-stone-500 dark:text-stone-400" />
                {t("howTo")}
              </h3>

              <ol className="list-decimal list-inside space-y-4 text-stone-600 dark:text-stone-300">
                <li className="leading-relaxed">
                  {t("stepRunning")}{" "}
                  <code className="font-mono font-semibold">.env.local</code>
                </li>
                <li className="leading-relaxed">
                  {t("stepUrls")}
                </li>
                <li className="leading-relaxed">
                  {t("stepFile")}
                </li>
                <li className="leading-relaxed">
                  {t("stepAdd")}
                  <div className="mt-3 bg-stone-900 text-stone-100 p-4 rounded-xl flex items-start gap-3 overflow-x-auto text-sm font-mono">
                    <Terminal weight="duotone" className="size-5 text-stone-400 shrink-0 mt-0.5" />
                    <pre>
                      <code>
                        {`DATABASE_URL=postgresql://user:password@localhost:5432/giapha_os
DIRECT_URL=postgresql://user:password@localhost:5432/giapha_os`}
                      </code>
                    </pre>
                  </div>
                </li>
                <li className="leading-relaxed">
                  {t("stepRestart")} <code>pnpm dev</code>
                </li>
              </ol>
            </div>

            <div className="flex justify-center pt-2">
              <Link
                href="/"
                className="px-6 py-3 bg-teal-600 hover:bg-teal-700 text-white font-semibold rounded-xl transition-colors shadow-sm"
              >
                {t("reload")}
              </Link>
            </div>
          </div>
        </motion.div>
      </div>

      <Link
        href="/"
        className="absolute top-6 left-6 z-20 flex items-center gap-2 text-stone-500 hover:text-stone-900 font-semibold text-sm transition-all duration-300 bg-white/60 dark:bg-stone-800/60 px-5 py-2.5 rounded-full shadow-sm border border-stone-200 dark:border-stone-700 hover:border-stone-300 hover:shadow-md dark:text-stone-400 dark:hover:text-stone-100 dark:hover:border-stone-600"
      >
        <ArrowLeft weight="duotone" className="size-4" />
        {t("home")}
      </Link>

      <Footer className="bg-transparent border-none mt-auto relative z-10" />
    </div>
  );
}
