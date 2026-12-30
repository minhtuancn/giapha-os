"use client";

import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { muteNotices } from "@/app/actions/notices";
import { GROUP_NAMES, type NoticeGroup } from "@/utils/notices";

/** Which kinds of news somebody wants. Saved with every tick. */
export default function NoticeChoices({ muted: before }: { muted: NoticeGroup[] }) {
  const t = useTranslations("notifications");
  const [muted, setMuted] = useState(before);
  const [failed, setFailed] = useState(false);
  const [saving, startSaving] = useTransition();

  const choose = (group: NoticeGroup, wanted: boolean) => {
    const next = wanted ? muted.filter((name) => name !== group) : [...muted, group];
    const last = muted;
    setMuted(next);
    startSaving(async () => {
      const saved = await muteNotices(next).catch(() => false);
      setFailed(!saved);
      if (!saved) setMuted(last);
    });
  };

  return (
    <div className="divide-y divide-stone-100 dark:divide-stone-700">
      {GROUP_NAMES.map((group) => (
        <label key={group} className="flex min-h-14 cursor-pointer items-center gap-3 py-2">
          <input type="checkbox" checked={!muted.includes(group)} disabled={saving} onChange={(event) => choose(group, event.target.checked)} className="size-5 shrink-0 accent-teal-700" />
          <span>
            <span className="block text-base font-medium text-stone-900 dark:text-stone-100">{t(`group.${group}`)}</span>
            <span className="block text-sm text-stone-600 dark:text-stone-300">{t(`groupHint.${group}`)}</span>
          </span>
        </label>
      ))}
      {failed && <p role="alert" className="py-2 text-base text-rose-700 dark:text-rose-300">{t("genericError")}</p>}
    </div>
  );
}
