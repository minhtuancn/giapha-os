"use client";

import { useLoad } from "@/hooks/useLoad";
import { customFetch } from "@/utils/api/fetch";
import { AnimatePresence, motion } from "framer-motion";
import { Bell, CheckCircle } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

interface AppNotification {
  id: string;
  title: string;
  body?: string | null;
  type?: string;
  link?: string | null;
  is_read: boolean;
  created_at: string;
}

/**
 * NotificationBell — in-app notification center dropdown with unread badge.
 * Polls every 60s; marks items read on open of the link.
 */
export default function NotificationBell() {
  const t = useTranslations("notifications");
  const titleOf = ({ type, title }: AppNotification) =>
    type === "cemetery_waiting" || type === "cemetery_approved" || type === "cemetery_rejected" ? t(`told.${type}`) : title;
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<AppNotification[]>([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);
  const panelRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const load = useCallback(async () => {
    try {
      const res = await customFetch("/api/v1/notifications?limit=10", { credentials: "include" });
      if (res.ok) {
        const data = (await res.json()) as { notifications: AppNotification[]; unreadCount: number };
        setItems(data.notifications ?? []);
        setUnread(data.unreadCount ?? 0);
      }
    } catch {
      // Non-fatal.
    } finally {
      setLoading(false);
    }
  }, []);

  useLoad(load);
  useEffect(() => {
    const id = window.setInterval(() => void load(), 60_000);
    return () => window.clearInterval(id);
  }, [load]);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(event.target as Node) && !triggerRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  const markAllRead = async () => {
    try {
      await customFetch("/api/v1/notifications", {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ all: true }),
      });
      setUnread(0);
      setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
    } catch {
      // Non-fatal.
    }
  };

  const markOneRead = async (id: string) => {
    try {
      await customFetch("/api/v1/notifications", {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      setUnread((u) => Math.max(0, u - 1));
      setItems((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
    } catch {
      // Non-fatal.
    }
  };

  const timeAgo = (iso: string) => {
    // eslint-disable-next-line react-hooks/purity -- "5 minutes ago" is relative to now
    const diff = Date.now() - new Date(iso).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return t("justNow");
    if (mins < 60) return t("minutesAgo", { count: mins });
    const hours = Math.floor(mins / 60);
    if (hours < 24) return t("hoursAgo", { count: hours });
    const days = Math.floor(hours / 24);
    return t("daysAgo", { count: days });
  };

  return (
    <div className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="relative inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-stone-600 transition-colors hover:bg-stone-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 dark:text-stone-300 dark:hover:bg-stone-800"
        aria-label={t("title")}
        aria-expanded={open}
      >
        <Bell weight="duotone" className="size-5" />
        {unread > 0 && (
          <span className="absolute top-1 right-1 inline-flex min-w-[18px] h-[18px] items-center justify-center rounded-full bg-rose-600 text-xs font-bold text-white px-1">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            ref={panelRef}
            initial={{ opacity: 0, y: 8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.97 }}
            transition={{ duration: 0.15 }}
            className="absolute right-0 mt-2 w-80 max-h-[min(28rem,calc(100vh-6rem))] overflow-y-auto bg-white dark:bg-stone-800 rounded-2xl shadow-xl border border-stone-200/60 dark:border-stone-700 py-2 z-50"
            role="dialog"
            aria-label={t("title")}
          >
            <div className="flex items-center justify-between px-4 py-2 border-b border-stone-100 dark:border-stone-700">
              <p className="text-sm font-semibold text-stone-800 dark:text-stone-100">{t("title")}</p>
              {unread > 0 && (
                <button
                  type="button"
                  onClick={() => void markAllRead()}
                  className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-600 dark:text-teal-300 dark:hover:text-teal-400"
                >
                  <CheckCircle weight="duotone" className="size-3.5" /> {t("markAllRead")}
                </button>
              )}
            </div>
            {loading ? (
              <p className="px-4 py-6 text-sm text-stone-500 dark:text-stone-400 text-center">{t("loading")}</p>
            ) : items.length === 0 ? (
              <p className="px-4 py-6 text-sm text-stone-500 dark:text-stone-400 text-center">{t("empty")}</p>
            ) : (
              <div className="py-1">
                {items.map((n) => (
                  <div key={n.id} className={`px-4 py-2.5 ${n.is_read ? "" : "bg-teal-50/50 dark:bg-teal-900/20"}`}>
                    {n.link ? (
                      <Link href={n.link} onClick={() => void markOneRead(n.id)} className="block">
                        <p className="text-sm font-medium text-stone-800 dark:text-stone-100">{titleOf(n)}</p>
                        {n.body ? <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5 line-clamp-2">{n.body}</p> : null}
                        <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">{timeAgo(n.created_at)}</p>
                      </Link>
                    ) : (
                      <div>
                        <p className="text-sm font-medium text-stone-800 dark:text-stone-100">{titleOf(n)}</p>
                        {n.body ? <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5 line-clamp-2">{n.body}</p> : null}
                        <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">{timeAgo(n.created_at)}</p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
