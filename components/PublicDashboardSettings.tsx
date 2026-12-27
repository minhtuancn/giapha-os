"use client";

import { useState, useTransition } from "react";
import { Announcement } from "@/types";
import {
  createAnnouncement,
  deleteAnnouncement,
  togglePublicDashboard,
} from "@/app/dashboard/settings/actions";
import AnnouncementManager from "@/components/AnnouncementManager";
import {Globe, CircleNotch} from "@phosphor-icons/react"
import { useTranslations } from "next-intl";

interface PublicDashboardSettingsProps {
  initialEnabled: boolean;
  initialAnnouncements: Announcement[];
}

export default function PublicDashboardSettings({
  initialEnabled,
  initialAnnouncements,
}: PublicDashboardSettingsProps) {
  const t = useTranslations("admin");
  const [enabled, setEnabled] = useState(initialEnabled);
  const [announcements, setAnnouncements] =
    useState<Announcement[]>(initialAnnouncements);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const handleToggle = () => {
    const newVal = !enabled;
    setEnabled(newVal);
    setError(null);
    startTransition(async () => {
      try {
        await togglePublicDashboard(newVal);
      } catch (e) {
        setEnabled(!newVal);
        setError(e instanceof Error ? e.message : t("publicDashboard.unknownError"));
      }
    });
  };

  const handleCreate = async (data: {
    title: string;
    content: string;
    is_pinned: boolean;
    expires_at: string | null;
  }) => {
    await createAnnouncement(data);
    // Optimistic update with temp id
    const newAnn: Announcement = {
      id: crypto.randomUUID(),
      title: data.title,
      content: data.content || null,
      is_pinned: data.is_pinned,
      expires_at: data.expires_at,
      created_by: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    setAnnouncements((prev) =>
      data.is_pinned ? [newAnn, ...prev] : [...prev, newAnn],
    );
  };

  const handleDelete = async (id: string) => {
    await deleteAnnouncement(id);
    setAnnouncements((prev) => prev.filter((a) => a.id !== id));
  };

  return (
    <div className="bg-white dark:bg-stone-800 rounded-2xl border border-stone-200 dark:border-stone-700 shadow-sm p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="p-2.5 rounded-xl bg-teal-50 border border-teal-100 text-teal-700 dark:bg-teal-900/30 dark:border-teal-800 dark:text-teal-300">
          <Globe weight="duotone" className="size-5" />
        </div>
        <div>
          <h2 className="font-semibold text-stone-800 text-lg dark:text-stone-100">
            {t("publicDashboard.title")}
          </h2>
          <p className="text-sm text-stone-500 dark:text-stone-400">
            {t("publicDashboard.description")}
          </p>
        </div>
      </div>

      {/* Toggle */}
      <div className="flex items-center justify-between p-4 rounded-xl bg-stone-50 border border-stone-100 dark:bg-stone-800/60 dark:border-stone-700">
        <div>
          <p className="font-medium text-stone-800 text-sm dark:text-stone-100">
            {t("publicDashboard.enable")}
          </p>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
            {t("publicDashboard.labelHelp")}
          </p>
        </div>
        <button
          onClick={handleToggle}
          aria-pressed={enabled}
          disabled={isPending}
          className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors duration-200 focus:outline-none disabled:opacity-60 ${
            enabled ? "bg-teal-500" : "bg-stone-200 dark:bg-stone-600"
          }`}
          aria-label={t("publicDashboard.toggleAriaLabel")}
        >
          {isPending ? (
            <CircleNotch className="size-4 text-white absolute inset-0 m-auto animate-spin" />
          ) : (
            <span
              className={`inline-block size-4 rounded-full bg-white shadow transition-transform duration-200 ${
                enabled ? "translate-x-6" : "translate-x-1"
              }`}
            />
          )}
        </button>
      </div>

      {error && (
        <p className="text-sm text-rose-600 bg-rose-50 px-3 py-2 rounded-lg border border-rose-100 dark:text-rose-400 dark:bg-rose-900/30 dark:border-rose-800">
          {error}
        </p>
      )}

      {/* Announcement Manager */}
      <AnnouncementManager
        announcements={announcements}
        onCreate={handleCreate}
        onDelete={handleDelete}
      />
    </div>
  );
}
