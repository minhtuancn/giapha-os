"use client";

import { AnimatePresence, motion } from "framer-motion";
import { X } from "@phosphor-icons/react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";
import { findActive, visibleSections, visibleTabs } from "@/components/navConfig";
import FamilySelector from "@/components/FamilySelector";
import GlobalSearch from "@/components/GlobalSearch";
import { useUser } from "@/components/UserProvider";
import { useTheme } from "@/components/ThemeProvider";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import LogoutButton from "@/components/LogoutButton";
import { Check, Robot, Sun, Moon, TextAa } from "@phosphor-icons/react";

interface MobileSidebarProps {
  /** Called when the user opens the AI assistant chat from the sidebar. */
  onOpenAiChat: () => void;
}

export default function MobileSidebar({ onOpenAiChat }: MobileSidebarProps) {
  const [isOpen, setIsOpen] = useState(false);
  const pathname = usePathname();
  const t = useTranslations();
  const viewer = useUser();
  const { theme, toggle, largeText, toggleLargeText } = useTheme();
  const panelRef = useRef<HTMLDivElement>(null);
  /** What had the focus when the menu opened: the menu button of BottomNav. */
  const triggerRef = useRef<HTMLElement | null>(null);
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
    const handleOpen = () => {
      triggerRef.current = document.activeElement as HTMLElement | null;
      setIsOpen(true);
    };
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

  const active = findActive(pathname)?.item;

  if (typeof document === "undefined") return null;

  // Outside the header: its blurred background would hold a fixed panel inside it.
  return createPortal(
      <AnimatePresence>
        {isOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              onClick={() => close(true)}
              className="fixed inset-0 z-50 bg-stone-950/50 backdrop-blur-sm md:hidden"
              aria-hidden="true"
            />
            <motion.div
              ref={panelRef}
              id={menuId}
              role="dialog"
              aria-modal="true"
              aria-label={t("nav.more")}
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "tween", duration: 0.25, ease: "easeOut" }}
              className="fixed inset-x-0 bottom-0 z-50 flex max-h-[92dvh] flex-col rounded-t-3xl bg-white pb-[env(safe-area-inset-bottom)] shadow-2xl md:hidden dark:bg-stone-900"
            >
              <div className="flex items-center gap-2 border-b border-stone-100 px-4 py-3 dark:border-stone-800">
                <div className="min-w-0 flex-1">
                  <FamilySelector />
                </div>
                <GlobalSearch />
                <button
                  type="button"
                  onClick={() => close(true)}
                  className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl text-stone-500 transition-colors hover:bg-stone-100 dark:hover:bg-stone-800 dark:text-stone-400"
                  aria-label={t("common.close")}
                >
                  <X className="size-5" aria-hidden="true" />
                </button>
              </div>

              <nav className="flex-1 space-y-4 overflow-y-auto px-3 py-4" aria-label={t("nav.more")}>
                {/* The other places are always in the bar below. */}
                {visibleSections(viewer).slice(1).map((section) => (
                  <div key={section.labelKey}>
                    <div className="grid grid-cols-3 gap-2">
                      {section.items.map((item) => {
                        const Icon = item.icon;
                        const current = item === active;
                        return (
                          <Link
                            key={item.labelKey}
                            href={visibleTabs(item, viewer)[0].href}
                            onClick={() => close()}
                            aria-current={current ? "page" : undefined}
                            className={`flex min-h-20 flex-col items-center justify-center gap-1.5 rounded-2xl px-1.5 py-2.5 text-center text-sm font-medium leading-tight transition-transform active:scale-95 ${
                              current
                                ? "bg-teal-600 text-white dark:bg-teal-700"
                                : "bg-stone-50 text-stone-700 dark:bg-stone-800 dark:text-stone-200"
                            }`}
                          >
                            <Icon
                              weight={current ? "fill" : "duotone"}
                              aria-hidden="true"
                              className={`size-7 ${current ? "" : "text-teal-700 dark:text-teal-400"}`}
                            />
                            {t(item.labelKey)}
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </nav>

              {/* Footer: theme, AI, language, logout */}
              <div className="grid grid-cols-2 items-center gap-1 border-t border-stone-100 px-3 py-2 dark:border-stone-800">
                <button
                  type="button"
                  onClick={() => {
                    toggle();
                  }}
                  className="flex w-full items-center gap-2.5 rounded-xl px-2.5 min-h-11 text-sm font-medium text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800"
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
                  role="switch"
                  aria-checked={largeText}
                  onClick={toggleLargeText}
                  className="flex w-full items-center gap-2.5 rounded-xl px-2.5 min-h-11 text-sm font-medium text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800"
                >
                  <TextAa weight="duotone" className="size-4" />
                  {t("common.largeText")}
                  {largeText && <Check weight="bold" className="size-4 text-teal-600 dark:text-teal-400" aria-hidden="true" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onOpenAiChat();
                    close();
                  }}
                  className="flex w-full items-center gap-2.5 rounded-xl px-2.5 min-h-11 text-sm font-medium text-teal-700 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-stone-800"
                >
                  <Robot weight="duotone" className="size-4" />
                  {t("assistant.title")}
                </button>
                <div className="px-2.5 py-1.5">
                  <LanguageSwitcher />
                </div>
                <div className="col-span-2 px-1 pt-1">
                  <LogoutButton />
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>,
    document.body,
  );
}
