import type { DanhGia } from "@/lib/tuvi/tuoi";

const LOOK: Record<DanhGia, string> = {
  good: "bg-emerald-100 text-emerald-900 dark:bg-emerald-900/50 dark:text-emerald-100",
  neutral: "bg-stone-200 text-stone-900 dark:bg-stone-700 dark:text-stone-100",
  bad: "bg-rose-100 text-rose-900 dark:bg-rose-900/50 dark:text-rose-100",
};

export default function Rate({ rate, children }: { rate: DanhGia; children: string }) {
  return <span className={`shrink-0 rounded-full px-3 py-1 font-sans text-sm font-semibold ${LOOK[rate]}`}>{children}</span>;
}
