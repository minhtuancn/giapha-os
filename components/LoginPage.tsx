"use client";

/**
 * Login Page — wraps LoginForm with the page layout, background, and navigation.
 */

import Footer from "@/components/Footer";
import LoginForm from "@/components/LoginForm";
import { useSocialLogin } from "@/hooks/useSocialLogin";
import { ArrowLeft, Info, ShieldCheck } from "@phosphor-icons/react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { motion } from "framer-motion";

export default function LoginPage({ canRegister, socialError }: { canRegister: boolean; socialError?: string }) {
  const t = useTranslations("auth");
  const tNav = useTranslations("nav");

  // Handle OAuth redirect from social login
  useSocialLogin();

  return (
    <div className="min-h-screen flex flex-col bg-[#fafaf9] dark:bg-stone-900 select-none selection:bg-teal-200 selection:text-teal-900 relative overflow-hidden">
      {/* Decorative background grid and blurs */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#80808008_1px,transparent_1px),linear-gradient(to_bottom,#80808008_1px,transparent_1px)] bg-size-[24px_24px] pointer-events-none" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_800px_at_50%_-30%,#fef3c7,transparent)] pointer-events-none" />

      <div className="absolute top-0 inset-x-0 h-screen overflow-hidden pointer-events-none flex justify-center">
        <div className="absolute top-[-10%] right-[-5%] w-[50vw] h-[50vw] max-w-[600px] max-h-[600px] bg-teal-300/20 rounded-full blur-[100px] mix-blend-multiply" />
        <div className="absolute bottom-[0%] left-[-10%] w-[60vw] h-[60vw] max-w-[800px] max-h-[800px] bg-rose-200/20 rounded-full blur-[120px] mix-blend-multiply" />
      </div>

      <div className="flex-1 flex items-center justify-center px-4 py-12 relative z-10 w-full">
        <motion.div
          className="max-w-md w-full bg-white/70 dark:bg-stone-800/70 backdrop-blur-xl p-8 sm:p-10 rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-white/80 dark:border-stone-700/80 relative overflow-hidden"
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.25, 0.46, 0.45, 0.94] }}
        >
          <div className="absolute top-0 right-0 w-32 h-32 bg-linear-to-br from-teal-100/50 dark:from-teal-900/30 to-transparent rounded-bl-[100px] pointer-events-none" />

          {/* Header */}
          <div className="text-center mb-8 relative z-10">
            <Link
              href="/"
              aria-label="Gia Tộc Số"
              className="inline-flex items-center justify-center p-3.5 bg-white dark:bg-stone-700 rounded-2xl mb-5 shadow-sm ring-1 ring-stone-100 dark:ring-stone-600 hover:scale-105 hover:shadow-md transition-all duration-300"
            >
              <ShieldCheck weight="duotone" className="size-8 text-teal-600 dark:text-teal-400" />
            </Link>
            <h1 className="text-3xl sm:text-4xl font-serif font-bold text-stone-900 dark:text-stone-100 tracking-tight">
              {t("login")}
            </h1>
            <p className="mt-3 text-sm text-stone-500 dark:text-stone-400 font-medium tracking-wide">
              {t("loginDescription")}
            </p>
          </div>

          {/* LoginForm */}
          <div className="relative z-10">
            <LoginForm canRegister={canRegister} socialError={socialError} />
          </div>
        </motion.div>
      </div>

      {/* Navigation buttons */}
      <Link
        href="/"
        className="absolute top-6 left-6 z-20 flex items-center gap-2 text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100 font-semibold text-sm transition-all duration-300 group bg-white/60 dark:bg-stone-800/60 px-5 py-2.5 rounded-full shadow-sm border border-stone-200 dark:border-stone-700 hover:border-stone-300 dark:hover:border-stone-600 hover:shadow-md"
      >
        <ArrowLeft weight="bold" className="size-4 group-hover:-translate-x-1 transition-transform" />
        {t("home")}
      </Link>

      <Link
        href="/about"
        className="absolute top-6 right-6 z-20 flex items-center gap-2 text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100 font-semibold text-sm transition-all duration-300 group bg-white/60 dark:bg-stone-800/60 px-5 py-2.5 rounded-full shadow-sm border border-stone-200 dark:border-stone-700 hover:border-stone-300 dark:hover:border-stone-600 hover:shadow-md"
      >
        <Info weight="duotone" className="size-4 group-hover:scale-110 transition-transform" />
        {tNav("about")}
      </Link>

      <Footer className="bg-transparent relative z-10 border-none mt-auto" />
    </div>
  );
}
