"use client";

import { useTheme } from "@/components/ThemeProvider";
import GlobalSearch from "@/components/GlobalSearch";
import AdvancedSearch from "@/components/AdvancedSearch";
import HeaderMenu from "@/components/HeaderMenu";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import BrandLogo from "@/components/BrandLogo";
import DashboardOverflowMenu from "@/components/DashboardOverflowMenu";
import FamilySelector from "@/components/FamilySelector";
import { useTranslations } from "next-intl";
import { Moon, Sun, Robot } from "@phosphor-icons/react";
import AIChatModal from "@/components/AIChatModal";
import { useState } from "react";

export default function DashboardHeader() {
  const { theme, toggle } = useTheme();
  const t = useTranslations("common");
  const tWorkflow = useTranslations("dashboardWorkflow");
  const [aiChatOpen, setAiChatOpen] = useState(false);

  return (
    <header className="sticky top-0 z-30 glass-panel transition-all duration-300">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-1 px-4 sm:gap-3 sm:px-6 lg:px-8">
        <div className="min-w-0 flex items-center gap-4">
          <BrandLogo variant="dashboard" />
          <div className="hidden sm:block">
            <FamilySelector />
          </div>
        </div>
        <div className="flex min-w-0 flex-1 items-center justify-end gap-1 sm:gap-2">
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
        </div>
      </div>
      <AIChatModal open={aiChatOpen} onClose={() => setAiChatOpen(false)} />
    </header>
  );
}
