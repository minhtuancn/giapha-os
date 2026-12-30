"use client";

import { useCallback, useEffect, useState } from "react";
import { useLoad } from "@/hooks/useLoad";
import { apiClient } from "@/utils/api/client";
import type { Notice } from "@/utils/notices";

const ADDRESS = "/api/v1/notifications";
/** Said by one list, heard by the others: the bell counts what the page marks as read. */
const CHANGED = "notices-changed";

interface Answer {
  notifications: Notice[];
  unreadCount: number;
}

/** The newest notifications of the reader; with `every`, asked for again while the page is looked at. */
export function useNotices({ query, every }: { query: string; every?: number }) {
  const [notices, setNotices] = useState<Notice[] | null>(null);
  const [unread, setUnread] = useState(0);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    const { data } = await apiClient.get<Answer>(`${ADDRESS}?${query}`);
    setFailed(!data);
    if (!data) return;
    setNotices(data.notifications);
    setUnread(data.unreadCount);
  }, [query]);
  useLoad(load);

  useEffect(() => {
    const again = () => void (document.visibilityState === "visible" && load());
    window.addEventListener(CHANGED, again);
    if (!every) return () => window.removeEventListener(CHANGED, again);
    document.addEventListener("visibilitychange", again);
    const timer = setInterval(again, every);
    return () => {
      window.removeEventListener(CHANGED, again);
      document.removeEventListener("visibilitychange", again);
      clearInterval(timer);
    };
  }, [load, every]);

  const change = async (request: Promise<{ error?: unknown }>) => {
    const { error } = await request;
    if (!error) window.dispatchEvent(new Event(CHANGED));
  };
  return {
    notices, unread, failed, load,
    read: (id: string) => change(apiClient.patch(ADDRESS, { id })),
    readAll: () => change(apiClient.patch(ADDRESS, { all: true })),
    clearRead: () => change(apiClient.delete(`${ADDRESS}?read=true`)),
  };
}
