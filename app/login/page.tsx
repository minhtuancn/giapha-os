"use client";

import config from "@/app/config";
import Footer from "@/components/Footer";
import { apiClient } from "@/utils/api/client";
import { setTokens } from "@/utils/auth/jwt";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  Info,
  LockKey,
  Envelope,
  ShieldCheck,
  UserPlus,
} from "@phosphor-icons/react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

export default function LoginPage() {
  const t = useTranslations("auth");
  const tNav = useTranslations("nav");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isDemo, setIsDemo] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const hostname = window.location.hostname;
      if (hostname === config.demoDomain) {
        setIsDemo(true);
        setEmail(config.exampleEmail || "demo@example.com");
        setPassword(config.examplePassword || "demo@123");
      }
    }
  }, []);

  const [isLogin, setIsLogin] = useState(true);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [confirmPassword, setConfirmPassword] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccessMessage(null);

    try {
      if (isLogin) {
        // Login with API
        const response = await apiClient.post("/api/v1/auth/login", {
          email,
          password,
        });

        if (response.error) {
          setError(response.error.message || t("loginError"));
        } else {
          const data = response.data as any;
          const token = data.access_token || data.accessToken;
          const refresh = data.refresh_token || data.refreshToken;
          setTokens(token, refresh);
          // Use full page reload to ensure cookies are sent with the navigation request
          // router.push() uses RSC fetch which may not include newly-set cookies
          window.location.href = "/dashboard";
        }
      } else {
        // Register/Signup
        if (password !== confirmPassword) {
          setError(t("passwordMismatch"));
          setLoading(false);
          return;
        }

        const response = await apiClient.post("/api/v1/auth/register", {
          email,
          password,
        });

        if (response.error) {
          setError(response.error.message || t("unexpectedError"));
        } else {
          const data = response.data as any;
          
          // Check if auto-confirmed (first admin)
          const regToken = data.access_token || data.accessToken;
          const regRefresh = data.refresh_token || data.refreshToken;
          if (regToken && regRefresh) {
            setTokens(regToken, regRefresh);
            // Use full page reload to ensure cookies are sent with the navigation request
            window.location.href = "/dashboard";
          } else {
            // Account pending approval
            setSuccessMessage(
              t("registrationPending")
            );
            setIsLogin(true);
            setConfirmPassword("");
            setPassword("");
          }
        }
      }
    } catch (err) {
      setError(t("unexpectedError"));
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#fafaf9] dark:bg-stone-900 select-none selection:bg-teal-200 selection:text-teal-900 relative overflow-hidden">
      {/* Decorative background grid and blurs */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#80808008_1px,transparent_1px),linear-gradient(to_bottom,#80808008_1px,transparent_1px)] bg-size-[24px_24px] pointer-events-none"></div>
      <div className="absolute inset-0 bg-[radial-gradient(circle_800px_at_50%_-30%,#fef3c7,transparent)] pointer-events-none"></div>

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
          <div className="absolute top-0 right-0 w-32 h-32 bg-linear-to-br from-teal-100/50 dark:from-teal-900/30 to-transparent rounded-bl-[100px] pointer-events-none"></div>

          <div className="text-center mb-8 relative z-10">
            <Link
              href="/"
              className="inline-flex items-center justify-center p-3.5 bg-white dark:bg-stone-700 rounded-2xl mb-5 shadow-sm ring-1 ring-stone-100 dark:ring-stone-600 hover:scale-105 hover:shadow-md transition-all duration-300"
            >
              <ShieldCheck weight="duotone" className="size-8 text-teal-600" />
            </Link>
            <h2 className="text-3xl sm:text-4xl font-serif font-bold text-stone-900 dark:text-stone-100 tracking-tight">
              {isLogin ? t("login") : t("registerTitle")}
            </h2>
            <p className="mt-3 text-sm text-stone-500 dark:text-stone-400 font-medium tracking-wide">
              {isLogin
                ? t("loginDescription")
                : t("registerDescription")}
            </p>
            {isDemo && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-4 p-3 bg-amber-50 dark:bg-amber-900/30 border border-amber-200/60 dark:border-amber-700/60 rounded-xl"
              >
                <p className="text-[13px] font-semibold text-amber-800 dark:text-amber-200">
                  {t("demoNotice")}
                </p>
              </motion.div>
            )}
          </div>

          <form className="space-y-5 relative z-10" onSubmit={handleSubmit}>
            <div className="space-y-4">
              <div className="relative">
                <label
                  htmlFor="email-address"
                  className="block text-[13px] font-semibold text-stone-600 dark:text-stone-300 mb-1.5 ml-1"
                >
                  Email
                </label>
                <div className="relative flex items-center group">
                  <Envelope weight="duotone" className="absolute left-3.5 size-5 text-stone-400 group-focus-within:text-teal-500 transition-colors" />
                  <input
                    id="email-address"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    className="bg-white/50 dark:bg-stone-700 text-stone-900 dark:text-stone-100 placeholder-stone-400 dark:placeholder-stone-500 block w-full rounded-xl border border-stone-200/80 dark:border-stone-600 shadow-[0_2px_10px_-3px_rgba(0,0,0,0.05)] focus:border-teal-500 focus:ring-teal-500 focus:bg-white dark:focus:bg-stone-600 pl-11 pr-4 py-3.5 transition-all duration-200 outline-none"
                    placeholder="name@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
              </div>

              <div className="relative">
                <label
                  htmlFor="password"
                  className="block text-[13px] font-semibold text-stone-600 dark:text-stone-300 mb-1.5 ml-1"
                >
                  {t("password")}
                </label>
                <div className="relative flex items-center group">
                  <LockKey weight="duotone" className="absolute left-3.5 size-5 text-stone-400 group-focus-within:text-teal-500 transition-colors" />
                  <input
                    id="password"
                    name="password"
                    type="password"
                    autoComplete={isLogin ? "current-password" : "new-password"}
                    required
                    className="bg-white/50 dark:bg-stone-700 text-stone-900 dark:text-stone-100 placeholder-stone-400 dark:placeholder-stone-500 block w-full rounded-xl border border-stone-200/80 dark:border-stone-600 shadow-[0_2px_10px_-3px_rgba(0,0,0,0.05)] focus:border-teal-500 focus:ring-teal-500 focus:bg-white dark:focus:bg-stone-600 pl-11 pr-4 py-3.5 transition-all duration-200 outline-none"
                    placeholder={t("passwordPlaceholder")}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>
              </div>

              <AnimatePresence>
                {!isLogin && (
                  <motion.div
                    initial={{ opacity: 0, height: 0, marginTop: 0 }}
                    animate={{ opacity: 1, height: "auto", marginTop: 16 }}
                    exit={{ opacity: 0, height: 0, marginTop: 0 }}
                    transition={{ duration: 0.3 }}
                    className="relative overflow-hidden"
                  >
                    <label
                      htmlFor="confirmPassword"
                      className="block text-[13px] font-semibold text-stone-600 dark:text-stone-300 mb-1.5 ml-1"
                    >
                      {t("confirmPassword")}
                    </label>
                    <div className="relative flex items-center group">
<LockKey weight="duotone" className="absolute left-3.5 size-5 text-stone-400 group-focus-within:text-teal-500 transition-colors" />
                      <input
                        id="confirmPassword"
                        name="confirmPassword"
                        type="password"
                        autoComplete="new-password"
                        required={!isLogin}
                        className="bg-white/50 dark:bg-stone-700 text-stone-900 dark:text-stone-100 placeholder-stone-400 dark:placeholder-stone-500 block w-full rounded-xl border border-stone-200/80 dark:border-stone-600 shadow-[0_2px_10px_-3px_rgba(0,0,0,0.05)] focus:border-teal-500 focus:ring-teal-500 focus:bg-white dark:focus:bg-stone-600 pl-11 pr-4 py-3.5 transition-all duration-200 outline-none"
                        placeholder={t("confirmPasswordPlaceholder")}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                      />
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <AnimatePresence>
              {error && (
                <motion.div
                  initial={{ opacity: 0, y: -10, height: 0 }}
                  animate={{ opacity: 1, y: 0, height: "auto" }}
                  exit={{ opacity: 0, y: -10, height: 0 }}
                  className="text-red-700 dark:text-red-300 text-[13px] text-center bg-red-50 dark:bg-red-900/30 p-3 rounded-xl border border-red-100/50 dark:border-red-800/50 font-medium"
                >
                  {error}
                </motion.div>
              )}

              {successMessage && (
                <motion.div
                  initial={{ opacity: 0, y: -10, height: 0 }}
                  animate={{ opacity: 1, y: 0, height: "auto" }}
                  exit={{ opacity: 0, y: -10, height: 0 }}
                  className="text-teal-700 dark:text-teal-300 text-[13px] text-center bg-teal-50 dark:bg-teal-900/30 p-3 rounded-xl border border-teal-100/50 dark:border-teal-800/50 font-medium"
                >
                  {successMessage}
                </motion.div>
              )}
            </AnimatePresence>

            <div className="flex flex-col gap-4 pt-4">
              <button
                type="submit"
                disabled={loading}
                className="group relative w-full flex justify-center items-center gap-2 py-4 px-4 text-[15px] font-bold rounded-xl text-white bg-teal-600 hover:bg-teal-700 dark:bg-teal-500 dark:hover:bg-teal-600 border border-teal-700 dark:border-teal-400 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-teal-600 dark:focus:ring-teal-400 disabled:opacity-70 disabled:cursor-wait transition-all duration-300 shadow-xl shadow-teal-600/10 hover:shadow-2xl hover:shadow-teal-600/20 hover:-translate-y-0.5"
              >
                {loading ? (
                  <span className="flex items-center gap-2.5">
                    <svg
                      className="animate-spin -ml-1 h-4 w-4 text-white"
                      fill="none"
                      viewBox="0 0 24 24"
                    >
                      <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                      ></circle>
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                      ></path>
                    </svg>
                    {t("processing")}
                  </span>
                ) : (
                  <>
                    {isLogin ? t("loginButton") : t("createAccount")}
                    {!isLogin && <UserPlus weight="duotone" className="size-4 ml-1" />}
                  </>
                )}
              </button>

              <div className="relative flex items-center py-2 opacity-60">
                <div className="grow border-t border-stone-200 dark:border-stone-600"></div>
                <span className="shrink-0 mx-4 text-stone-400 dark:text-stone-500 text-[11px] uppercase tracking-wider font-bold">
                  {t("or")}
                </span>
                <div className="grow border-t border-stone-200 dark:border-stone-600"></div>
              </div>

              <button
                type="button"
                onClick={() => {
                  if (isLogin && isDemo) {
                    setError(
                      t("demoRegistrationBlocked")
                    );
                    return;
                  }
                  setIsLogin(!isLogin);
                  setError(null);
                  setSuccessMessage(null);
                }}
                className="w-full text-sm font-semibold text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-stone-100 bg-white dark:bg-stone-700 hover:bg-stone-50 dark:hover:bg-stone-600 border border-stone-200/80 dark:border-stone-600 py-3.5 rounded-xl shadow-[0_2px_8px_-3px_rgba(0,0,0,0.05)] focus:outline-none transition-all duration-200"
              >
                {isLogin
                  ? t("switchToRegister")
                  : t("switchToLogin")}
              </button>
            </div>
          </form>
        </motion.div>
      </div>

      <Link
        href="/"
        className="absolute top-6 left-6 z-20 flex items-center gap-2 text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100 font-semibold text-sm transition-all duration-300 group bg-white/60 dark:bg-stone-800/60 px-5 py-2.5 rounded-full shadow-sm border border-stone-200 dark:border-stone-700 hover:border-stone-300 dark:hover:border-stone-600 hover:shadow-md"
      >
        <ArrowLeft weight="duotone" className="size-4 group-hover:-translate-x-1 transition-transform" />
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
