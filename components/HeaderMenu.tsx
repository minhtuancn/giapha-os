"use client";

import { AnimatePresence, motion } from "framer-motion";
import { CalendarDots, CaretDown, CaretRight, Compass, GitCommit, ClockCounterClockwise, Info, Bank, MapTrifold, UsersThree, Graph, Gear, GearSix, StarFour, UserCircle, Images, Moon, Sun, Robot, Wrench } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";
import LogoutButton from "./LogoutButton";
import { useUser } from "./UserProvider";
import { useTheme } from "./ThemeProvider";
import LanguageSwitcher from "./LanguageSwitcher";
import FamilySelector from "./FamilySelector";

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
  const [toolsOpen, setToolsOpen] = useState(false);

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
            <UserCircle className="size-5" />
          )}
        </div>
        <CaretDown weight="duotone"
          className={`size-4 text-stone-500 transition-transform duration-300 ${isOpen ? "rotate-180" : ""}`}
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
            className="absolute right-0 mt-2 w-56 bg-white dark:bg-stone-800 rounded-2xl shadow-xl border border-stone-200/60 dark:border-stone-700 py-2 z-50 overflow-hidden"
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
              <div className="px-4 pt-1 pb-1 text-[10px] font-bold uppercase tracking-widest text-stone-400 dark:text-stone-500">
                {t("nav.genealogy")}
              </div>
              <Link
                href="/dashboard"
                onClick={() => closeMenu()}
                role="menuitem"
                className="flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-stone-700 dark:text-stone-300 hover:text-teal-700 hover:bg-teal-50 dark:hover:bg-stone-700 transition-colors"
              >
                <Graph weight="duotone" className="size-4" />
                {t("nav.dashboard")}
              </Link>

              <Link
                href="/dashboard/timeline"
                onClick={() => closeMenu()}
                role="menuitem"
                className="flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-stone-700 dark:text-stone-300 hover:text-teal-700 hover:bg-teal-50 dark:hover:bg-stone-700 transition-colors"
              >
                <GitCommit weight="duotone" className="size-4" />
                {t("nav.timeline")}
              </Link>

              <Link
                href="/dashboard/map"
                onClick={() => closeMenu()}
                role="menuitem"
                className="flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-stone-700 dark:text-stone-300 hover:text-teal-700 hover:bg-teal-50 dark:hover:bg-stone-700 transition-colors"
              >
                <MapTrifold className="size-4" />
                {t("nav.map")}
              </Link>

              <Link
                href="/dashboard/cemetery-map"
                onClick={() => closeMenu()}
                role="menuitem"
                className="flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-stone-700 dark:text-stone-300 hover:text-teal-700 hover:bg-teal-50 dark:hover:bg-stone-700 transition-colors"
              >
                <Bank className="size-4" />
                {dashboardT("headerMenu.cemeteryMap")}
              </Link>

              <Link
                href="/dashboard/gallery"
                onClick={() => closeMenu()}
                role="menuitem"
                className="flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-stone-700 dark:text-stone-300 hover:text-teal-700 hover:bg-teal-50 dark:hover:bg-stone-700 transition-colors"
              >
                <Images weight="duotone" className="size-4" />
                {dashboardT("headerMenu.gallery")}
              </Link>

              <div className="mx-4 my-1 border-t border-stone-100 dark:border-stone-700 pt-1">
                <p className="px-1 pt-1 pb-0.5 text-[10px] font-bold uppercase tracking-widest text-stone-400 dark:text-stone-500">
                  {dashboardT("headerMenu.tools")}
                </p>
              </div>
              {/* Compact tools submenu — keeps the personal menu short */}
              <div className="px-3 py-1.5">
                <button
                  type="button"
                  onClick={() => setToolsOpen((v) => !v)}
                  role="menuitem"
                  aria-expanded={toolsOpen}
                  className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-sm font-medium text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-700 transition-colors"
                >
                  <Wrench weight="duotone" className="size-4" />
                  <span className="flex-1 text-left">{dashboardT("headerMenu.tools")}</span>
                  <CaretRight
                    weight="duotone"
                    className={`size-3.5 text-stone-400 transition-transform duration-200 ${toolsOpen ? "rotate-90" : ""}`}
                  />
                </button>
                <AnimatePresence initial={false}>
                  {toolsOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.18 }}
                      className="overflow-hidden"
                    >
                      <div className="mt-1 grid grid-cols-2 gap-1">
                        <Link
                          href="/dashboard/tuvi"
                          onClick={() => closeMenu()}
                          className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm font-medium text-stone-600 dark:text-stone-300 hover:text-teal-700 hover:bg-teal-50 dark:hover:bg-stone-700 transition-colors"
                        >
                          <StarFour weight="duotone" className="size-4" />
                          {dashboardT("headerMenu.astrology")}
                        </Link>
                        <Link
                          href="/dashboard/fengshui"
                          onClick={() => closeMenu()}
                          className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm font-medium text-stone-600 dark:text-stone-300 hover:text-teal-700 hover:bg-teal-50 dark:hover:bg-stone-700 transition-colors"
                        >
                          <Compass className="size-4" />
                          {dashboardT("headerMenu.fengShui")}
                        </Link>
                        <Link
                          href="/dashboard/calendar"
                          onClick={() => closeMenu()}
                          className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm font-medium text-stone-600 dark:text-stone-300 hover:text-teal-700 hover:bg-teal-50 dark:hover:bg-stone-700 transition-colors"
                        >
                          <CalendarDots weight="duotone" className="size-4" />
                          {dashboardT("headerMenu.calendar")}
                        </Link>
                        <Link
                          href="/dashboard/kinship"
                          onClick={() => closeMenu()}
                          className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm font-medium text-stone-600 dark:text-stone-300 hover:text-teal-700 hover:bg-teal-50 dark:hover:bg-stone-700 transition-colors"
                        >
                          <UsersThree weight="duotone" className="size-4" />
                          {dashboardT("headerMenu.kinship")}
                        </Link>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <div className="mx-4 my-1 border-t border-stone-100 dark:border-stone-700 pt-1">
                <p className="px-1 pt-1 pb-0.5 text-[10px] font-bold uppercase tracking-widest text-stone-400 dark:text-stone-500">
                  {t("nav.settings")}
                </p>
              </div>
              {isAdmin && (
                <Link
                  href="/dashboard/history"
                  onClick={() => closeMenu()}
                  role="menuitem"
                  className="flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-stone-700 dark:text-stone-300 hover:text-teal-700 hover:bg-teal-50 dark:hover:bg-stone-700 transition-colors"
                >
                  <ClockCounterClockwise weight="duotone" className="size-4" />
                  {t("nav.history")}
                </Link>
              )}

              {isAdmin && (
                <Link
                  href="/dashboard/settings"
                  onClick={() => closeMenu()}
                  role="menuitem"
                  className="flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-stone-700 dark:text-stone-300 hover:text-teal-700 hover:bg-teal-50 dark:hover:bg-stone-700 transition-colors"
                >
                  <Gear weight="duotone" className="size-4" />
                  {t("nav.settings")}
                </Link>
              )}

              <Link
                href="/dashboard/preferences"
                onClick={() => closeMenu()}
                role="menuitem"
                className="flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-stone-700 dark:text-stone-300 hover:text-teal-700 hover:bg-teal-50 dark:hover:bg-stone-700 transition-colors"
              >
                <GearSix weight="duotone" className="size-4" />
                {dashboardT("headerMenu.preferences")}
              </Link>

              <Link
                href="/about"
                onClick={() => closeMenu()}
                role="menuitem"
                className="flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-stone-700 dark:text-stone-300 hover:text-teal-700 hover:bg-teal-50 dark:hover:bg-stone-700 transition-colors"
              >
                <Info weight="duotone" className="size-4" />
                {t("nav.about")}
              </Link>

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
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
