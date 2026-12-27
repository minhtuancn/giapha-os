import type { BurialType, GraveStatus, RemainsStatus } from "@/types";
import { useTranslations } from "next-intl";

const GRAVE_STATUS_CONFIG: Record<GraveStatus, { labelKey: string; className: string }> = {
  no_grave:     { labelKey: "status.noGrave", className: "bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800" },
  has_grave:    { labelKey: "status.hasGrave", className: "bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-300 border-green-200 dark:border-green-800" },
  grave_moved:  { labelKey: "status.graveMoved", className: "bg-orange-100 dark:bg-orange-900/40 text-orange-700 dark:text-orange-300 border-orange-200 dark:border-orange-800" },
  cremated_urn: { labelKey: "status.crematedUrn", className: "bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800" },
  unknown:      { labelKey: "status.unknown", className: "bg-stone-100 dark:bg-stone-700 text-stone-500 dark:text-stone-400 border-stone-200 dark:border-stone-700" },
};

const BURIAL_TYPE_CONFIG: Record<BurialType, { labelKey: string; className: string }> = {
  burial:        { labelKey: "burialType.burial", className: "bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800" },
  cremation:     { labelKey: "burialType.cremation", className: "bg-orange-100 dark:bg-orange-900/40 text-orange-700 dark:text-orange-300 border-orange-200 dark:border-orange-800" },
  cremation_urn: { labelKey: "burialType.cremationUrn", className: "bg-orange-100 dark:bg-orange-900/40 text-orange-700 dark:text-orange-300 border-orange-200 dark:border-orange-800" },
  sea_burial:    { labelKey: "burialType.seaBurial", className: "bg-sky-100 dark:bg-sky-900/40 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800" },
  other:         { labelKey: "burialType.other", className: "bg-stone-100 dark:bg-stone-700 text-stone-500 dark:text-stone-400 border-stone-200 dark:border-stone-700" },
};

const REMAINS_STATUS_CONFIG: Record<RemainsStatus, { labelKey: string; className: string }> = {
  in_ground:       { labelKey: "remainsStatus.inGround", className: "bg-stone-100 dark:bg-stone-700 text-stone-600 dark:text-stone-300 border-stone-200 dark:border-stone-700" },
  exhumed:         { labelKey: "remainsStatus.exhumed", className: "bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800" },
  cremated_ashes:  { labelKey: "remainsStatus.crematedAshes", className: "bg-orange-100 dark:bg-orange-900/40 text-orange-700 dark:text-orange-300 border-orange-200 dark:border-orange-800" },
  urn_home:        { labelKey: "remainsStatus.urnHome", className: "bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800" },
  unknown:         { labelKey: "remainsStatus.unknown", className: "bg-stone-100 dark:bg-stone-700 text-stone-500 dark:text-stone-400 border-stone-200 dark:border-stone-700" },
};

const baseCls = "inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border";

export function GraveStatusBadge({ status }: { status: GraveStatus }) {
  const t = useTranslations("graves");
  const cfg = GRAVE_STATUS_CONFIG[status] ?? GRAVE_STATUS_CONFIG.unknown;
  return <span className={`${baseCls} ${cfg.className}`}>{t(cfg.labelKey)}</span>;
}

export function BurialTypeBadge({ type }: { type: BurialType }) {
  const t = useTranslations("graves");
  const cfg = BURIAL_TYPE_CONFIG[type] ?? BURIAL_TYPE_CONFIG.other;
  return <span className={`${baseCls} ${cfg.className}`}>{t(cfg.labelKey)}</span>;
}

export function RemainsStatusBadge({ status }: { status: RemainsStatus }) {
  const t = useTranslations("graves");
  const cfg = REMAINS_STATUS_CONFIG[status] ?? REMAINS_STATUS_CONFIG.unknown;
  return <span className={`${baseCls} ${cfg.className}`}>{t(cfg.labelKey)}</span>;
}
