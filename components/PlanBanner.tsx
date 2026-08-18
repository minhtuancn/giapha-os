"use client";

import UpgradeProButton from "@/components/UpgradeProButton";
import { Crown, UsersThree } from "@phosphor-icons/react";

interface PlanBannerProps {
  tier: "free" | "pro";
  memberCount: number;
  memberMax: number;
  familyId?: string;
  className?: string;
}

/**
 * PlanBanner — shows the family's plan status with an upgrade CTA.
 * Renders nothing on Pro. Used on the family dashboard so the
 * upgrade path is visible exactly where members are managed.
 */
export default function PlanBanner({
  tier,
  memberCount,
  memberMax,
  familyId,
  className = "",
}: PlanBannerProps) {
  if (tier === "pro") return null;

  const atLimit = memberCount >= memberMax;

  return (
    <div className={`flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-4 rounded-2xl border border-amber-200 dark:border-amber-700/50 bg-gradient-to-r from-amber-50 to-teal-50 dark:from-amber-900/20 dark:to-teal-900/20 ${className}`}>
      <div className="flex items-center gap-3">
        <div className="p-2 rounded-xl bg-amber-100 dark:bg-amber-800/40 text-amber-700 dark:text-amber-300 shrink-0">
          <Crown weight="duotone" className="size-5" />
        </div>
        <div>
          <p className="font-semibold text-sm text-stone-800 dark:text-stone-100">
            Gói miễn phí
          </p>
          <p className="text-xs text-stone-500 dark:text-stone-400 flex items-center gap-1">
            <UsersThree weight="duotone" className="size-3.5" />
            {atLimit
              ? `Đã đạt giới hạn ${memberCount}/${memberMax} thành viên — nâng cấp Pro để thêm không giới hạn`
              : `${memberCount}/${memberMax} thành viên — gói Pro không giới hạn thành viên + xuất PDF, thư viện ảnh, AI chat`}
          </p>
        </div>
      </div>
      <UpgradeProButton familyId={familyId} compact className="bg-amber-500 hover:bg-amber-600 text-white" />
    </div>
  );
}
