"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Funnel, Printer } from "@phosphor-icons/react"
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useDashboard } from "./DashboardContext";
import ExportButton from "./ExportButton";
import { activeFilters, GenerationFields, PeopleFields } from "./tree/TreeFilterFields";
import type { TreeFilters } from "./tree/useTreeFilters";

interface BaseToolbarProps {
  filters: TreeFilters;
  canExport?: boolean;
  /** Names can also be written from top to bottom in this view. */
  verticalNames?: boolean;
  /** Takes the picture of a 3D scene, which has no page to print or to turn into a drawing. */
  scene?: () => Promise<Blob>;
  children?: React.ReactNode;
}

export default function BaseToolbar({ filters, canExport = true, verticalNames = false, scene, children }: BaseToolbarProps) {
  const t = useTranslations("tree");
  const { showAvatar, setShowAvatar, verticalName, setVerticalName } = useDashboard();
  const [showFilters, setShowFilters] = useState(false);
  const filtersRef = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    // defer state init to avoid hydration mismatch checks with strict mode
    const timer = setTimeout(() => setMounted(true), 0);

    const handleClickOutside = (event: MouseEvent) => {
      if (
        filtersRef.current &&
        !filtersRef.current.contains(event.target as Node)
      ) {
        setShowFilters(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const active = activeFilters(filters);

  if (!mounted) return null;

  const portalNode =
    typeof document !== "undefined"
      ? document.getElementById("tree-toolbar-portal")
      : null;
  if (!portalNode) return null;

  return createPortal(
    <div
      className="flex flex-wrap justify-center items-center gap-2 max-w-full" 
      ref={filtersRef}
    >
      {/* Custom Controls (Zoom or Expand/Collapse) */}
      {children}

      {/* Filters */}
      <div className="relative">
        <button
          aria-expanded={showFilters}
          onClick={() => setShowFilters(!showFilters)}
          className={`flex items-center gap-2 px-4 h-11 rounded-full font-semibold text-sm shadow-sm border transition-all duration-300 ${
            showFilters
              ? "bg-teal-100/90 text-teal-800 border-teal-200 dark:bg-teal-900/40 dark:text-teal-300 dark:border-teal-800"
              : "bg-white/80 dark:bg-stone-800/80 text-stone-600 dark:text-stone-300 border-stone-200/60 dark:border-stone-700 hover:bg-white dark:hover:bg-stone-700 hover:text-stone-900 dark:hover:text-stone-100 hover:shadow-md backdrop-blur-md"
          }`}
        >
          <Funnel weight="duotone" className="size-4" />
          {t("toolbar.display")}
          {active > 0 && (
            <span className="flex size-5 items-center justify-center rounded-full bg-teal-700 text-xs text-white">{active}</span>
          )}
        </button>

        <AnimatePresence>
          {showFilters && (
            <motion.div
              initial={{ opacity: 0, y: 10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.95 }}
              transition={{ duration: 0.15, ease: "easeOut" }}
              className="absolute top-full left-0 sm:left-auto sm:right-0 mt-2 w-[min(16rem,calc(100vw-2rem))] max-h-[min(70dvh,32rem)] overflow-y-auto overscroll-contain bg-white dark:bg-stone-800 shadow-xl border border-stone-200/60 dark:border-stone-700 rounded-2xl p-4 flex flex-col gap-3 z-50"
            >
              <GenerationFields filters={filters} />

              {!scene && (
                <>
              <div className="h-px w-full bg-stone-100 dark:bg-stone-700" />
              <div className="text-xs font-bold text-stone-500 dark:text-stone-400 uppercase tracking-wider mb-1">
                {t("toolbar.displayOptions")}
              </div>
              <label className="flex items-center gap-2 text-sm text-stone-600 cursor-pointer hover:text-stone-900 transition-colors select-none dark:text-stone-300 dark:hover:text-stone-100">
                <input
                  type="checkbox"
                  checked={!showAvatar}
                  onChange={(e) => setShowAvatar(!e.target.checked)}
                  className="rounded text-teal-600 focus:ring-teal-500 cursor-pointer size-4 dark:text-teal-400"
                />
                {t("toolbar.minimal")}
              </label>
              {verticalNames && (
              <label className="flex items-center gap-2 text-sm text-stone-600 cursor-pointer hover:text-stone-900 transition-colors select-none dark:text-stone-300 dark:hover:text-stone-100">
                <input
                  type="checkbox"
                  checked={verticalName}
                  onChange={(e) => setVerticalName(e.target.checked)}
                  className="rounded text-teal-600 focus:ring-teal-500 cursor-pointer size-4 dark:text-teal-400"
                />
                {t("toolbar.verticalName")}
              </label>
              )}

                </>
              )}
              <PeopleFields filters={filters} />
              {!scene && (
                <>
              <div className="h-px w-full bg-stone-100 dark:bg-stone-700" />
              <button
                type="button"
                onClick={() => {
                  setShowFilters(false);
                  // The panel must be gone before the page is drawn on paper.
                  setTimeout(() => window.print(), 300);
                }}
                className="flex min-h-11 items-center gap-2 text-sm font-medium text-stone-700 hover:text-teal-700 dark:text-stone-200 dark:hover:text-teal-300"
              >
                <Printer weight="duotone" className="size-5" /> {t("toolbar.print")}
              </button>
                </>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Export Button — needs an account, but no edit rights */}
      {canExport && <ExportButton scene={scene} />}
    </div>,
    portalNode,
  );
}
