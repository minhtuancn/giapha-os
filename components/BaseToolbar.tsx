"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Funnel, X } from "@phosphor-icons/react"
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useDashboard } from "./DashboardContext";
import ExportButton from "./ExportButton";

export interface BaseToolbarProps {
  hideRes: boolean;
  setHideRes: (val: boolean) => void;
  hideDau: boolean;
  setHideDau: (val: boolean) => void;
  hideMales: boolean;
  setHideMales: (val: boolean) => void;
  hideFemales: boolean;
  setHideFemales: (val: boolean) => void;
  genFrom?: number | null;
  setGenFrom?: (val: number | null) => void;
  genTo?: number | null;
  setGenTo?: (val: number | null) => void;
  canEdit?: boolean;
  canExport?: boolean;
  children?: React.ReactNode;
}

export default function BaseToolbar({
  hideRes,
  setHideRes,
  hideDau,
  setHideDau,
  hideMales,
  setHideMales,
  hideFemales,
  setHideFemales,
  genFrom,
  setGenFrom,
  genTo,
  setGenTo,
  canExport = true,
  children,
}: BaseToolbarProps) {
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
      {/* Generation Range Filter — chỉ hiển thị khi parent truyền setGenFrom/setGenTo */}
      {setGenFrom && setGenTo && (
        <div className="flex items-center gap-1.5 bg-white/80 dark:bg-stone-800/80 backdrop-blur-md shadow-sm border border-stone-200/60 dark:border-stone-700/60 rounded-full px-3 h-10">
          <span className="text-xs font-semibold text-stone-500 dark:text-stone-400 whitespace-nowrap">
            {t("toolbar.generationRange")}
          </span>
          <input
            type="number"
            min={1}
            value={genFrom ?? ""}
            onChange={(e) =>
              setGenFrom(e.target.value === "" ? null : Math.max(1, parseInt(e.target.value, 10) || 1))
            }
            aria-label={t("toolbar.genFrom")}
            placeholder="1"
            className="w-14 bg-transparent text-sm font-medium text-stone-700 dark:text-stone-200 border-b border-stone-300 dark:border-stone-600 focus:outline-none focus:border-teal-500 text-center"
          />
          <span className="text-stone-400">–</span>
          <input
            type="number"
            min={1}
            value={genTo ?? ""}
            onChange={(e) =>
              setGenTo(e.target.value === "" ? null : Math.max(1, parseInt(e.target.value, 10) || 1))
            }
            aria-label={t("toolbar.genTo")}
            placeholder="∞"
            className="w-14 bg-transparent text-sm font-medium text-stone-700 dark:text-stone-200 border-b border-stone-300 dark:border-stone-600 focus:outline-none focus:border-teal-500 text-center"
          />
          {(genFrom != null || genTo != null) && (
            <button
              onClick={() => {
                setGenFrom(null);
                setGenTo(null);
              }}
              aria-label={t("toolbar.resetGen")}
              className="flex items-center justify-center size-5 rounded-full text-stone-400 hover:text-teal-600 hover:bg-teal-50 transition-colors dark:hover:text-teal-400 dark:hover:bg-teal-900/30"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Custom Controls (Zoom or Expand/Collapse) */}
      {children}

      {/* Filters */}
      <div className="relative">
        <button
          onClick={() => setShowFilters(!showFilters)}
          className={`flex items-center gap-2 px-4 h-10 rounded-full font-semibold text-sm shadow-sm border transition-all duration-300 ${
            showFilters
              ? "bg-teal-100/90 text-teal-800 border-teal-200 dark:bg-teal-900/40 dark:text-teal-300 dark:border-teal-800"
              : "bg-white/80 dark:bg-stone-800/80 text-stone-600 dark:text-stone-300 border-stone-200/60 dark:border-stone-700 hover:bg-white dark:hover:bg-stone-700 hover:text-stone-900 dark:hover:text-stone-100 hover:shadow-md backdrop-blur-md"
          }`}
        >
          <Funnel weight="duotone" className="size-4" />
          <span className="hidden sm:inline">{t("toolbar.display")}</span>
        </button>

        <AnimatePresence>
          {showFilters && (
            <motion.div
              initial={{ opacity: 0, y: 10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.95 }}
              transition={{ duration: 0.15, ease: "easeOut" }}
              className="absolute top-full right-0 mt-2 w-48 bg-white/95 dark:bg-stone-800/95 backdrop-blur-xl shadow-xl border border-stone-200/60 dark:border-stone-700 rounded-2xl p-4 flex flex-col gap-3 z-50"
            >
              <div className="text-xs font-bold text-stone-400 uppercase tracking-wider mb-1">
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
              <label className="flex items-center gap-2 text-sm text-stone-600 cursor-pointer hover:text-stone-900 transition-colors select-none dark:text-stone-300 dark:hover:text-stone-100">
                <input
                  type="checkbox"
                  checked={verticalName}
                  onChange={(e) => setVerticalName(e.target.checked)}
                  className="rounded text-teal-600 focus:ring-teal-500 cursor-pointer size-4 dark:text-teal-400"
                />
                {t("toolbar.verticalName")}
              </label>

              <div className="h-px w-full bg-stone-100 my-1 font-bold text-stone-400 uppercase tracking-wider flex items-center gap-2 dark:bg-stone-700"></div>
              <div className="text-xs font-bold text-stone-400 uppercase tracking-wider mb-1">
                {t("toolbar.dataFilters")}
              </div>
              <label className="flex items-center gap-2 text-sm text-stone-600 cursor-pointer hover:text-stone-900 transition-colors select-none dark:text-stone-300 dark:hover:text-stone-100">
                <input
                  type="checkbox"
                  checked={hideRes}
                  onChange={(e) => setHideRes(e.target.checked)}
                  className="rounded text-teal-600 focus:ring-teal-500 cursor-pointer size-4 dark:text-teal-400"
                />
                {t("toolbar.hideInLawMale")}
              </label>
              <label className="flex items-center gap-2 text-sm text-stone-600 cursor-pointer hover:text-stone-900 transition-colors select-none dark:text-stone-300 dark:hover:text-stone-100">
                <input
                  type="checkbox"
                  checked={hideDau}
                  onChange={(e) => setHideDau(e.target.checked)}
                  className="rounded text-teal-600 focus:ring-teal-500 cursor-pointer size-4 dark:text-teal-400"
                />
                {t("toolbar.hideInLawFemale")}
              </label>
              <label className="flex items-center gap-2 text-sm text-stone-600 cursor-pointer hover:text-stone-900 transition-colors select-none dark:text-stone-300 dark:hover:text-stone-100">
                <input
                  type="checkbox"
                  checked={hideMales}
                  onChange={(e) => setHideMales(e.target.checked)}
                  className="rounded text-teal-600 focus:ring-teal-500 cursor-pointer size-4 dark:text-teal-400"
                />
                {t("toolbar.hideMale")}
              </label>
              <label className="flex items-center gap-2 text-sm text-stone-600 cursor-pointer hover:text-stone-900 transition-colors select-none dark:text-stone-300 dark:hover:text-stone-100">
                <input
                  type="checkbox"
                  checked={hideFemales}
                  onChange={(e) => {
                    const hide = e.target.checked;
                    setHideFemales(hide);
                    if (hide) {
                      setHideDau(true);
                      setHideRes(true);
                    } else {
                      setHideDau(false);
                      setHideRes(false);
                    }
                  }}
                  className="rounded text-teal-600 focus:ring-teal-500 cursor-pointer size-4 dark:text-teal-400"
                />
                {t("toolbar.hideFemale")}
              </label>
              {hideFemales && (
                <p className="text-xs text-stone-400 ml-6 -mt-1">
                  {t("toolbar.maleOnlyHint")}
                </p>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Export Button — needs an account, but no edit rights */}
      {canExport && <ExportButton />}
    </div>,
    portalNode,
  );
}
