"use client";

import type { Icon } from "@phosphor-icons/react";
import { Bell, CalendarHeart, ChatCircleText, ClipboardText, FlowerLotus, Broom, Receipt, UserPlus } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import TimeAgo from "@/components/social/TimeAgo";
import { groupOf, type Notice, type NoticeGroup, noticeText } from "@/utils/notices";

const ICONS: Record<NoticeGroup, Icon> = { days: CalendarHeart, posts: ChatCircleText, records: ClipboardText, people: UserPlus, cemeteries: FlowerLotus, care: Broom, payments: Receipt };

/** One piece of news, in the language of its reader. */
export default function NoticeRow({ notice, onOpen }: { notice: Notice; onOpen: () => void }) {
  const t = useTranslations("notifications");
  const { title, body } = noticeText(t as Parameters<typeof noticeText>[0], notice);
  const group = groupOf(notice.type);
  const Mark = group ? ICONS[group] : Bell;
  const shown = (
    <>
      <Mark weight="duotone" className="mt-0.5 size-6 shrink-0 text-teal-700 dark:text-teal-400" aria-hidden="true" />
      <span className="min-w-0 flex-1">
        <span className={`block text-base text-stone-900 dark:text-stone-100 ${notice.is_read ? "" : "font-semibold"}`}>{title}</span>
        {body && <span className="mt-0.5 line-clamp-3 block text-sm text-stone-600 dark:text-stone-300">{body}</span>}
        <span className="mt-0.5 block text-sm text-stone-500 dark:text-stone-400">
          <TimeAgo time={notice.created_at} />
        </span>
      </span>
      {!notice.is_read && (
        <span className="mt-2 size-2.5 shrink-0 rounded-full bg-rose-600">
          <span className="sr-only">{t("unread")}</span>
        </span>
      )}
    </>
  );
  const look = "flex min-h-14 w-full items-start gap-3 px-4 py-3 text-left hover:bg-stone-50 dark:hover:bg-stone-700/40";
  return notice.link ? (
    <Link href={notice.link} onClick={onOpen} className={look}>{shown}</Link>
  ) : (
    <button type="button" onClick={onOpen} className={look}>{shown}</button>
  );
}
