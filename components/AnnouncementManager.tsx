"use client";

import { useState } from "react";
import { Announcement } from "@/types";
import {Bell, PushPin, Plus, Trash, X} from "@phosphor-icons/react"
import { useLocale, useTranslations } from "next-intl";

interface AnnouncementManagerProps {
  announcements: Announcement[];
  onCreate: (data: {
    title: string;
    content: string;
    is_pinned: boolean;
    expires_at: string | null;
  }) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export default function AnnouncementManager({
  announcements,
  onCreate,
  onDelete,
}: AnnouncementManagerProps) {
  const t = useTranslations("announcements");
  const locale = useLocale();
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [isPinned, setIsPinned] = useState(false);
  const [expiresAt, setExpiresAt] = useState("");
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      await onCreate({
        title: title.trim(),
        content: content.trim(),
        is_pinned: isPinned,
        expires_at: expiresAt ? new Date(expiresAt).toISOString() : null,
      });
      setTitle("");
      setContent("");
      setIsPinned(false);
      setExpiresAt("");
      setShowForm(false);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await onDelete(id);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-stone-700 dark:text-stone-200 flex items-center gap-2">
          <Bell weight="duotone" className="size-4 text-amber-500" />
          {t("publicTitle")}
        </h3>
        <button
          onClick={() => setShowForm(!showForm)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-teal-100 border border-amber-200 text-amber-700 text-sm font-medium transition-colors dark:bg-amber-900/30 dark:hover:bg-teal-900/40 dark:border-amber-800 dark:text-amber-300"
        >
          {showForm ? <X className="size-4" /> : <Plus className="size-4" />}
          {showForm ? t("cancel") : t("add")}
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleCreate}
          className="p-4 rounded-xl bg-stone-50 border border-stone-200 dark:border-stone-700 space-y-3 dark:bg-stone-800/60"
        >
          <div>
            <label className="block text-sm font-medium text-stone-700 dark:text-stone-200 mb-1">
              {t("title")} *
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t("titlePlaceholder")}
              className="w-full px-3 py-2 rounded-lg border border-stone-200 dark:border-stone-700 text-sm focus:outline-none focus:ring-2 focus:ring-teal-300"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-stone-700 dark:text-stone-200 mb-1">
              {t("content")}
            </label>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder={t("contentPlaceholder")}
              rows={3}
              className="w-full px-3 py-2 rounded-lg border border-stone-200 dark:border-stone-700 text-sm focus:outline-none focus:ring-2 focus:ring-teal-300 resize-none"
            />
          </div>
          <div className="flex items-center gap-4 flex-wrap">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isPinned}
                onChange={(e) => setIsPinned(e.target.checked)}
                className="rounded border-stone-300 accent-teal-500 dark:border-stone-600"
              />
              <span className="text-sm text-stone-600 flex items-center gap-1 dark:text-stone-300">
                <PushPin weight="duotone" className="size-3.5" />
                {t("pin")}
              </span>
            </label>
            <div className="flex items-center gap-2 flex-1 min-w-[200px]">
              <label className="text-sm text-stone-600 whitespace-nowrap dark:text-stone-300">
                {t("expiresAt")}:
              </label>
              <input
                type="date"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
                className="flex-1 px-3 py-1.5 rounded-lg border border-stone-200 dark:border-stone-700 text-sm focus:outline-none focus:ring-2 focus:ring-teal-300"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-3 py-1.5 rounded-lg border border-stone-200 dark:border-stone-700 text-stone-600 text-sm hover:bg-stone-50 transition-colors dark:text-stone-300 dark:hover:bg-stone-700"
            >
              {t("cancel")}
            </button>
            <button
              type="submit"
              disabled={saving || !title.trim()}
              className="px-4 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold transition-colors disabled:opacity-50"
            >
              {saving ? t("saving") : t("publish")}
            </button>
          </div>
        </form>
      )}

      {announcements.length === 0 ? (
        <p className="text-sm text-stone-500 dark:text-stone-400 text-center py-4">
          {t("empty")}
        </p>
      ) : (
        <div className="space-y-2">
          {announcements.map((ann) => (
            <div
              key={ann.id}
              className={`flex items-start gap-3 p-3 rounded-xl border ${
                ann.is_pinned
                  ? "bg-amber-50 border-amber-200 dark:bg-amber-900/30 dark:border-amber-800"
                  : "bg-white dark:bg-stone-800 border-stone-200 dark:border-stone-700"
              }`}
            >
              {ann.is_pinned && (
                <PushPin weight="duotone" className="size-3.5 text-amber-500 mt-0.5 shrink-0" />
              )}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-stone-800 truncate dark:text-stone-100">
                  {ann.title}
                </p>
                {ann.content && (
                  <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5 line-clamp-2">
                    {ann.content}
                  </p>
                )}
                <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
                  {new Date(ann.created_at).toLocaleDateString(locale)}
                  {ann.expires_at &&
                    ` · ${t("expiredPrefix")}: ${new Date(ann.expires_at).toLocaleDateString(locale)}`}
                </p>
              </div>
              <button
                onClick={() => handleDelete(ann.id)}
                disabled={deletingId === ann.id}
                className="p-1.5 rounded-lg hover:bg-rose-50 text-stone-500 dark:text-stone-400 hover:text-rose-600 transition-colors disabled:opacity-50 dark:hover:bg-rose-900/30 dark:hover:text-rose-400"
                title={t("delete")}
              >
                <Trash weight="duotone" className="size-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
