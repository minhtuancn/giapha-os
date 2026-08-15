"use client";

import { usePathname } from "next/navigation";
import BrandLogo from "@/components/BrandLogo";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import HeaderMenu from "@/components/HeaderMenu";
import GlobalSearch from "@/components/GlobalSearch";
import AdvancedSearch from "@/components/AdvancedSearch";
import DashboardOverflowMenu from "@/components/DashboardOverflowMenu";
import FamilySelector from "@/components/FamilySelector";
import AIChatModal from "@/components/AIChatModal";
import { useTheme } from "@/components/ThemeProvider";
import { useTranslations } from "next-intl";
import { Moon, Sun, Robot, SignIn, Info } from "@phosphor-icons/react";
import Link from "next/link";
import { useState } from "react";

interface TopNavProps {
  user: any | null; // From server auth
}

export default function TopNav({ user }: TopNavProps) {
  const pathname = usePathname();
  const { theme, toggle } = useTheme();
  const t = useTranslations("common");
  const tWorkflow = useTranslations("dashboardWorkflow");
  const tAuth = useTranslations("auth");
  const _tNav = useTranslations("nav");
  const [aiChatOpen, setAiChatOpen] = useState(false);

  // Hide TopNav on auth pages completely
  const isAuthPage = ["/login", "/register", "/forgot-password", "/reset-password"].some((p) => pathname?.startsWith(p));
  if (isAuthPage) return null;

  return (
    <header className="sticky top-0 z-40 bg-white/90 dark:bg-stone-900/90 backdrop-blur border-b border-stone-200 dark:border-stone-800 app-header no-export transition-all duration-300">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-1 px-4 sm:gap-3 sm:px-6 lg:px-8">
        <div className="min-w-0 flex items-center gap-4">
          <Link href="/">
            <BrandLogo variant={user ? "dashboard" : "public"} />
          </Link>
          {user && (
            <div className="hidden sm:block">
              <FamilySelector />
            </div>
          )}
        </div>

        <div className="flex min-w-0 flex-1 items-center justify-end gap-1 sm:gap-2">
          {user ? (
            // Logged-in state
            <>
              <div className="hidden min-w-0 items-center gap-1 lg:flex lg:gap-2">
                <GlobalSearch />
                <AdvancedSearch />
                <button
                  type="button"
                  onClick={() => setAiChatOpen(true)}
                  title={tWorkflow("aiAssistant")}
                  aria-label={tWorkflow("aiAssistant")}
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-teal-600 transition-colors hover:bg-stone-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 dark:text-teal-400 dark:hover:bg-stone-700"
                >
                  <Robot weight="duotone" className="size-5" aria-hidden="true" />
                </button>
                <LanguageSwitcher />
                <button
                  type="button"
                  onClick={toggle}
                  title={theme === "dark" ? t("lightMode") : t("darkMode")}
                  aria-label={theme === "dark" ? t("lightMode") : t("darkMode")}
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-stone-500 transition-colors hover:bg-stone-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 dark:text-stone-400 dark:hover:bg-stone-700"
                >
                  {theme === "dark" ? <Sun weight="duotone" className="size-5" aria-hidden="true" /> : <Moon weight="duotone" className="size-5" aria-hidden="true" />}
                </button>
              </div>
              <DashboardOverflowMenu>
                <div className="mb-2 px-3 sm:hidden">
                  <FamilySelector />
                </div>
                <GlobalSearch />
                <AdvancedSearch />
                <button
                  type="button"
                  onClick={() => setAiChatOpen(true)}
                  aria-label={tWorkflow("aiAssistant")}
                  className="inline-flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 text-left text-teal-600 transition-colors hover:bg-stone-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 dark:text-teal-400 dark:hover:bg-stone-700"
                >
                  <Robot weight="duotone" className="size-5 shrink-0" aria-hidden="true" />
                  <span>{tWorkflow("aiAssistant")}</span>
                </button>
                <LanguageSwitcher />
                <button
                  type="button"
                  onClick={toggle}
                  aria-label={theme === "dark" ? t("lightMode") : t("darkMode")}
                  className="inline-flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 text-left text-stone-600 transition-colors hover:bg-stone-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 dark:text-stone-300 dark:hover:bg-stone-700"
                >
                  {theme === "dark" ? <Sun weight="duotone" className="size-5 shrink-0" aria-hidden="true" /> : <Moon weight="duotone" className="size-5 shrink-0" aria-hidden="true" />}
                  <span>{theme === "dark" ? t("lightMode") : t("darkMode")}</span>
                </button>
              </DashboardOverflowMenu>
              <HeaderMenu />
            </>
          ) : (
            // Guest state
            <>
              <nav className="hidden items-center gap-1 md:flex" aria-label="Menu">
                <Link
                  href="/about"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-stone-600 dark:text-stone-300 hover:text-teal-700 hover:bg-teal-50 dark:hover:bg-teal-900/30 text-sm font-medium transition-all duration-150"
                >
                  <Info className="size-4 opacity-70" />
                  Giới thiệu
                </Link>
                <Link
                  href="/login"
                  className="ml-2 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold transition-all duration-200 shadow-sm hover:shadow-teal-200 hover:-translate-y-0.5"
                >
                  <SignIn className="size-4" />
                  {tAuth("login")}
                </Link>
                <LanguageSwitcher />
              </nav>
              {/* Mobile guest menu (previously absent — phone guests only saw the logo) */}
              <DashboardOverflowMenu>
                <Link
                  href="/about"
                  className="inline-flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-medium text-stone-600 transition-colors hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-700"
                >
                  <Info className="size-5 shrink-0 opacity-70" aria-hidden="true" />
                  Giới thiệu
                </Link>
                <Link
                  href="/login"
                  className="inline-flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-semibold text-teal-700 transition-colors hover:bg-stone-100 dark:hover:bg-stone-700"
                >
                  <SignIn className="size-5 shrink-0" aria-hidden="true" />
                  {tAuth("login")}
                </Link>
                <div className="px-3 py-1">
                  <LanguageSwitcher />
                </div>
              </DashboardOverflowMenu>
            </>
          )}
        </div>
      </div>
      <AIChatModal open={aiChatOpen} onClose={() => setAiChatOpen(false)} />
    </header>
  );
}
