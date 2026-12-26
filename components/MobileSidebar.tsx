"use client";

import { AnimatePresence, motion } from "framer-motion";
import { List, X } from "@phosphor-icons/react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";
import { isNavItemVisible, NAV_SECTIONS } from "@/components/navConfig";
import FamilySelector from "@/components/FamilySelector";
import GlobalSearch from "@/components/GlobalSearch";
import { useUser } from "@/components/UserProvider";
import { useTheme } from "@/components/ThemeProvider";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import LogoutButton from "@/components/LogoutButton";
import { Robot, Sun, Moon } from "@phosphor-icons/react";

interface MobileSidebarProps {
  /** Called when the user opens the AI assistant chat from the sidebar. */
  onOpenAiChat: () => void;
  /** Hide hamburger trigger when BottomNav owns menu access. */
  hideTrigger?: boolean;
}

export default function MobileSidebar({ onOpenAiChat, hideTrigger = false }: MobileSidebarProps) {
  const [isOpen, setIsOpen] = useState(false);
  const pathname = usePathname();
  const t = useTranslations();
  const dashboardT = useTranslations("dashboardWorkflow");
  const viewer = useUser();
  const { theme, toggle } = useTheme();
  const panelRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  const close = (restoreFocus = false) => {
    setIsOpen(false);
    if (restoreFocus) {
      requestAnimationFrame(() => triggerRef.current?.focus());
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  // Open from the bottom navigation "Menu" button.
  useEffect(() => {
    const handleOpen = () => setIsOpen(true);
    window.addEventListener("giapha:open-mobile-sidebar", handleOpen);
    return () => window.removeEventListener("giapha:open-mobile-sidebar", handleOpen);
  }, []);

  // Close when navigating to another route — deferred to avoid a
  // cascading render from setState inside an effect.
  useEffect(() => {
    const id = window.setTimeout(() => close(), 0);
    return () => window.clearTimeout(id);
  }, [pathname]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        close(true);
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    panelRef.current?.querySelector<HTMLElement>("a, button")?.focus();
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

  const isActive = (href: string) => {
    if (href === "/dashboard") return pathname === "/dashboard" || pathname?.startsWith("/dashboard/couples");
    return pathname?.startsWith(href) ?? false;
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-stone-600 transition-colors hover:bg-stone-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 dark:text-stone-300 dark:hover:bg-stone-800 lg:hidden ${hideTrigger ? "hidden" : ""}`}
        aria-label={t("common.menu")}
        aria-controls={menuId}
        aria-expanded={isOpen}
        data-testid="dashboard-header-sidebar"
      >
        <List weight="duotone" className="size-5" aria-hidden="true" />
      </button>

      <AnimatePresence>
        {isOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              onClick={() => close(true)}
              className="fixed inset-0 z-50 bg-stone-950/50 backdrop-blur-sm lg:hidden"
              aria-hidden="true"
            />
            <motion.div
              ref={panelRef}
              id={menuId}
              role="dialog"
              aria-modal="true"
              aria-label={t("common.menu")}
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "tween", duration: 0.22, ease: "easeOut" }}
              className="fixed inset-y-0 left-0 z-50 flex w-[min(20.5rem,calc(100vw-2rem))] flex-col bg-white dark:bg-stone-900 shadow-2xl border-r border-stone-200 dark:border-stone-700 lg:hidden"
            >
              {/* Header */}
              <div className="flex items-center justify-between border-b border-stone-100 dark:border-stone-800 px-4 py-3">
                <p className="text-sm font-serif font-bold text-stone-800 dark:text-stone-100">
                  {t("nav.genealogy")}
                </p>
                <button
                  type="button"
                  onClick={() => close(true)}
                  className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-stone-500 transition-colors hover:bg-stone-100 dark:hover:bg-stone-800"
                  aria-label={t("common.close")}
                >
                  <X className="size-5" aria-hidden="true" />
                </button>
              </div>

              {/* Family selector (mobile) */}
              <div className="border-b border-stone-100 dark:border-stone-800 px-3 py-3">
                <FamilySelector />
              </div>

              {/* Search */}
              <div className="border-b border-stone-100 dark:border-stone-800 px-3 py-2.5">
                <GlobalSearch />
              </div>

              {/* Nav sections */}
              <nav className="flex-1 overflow-y-auto px-2 py-3" aria-label={t("common.menu")}>
                {NAV_SECTIONS.map((section) => {
                  const visible = section.items.filter(
                    (item) => isNavItemVisible(item, viewer),
                  );
                  if (visible.length === 0) return null;
                  return (
                    <div key={section.labelKey} className="mb-4">
                      <p className="px-2 pb-1.5 text-[10px] font-bold uppercase tracking-widest text-stone-400 dark:text-stone-500">
                        {t(section.labelKey)}
                      </p>
                      <div className="space-y-0.5">
                        {visible.map((item) => {
                          const Icon = item.icon;
                          const active = isActive(item.href);
                          return (
                            <Link
                              key={item.href}
                              href={item.href}
                              onClick={() => close()}
                              aria-current={active ? "page" : undefined}
                              className={`flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm font-medium transition-colors ${
                                active
                                  ? "bg-teal-50 text-teal-700 dark:bg-teal-900/30 dark:text-teal-300"
                                  : "text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 hover:text-teal-700"
                              }`}
                            >
                              <Icon
                                weight="duotone"
                                className={`size-4 shrink-0 ${
                                  active ? "text-teal-600" : "text-stone-400"
                                }`}
                              />
                              <span className="truncate">{t(item.labelKey)}</span>
                            </Link>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </nav>

              {/* Footer: theme, AI, language, logout */}
              <div className="border-t border-stone-100 dark:border-stone-800 px-2 py-2.5 space-y-0.5">
                <button
                  type="button"
                  onClick={() => {
                    toggle();
                  }}
                  className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm font-medium text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800"
                >
                  {theme === "dark" ? (
                    <Sun weight="duotone" className="size-4 text-amber-500" />
                  ) : (
                    <Moon weight="duotone" className="size-4 text-stone-400" />
                  )}
                  {theme === "dark" ? t("common.lightMode") : t("common.darkMode")}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onOpenAiChat();
                    close();
                  }}
                  className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm font-medium text-teal-700 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-stone-800"
                >
                  <Robot weight="duotone" className="size-4" />
                  {dashboardT("aiAssistant")}
                </button>
                <div className="px-2.5 py-1.5">
                  <LanguageSwitcher />
                </div>
                <div className="px-1 pt-1">
                  <LogoutButton />
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}