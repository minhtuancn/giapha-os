"use client";

import { motion } from "framer-motion";
import { CircleDashed, CubeTransparent, List, TreeStructure, Graph } from "@phosphor-icons/react"
import { useTranslations } from "next-intl";
import { useDashboard } from "./DashboardContext";

export type ViewMode = "list" | "tree" | "mindmap" | "bubble" | "3d";

export default function ViewToggle() {
  const { view: currentView, setView } = useDashboard();
  const t = useTranslations("viewToggle");

  const tabs = [
    {
      id: "list",
      label: t("list"),
      icon: <List weight="duotone" className="size-5 md:size-4" />,
    },
    {
      id: "tree",
      label: t("tree"),
      icon: <Graph weight="duotone" className="size-5 md:size-4" />,
    },
    {
      id: "mindmap",
      label: t("mindmap"),
      icon: <TreeStructure weight="duotone" className="size-5 md:size-4" />,
    },
    {
      id: "bubble",
      label: t("bubble"),
      icon: <CircleDashed weight="duotone" className="size-5 md:size-4" />,
    },
    {
      id: "3d",
      label: t("tree3d"),
      icon: <CubeTransparent weight="duotone" className="size-5 md:size-4" />,
    },
  ] as const;

  return (
    <div role="group" aria-label={t("label")} className="grid w-full grid-cols-5 bg-stone-200/50 dark:bg-stone-700/50 p-1 rounded-2xl shadow-inner md:flex md:w-fit md:rounded-full md:p-1.5 relative border border-stone-200/60 dark:border-stone-700/60 backdrop-blur-sm z-10">
      {tabs.map((tab) => {
        const isActive = currentView === tab.id;
        return (
          <button
            key={tab.id}
            aria-label={tab.label}
            aria-pressed={isActive}
            onClick={() => setView(tab.id as ViewMode)}
            className={`relative min-h-11 min-w-11 px-1 py-1.5 text-xs font-semibold rounded-xl transition-colors duration-300 ease-in-out z-10 flex flex-col items-center justify-center gap-0.5 md:flex-row md:gap-2 md:rounded-full md:px-4 md:text-sm lg:px-5 ${
              isActive
                ? "text-stone-900 dark:text-stone-100"
                : "text-stone-600 dark:text-stone-300 hover:text-stone-800 dark:hover:text-stone-100"
            }`}
          >
            {isActive && (
              <motion.div
                layoutId="activeTab"
                className="absolute inset-0 bg-white dark:bg-stone-800 rounded-xl md:rounded-full shadow-sm border border-stone-200/60 dark:border-stone-700/60 z-[-1]"
                transition={{ type: "spring", stiffness: 450, damping: 30 }}
              />
            )}
            <span
              className={`transition-colors duration-300 ${isActive ? "text-teal-700 dark:text-teal-300" : "text-stone-400"}`}
            >
              {tab.icon}
            </span>
            <span className="text-center leading-tight">{tab.label}</span>
          </button>
        );
      })}
    </div>
  );
}
