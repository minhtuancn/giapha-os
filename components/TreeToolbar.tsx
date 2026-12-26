import {Printer, MagnifyingGlassPlus, MagnifyingGlassMinus} from "@phosphor-icons/react/ssr"
import { useTranslations } from "next-intl";
import BaseToolbar, { BaseToolbarProps } from "./BaseToolbar";

interface TreeToolbarProps extends BaseToolbarProps {
  scale: number;
  handleZoomIn: () => void;
  handleZoomOut: () => void;
  handleResetZoom: () => void;
}

export default function TreeToolbar({
  scale,
  handleZoomIn,
  handleZoomOut,
  handleResetZoom,
  ...baseProps
}: TreeToolbarProps) {
  const t = useTranslations("tree");
  return (
    <BaseToolbar {...baseProps}>
      {/* Zoom Controls */}
      <div className="flex items-center bg-white/80 dark:bg-stone-800/80 backdrop-blur-md shadow-sm border border-stone-200/60 dark:border-stone-700/60 rounded-full overflow-hidden transition-opacity h-10">
        <button
          onClick={handleZoomOut}
          className="px-3 h-full hover:bg-stone-100/50 text-stone-600 transition-colors disabled:opacity-50 dark:hover:bg-stone-700/50 dark:text-stone-300"
          title={t("toolbar.zoomOut")}
          aria-label={t("toolbar.zoomOut")}
          disabled={scale <= 0.3}
        >
          <MagnifyingGlassMinus weight="duotone" className="size-4" />
        </button>
        <button
          onClick={handleResetZoom}
          className="px-2 h-full hover:bg-stone-100/50 text-stone-600 transition-colors text-xs font-medium min-w-[50px] text-center border-x border-stone-200/50 dark:border-stone-700/50 dark:hover:bg-stone-700/50 dark:text-stone-300"
          title={t("toolbar.resetZoom")}
          aria-label={t("toolbar.resetZoom")}
        >
          {Math.round(scale * 100)}%
        </button>
        <button
          onClick={handleZoomIn}
          className="px-3 h-full hover:bg-stone-100/50 text-stone-600 transition-colors disabled:opacity-50 dark:hover:bg-stone-700/50 dark:text-stone-300"
          title={t("toolbar.zoomIn")}
          aria-label={t("toolbar.zoomIn")}
          disabled={scale >= 2}
        >
          <MagnifyingGlassPlus weight="duotone" className="size-4" />
        </button>
      </div>

      {/* Print Button */}
      <button
        onClick={() => window.print()}
        data-no-print
        className="flex items-center gap-2 px-4 h-10 rounded-full font-semibold text-sm shadow-sm border bg-white/80 dark:bg-stone-800/80 text-stone-600 border-stone-200/60 dark:border-stone-700/60 hover:bg-white dark:hover:bg-stone-700 hover:text-stone-900 dark:hover:text-stone-100 hover:shadow-md backdrop-blur-md transition-all dark:text-stone-300"
        title={t("toolbar.print")}
      >
        <Printer weight="duotone" className="size-4" />
        <span className="hidden sm:inline">{t("toolbar.printShort")}</span>
      </button>
    </BaseToolbar>
  );
}
