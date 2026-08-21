"use client";

import { AnimatePresence, motion } from "framer-motion";
import { CaretDown, Moon, Sun, Robot } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";
import LogoutButton from "./LogoutButton";
import { useUser } from "./UserProvider";
import { useTheme } from "./ThemeProvider";
import LanguageSwitcher from "./LanguageSwitcher";
import FamilySelector from "./FamilySelector";
import { NAV_SECTIONS } from "./navConfig";

export default function HeaderMenu({ onOpenAiChat }: { onOpenAiChat: () => void }) {
  const { user, isAdmin } = useUser();
  const { theme, toggle } = useTheme();
  const t = useTranslations();
  const dashboardT = useTranslations("dashboardWorkflow");
  const userEmail = user?.email;
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  const closeMenu = (restoreFocus = false) => {
    setIsOpen(false);
    if (restoreFocus) {
      requestAnimationFrame(() => triggerRef.current?.focus());
    }
  };

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        closeMenu(true);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    panelRef.current?.querySelector<HTMLElement>('[role="menuitem"], button:not([disabled])')?.focus();
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && isOpen) {
        event.preventDefault();
        closeMenu(true);
      }
    };
    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [isOpen]);

  const handleMenuKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Tab") return;

    const focusable = Array.from(
      panelRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"], button:not([disabled])') ?? [],
    );
    const first = focusable[0];
    const last = focusable.at(-1);
    if (!first || !last) return;

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  return (
    <div className="relative" ref={menuRef}>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        className="flex min-h-[44px] min-w-[44px] items-center gap-2 rounded-xl border border-transparent px-2 transition-all duration-200 hover:border-stone-200 hover:bg-stone-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 dark:hover:bg-stone-800"
        aria-label={t("common.account")}
        aria-controls={menuId}
        aria-expanded={isOpen}
      >
        <div className="size-8 rounded-full bg-linear-to-br from-teal-200 to-teal-100 text-teal-800 flex items-center justify-center font-bold shadow-sm ring-1 ring-teal-300/50">
          {userEmail ? (
            userEmail.charAt(0).toUpperCase()
          ) : (
            <span className="text-sm">?</span>
          )}
        </div>
        <CaretDown weight="duotone"
          className={`size-4 text-stone-500 transition-transform duration-300 ${
            isOpen ? "rotate-180" : ""
          }`}
        />
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            ref={panelRef}
            initial={{ opacity: 0, y: 10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.95 }}
            transition={{ duration: 0.15, ease: "easeOut" }}
            className="absolute right-0 mt-2 w-72 max-h-[min(32rem,calc(100vh-6rem))] overflow-y-auto bg-white dark:bg-stone-800 rounded-2xl shadow-xl border border-stone-200/60 dark:border-stone-700 py-2 z-50"
            id={menuId}
            role="menu"
            aria-label={t("common.account")}
            onKeyDown={handleMenuKeyDown}
          >
            <div className="px-4 py-3 border-b border-stone-100 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-900/50">
              <p className="text-xs font-semibold text-stone-400 dark:text-stone-500 uppercase tracking-wider mb-0.5">
                {t("common.account")}
              </p>
              <p className="text-sm font-medium text-stone-900 dark:text-stone-100 truncate">
                {userEmail}
              </p>
            </div>

            <div className="px-2 py-2 border-b border-stone-100 dark:border-stone-700 sm:hidden">
              <div className="px-2 py-1 text-xs font-semibold text-stone-400 uppercase tracking-wider mb-1">
                {t("nav.families")}
              </div>
              <FamilySelector />
            </div>

            <div className="py-1">
              {NAV_SECTIONS.map((section) => {
                const visible = section.items.filter(
                  (item) => !item.adminOnly || isAdmin,
                );
                if (visible.length === 0) return null;
                return (
                  <div key={section.labelKey} className="mb-1">
                    <p className="px-4 pt-2 pb-1 text-[10px] font-bold uppercase tracking-widest text-stone-400 dark:text-stone-500">
                      {t(section.labelKey)}
                    </p>
                    {visible.map((item) => {
                      const Icon = item.icon;
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={() => closeMenu()}
                          role="menuitem"
                          className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-stone-700 dark:text-stone-300 hover:text-teal-700 hover:bg-teal-50 dark:hover:bg-stone-700 transition-colors"
                        >
                          <Icon weight="duotone" className="size-4 text-stone-400 shrink-0" />
                          <span className="truncate">{t(item.labelKey)}</span>
                        </Link>
                      );
                    })}
                  </div>
                );
              })}
            </div>

            <div className="border-t border-stone-100 dark:border-stone-700 my-1" data-testid="divider" />
            <div className="px-2 py-1">
              <button
                type="button"
                role="menuitem"
                onClick={toggle}
                aria-label={theme === "dark" ? t("common.lightMode") : t("common.darkMode")}
                className="flex w-full items-center gap-2 rounded-lg px-2 py-2.5 text-sm font-medium text-stone-700 transition-colors hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-700"
              >
                {theme === "dark" ? <Sun weight="duotone" className="size-4" /> : <Moon weight="duotone" className="size-4" />}
                {theme === "dark" ? t("common.lightMode") : t("common.darkMode")}
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onOpenAiChat();
                  closeMenu();
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2 py-2.5 text-sm font-medium text-teal-700 transition-colors hover:bg-teal-50 dark:text-teal-300 dark:hover:bg-stone-700"
              >
                <Robot weight="duotone" className="size-4" />
                {dashboardT("aiAssistant")}
              </button>
              <div className="px-2 py-1">
                <LanguageSwitcher />
              </div>
            </div>

            <LogoutButton />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
