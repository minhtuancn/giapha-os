import {ArrowsDownUp} from "@phosphor-icons/react/ssr"
import { useTranslations } from "next-intl";
import BaseToolbar, { BaseToolbarProps } from "./BaseToolbar";

interface MindmapToolbarProps extends BaseToolbarProps {
  setExpandSignal: (val: { type: "expand" | "collapse"; ts: number }) => void;
}

export default function MindmapToolbar({
  setExpandSignal,
  ...baseProps
}: MindmapToolbarProps) {
  const t = useTranslations("tree");
  return (
    <BaseToolbar {...baseProps}>
      {/* Expand/Collapse Controls */}
      <div className="flex items-center bg-white/80 dark:bg-stone-800/80 backdrop-blur-md shadow-sm border border-stone-200/60 dark:border-stone-700/60 rounded-full overflow-hidden transition-opacity h-10">
        <button
          onClick={() => setExpandSignal({ type: "collapse", ts: Date.now() })}
          className="px-3 md:px-4 h-full flex items-center gap-1.5 hover:bg-stone-100/50 text-stone-600 transition-colors font-medium dark:hover:bg-stone-700/50 dark:text-stone-300"
          title={t("toolbar.collapseAll")}
        >
          <ArrowsDownUp weight="duotone" className="size-4" />
          <span className="hidden sm:inline text-xs sm:text-sm">{t("toolbar.collapse")}</span>
        </button>
        <button
          onClick={() => setExpandSignal({ type: "expand", ts: Date.now() })}
          className="px-3 md:px-4 h-full flex items-center gap-1.5 hover:bg-stone-100/50 text-stone-600 transition-colors font-medium border-r border-stone-200/50 dark:border-stone-700/50 dark:hover:bg-stone-700/50 dark:text-stone-300"
          title={t("toolbar.expandAll")}
        >
          <ArrowsDownUp weight="duotone" className="size-4" />
          <span className="hidden sm:inline text-xs sm:text-sm">{t("toolbar.expand")}</span>
        </button>
      </div>
    </BaseToolbar>
  );
}
