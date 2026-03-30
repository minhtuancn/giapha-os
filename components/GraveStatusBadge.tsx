import type { BurialType, GraveStatus, RemainsStatus } from "@/types";

const GRAVE_STATUS_CONFIG: Record<GraveStatus, { label: string; className: string }> = {
  no_grave:     { label: "Chưa có mộ",  className: "bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800" },
  has_grave:    { label: "Đã xây mộ",   className: "bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-300 border-green-200 dark:border-green-800" },
  grave_moved:  { label: "Đã cải táng", className: "bg-orange-100 dark:bg-orange-900/40 text-orange-700 dark:text-orange-300 border-orange-200 dark:border-orange-800" },
  cremated_urn: { label: "Tro cốt",     className: "bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800" },
  unknown:      { label: "Chưa rõ",     className: "bg-stone-100 dark:bg-stone-700 text-stone-500 dark:text-stone-400 border-stone-200 dark:border-stone-700" },
};

const BURIAL_TYPE_CONFIG: Record<BurialType, { label: string; className: string }> = {
  burial:        { label: "Địa táng",        className: "bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800" },
  cremation:     { label: "Hỏa táng",        className: "bg-orange-100 dark:bg-orange-900/40 text-orange-700 dark:text-orange-300 border-orange-200 dark:border-orange-800" },
  cremation_urn: { label: "Hỏa táng (bình)", className: "bg-orange-100 dark:bg-orange-900/40 text-orange-700 dark:text-orange-300 border-orange-200 dark:border-orange-800" },
  sea_burial:    { label: "Thủy táng",       className: "bg-sky-100 dark:bg-sky-900/40 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800" },
  other:         { label: "Khác",            className: "bg-stone-100 dark:bg-stone-700 text-stone-500 dark:text-stone-400 border-stone-200 dark:border-stone-700" },
};

const REMAINS_STATUS_CONFIG: Record<RemainsStatus, { label: string; className: string }> = {
  in_ground:       { label: "Còn trong đất", className: "bg-stone-100 dark:bg-stone-700 text-stone-600 dark:text-stone-300 border-stone-200 dark:border-stone-700" },
  exhumed:         { label: "Đã bốc mộ",     className: "bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800" },
  cremated_ashes:  { label: "Tro cốt",       className: "bg-orange-100 dark:bg-orange-900/40 text-orange-700 dark:text-orange-300 border-orange-200 dark:border-orange-800" },
  urn_home:        { label: "Bình tại nhà",  className: "bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800" },
  unknown:         { label: "Chưa rõ",       className: "bg-stone-100 dark:bg-stone-700 text-stone-500 dark:text-stone-400 border-stone-200 dark:border-stone-700" },
};

const baseCls = "inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border";

export function GraveStatusBadge({ status }: { status: GraveStatus }) {
  const cfg = GRAVE_STATUS_CONFIG[status] ?? GRAVE_STATUS_CONFIG.unknown;
  return <span className={`${baseCls} ${cfg.className}`}>{cfg.label}</span>;
}

export function BurialTypeBadge({ type }: { type: BurialType }) {
  const cfg = BURIAL_TYPE_CONFIG[type] ?? BURIAL_TYPE_CONFIG.other;
  return <span className={`${baseCls} ${cfg.className}`}>{cfg.label}</span>;
}

export function RemainsStatusBadge({ status }: { status: RemainsStatus }) {
  const cfg = REMAINS_STATUS_CONFIG[status] ?? REMAINS_STATUS_CONFIG.unknown;
  return <span className={`${baseCls} ${cfg.className}`}>{cfg.label}</span>;
}
