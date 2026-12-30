"use client";

import { Bell, Checks } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import NoticeRow from "@/components/notices/NoticeRow";
import { useNotices } from "@/components/notices/useNotices";

/** The newest notifications under a bell, with the number of unread ones. */
export default function NotificationBell() {
  const t = useTranslations("notifications");
  const [open, setOpen] = useState(false);
  const { notices, unread, failed, read, readAll } = useNotices({ query: "limit=10", every: 60_000 });
  const boxRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const outside = (event: MouseEvent) => {
      if (!boxRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      triggerRef.current?.focus();
    };
    document.addEventListener("mousedown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("mousedown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  return (
    <div ref={boxRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((shown) => !shown)}
        className="relative inline-flex size-11 items-center justify-center rounded-xl text-stone-600 transition-colors hover:bg-stone-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 dark:text-stone-300 dark:hover:bg-stone-800"
        aria-label={unread ? t("titleUnread", { count: unread }) : t("title")}
        aria-expanded={open}
      >
        <Bell weight="duotone" className="size-6" aria-hidden="true" />
        {unread > 0 && (
          <span aria-hidden="true" className="absolute right-0.5 top-0.5 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-rose-600 px-1 text-xs font-bold text-white">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>
      {open && (
        <div role="dialog" aria-label={t("title")} className="fixed inset-x-2 top-16 z-50 flex max-h-[min(34rem,calc(100dvh-9rem))] flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-96 dark:border-stone-700 dark:bg-stone-800">
          <div className="flex min-h-12 items-center justify-between gap-2 border-b border-stone-100 px-4 dark:border-stone-700">
            <p className="font-serif text-lg font-bold text-stone-900 dark:text-stone-100">{t("title")}</p>
            {unread > 0 && (
              <button type="button" onClick={() => void readAll()} className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-teal-700 hover:underline dark:text-teal-300">
                <Checks weight="bold" className="size-4" aria-hidden="true" />
                {t("markAllRead")}
              </button>
            )}
          </div>
          <div className="flex-1 divide-y divide-stone-100 overflow-y-auto dark:divide-stone-700">
            {!notices ? (
              <p className="px-4 py-8 text-center text-base text-stone-600 dark:text-stone-300">{t(failed ? "loadFailed" : "loading")}</p>
            ) : notices.length === 0 ? (
              <p className="px-4 py-8 text-center text-base text-stone-600 dark:text-stone-300">{t("empty")}</p>
            ) : (
              notices.map((notice) => (
                <NoticeRow
                  key={notice.id}
                  notice={notice}
                  onOpen={() => {
                    setOpen(false);
                    if (!notice.is_read) void read(notice.id);
                  }}
                />
              ))
            )}
          </div>
          <Link href="/dashboard/notifications" onClick={() => setOpen(false)} className="flex min-h-12 items-center justify-center border-t border-stone-100 text-base font-semibold text-teal-700 hover:bg-stone-50 dark:border-stone-700 dark:text-teal-300 dark:hover:bg-stone-700/40">
            {t("seeAll")}
          </Link>
        </div>
      )}
    </div>
  );
}
