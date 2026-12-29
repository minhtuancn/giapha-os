"use client";

import { FAMILY_EVENT_ICONS } from "@/components/icons";
import type { Branch, FamilyEvent, FamilyEventType } from "@/types";
import {
  createFamilyEvent,
  deleteFamilyEvent,
  updateFamilyEvent,
} from "./actions";
import {
  CalendarDots,
  CaretDown,
  CaretUp,
  PencilSimple,
  MapPin,
  Plus,
  Trash,
  X,
} from "@phosphor-icons/react";
import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import PlaceInput from "@/components/PlaceInput";
import { readableError } from "@/utils/readableError";

/** Imported data may carry event types this page does not know. */
const knownType = (type: string): FamilyEventType =>
  type in FAMILY_EVENT_ICONS ? (type as FamilyEventType) : "other";

const EVENT_TYPE_COLORS: Record<FamilyEventType, string> = {
  gio_ho: "bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-900/30 dark:text-purple-300 dark:border-purple-800",
  wedding: "bg-pink-50 text-pink-700 border-pink-200 dark:bg-pink-900/30 dark:text-pink-300 dark:border-pink-800",
  funeral: "bg-stone-50 text-stone-600 border-stone-200 dark:bg-stone-800/60 dark:text-stone-300 dark:border-stone-700",
  reunion: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-800",
  ceremony: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800",
  other: "bg-stone-50 text-stone-500 border-stone-200 dark:bg-stone-800/60 dark:text-stone-400 dark:border-stone-700",
};

interface Props {
  initialEvents: FamilyEvent[];
  branches: Pick<Branch, "id" | "name">[];
  isAdmin: boolean;
}

const EMPTY_FORM = {
  title: "",
  event_type: "gio_ho" as FamilyEventType,
  event_date: "",
  location: "",
  description: "",
  branch_id: null as string | null,
  is_public: true,
};

export default function FamilyEventsClient({
  initialEvents,
  branches,
  isAdmin,
}: Props) {
  const t = useTranslations("familyEvents");
  const tActions = useTranslations("actions");
  const locale = useLocale();
  const [events, setEvents] = useState<FamilyEvent[]>(initialEvents);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const openCreate = () => {
    setForm(EMPTY_FORM);
    setEditingId(null);
    setShowForm(true);
    setError(null);
  };

  const openEdit = (evt: FamilyEvent) => {
    setForm({
      title: evt.title,
      event_type: evt.event_type,
      event_date: evt.event_date,
      location: evt.location ?? "",
      description: evt.description ?? "",
      branch_id: evt.branch_id ?? null,
      is_public: evt.is_public,
    });
    setEditingId(evt.id);
    setShowForm(true);
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title || !form.event_date) return;
    setSaving(true);
    setError(null);
    try {
      if (editingId) {
        await updateFamilyEvent(editingId, form);
        setEvents((prev) =>
          prev.map((ev) =>
            ev.id === editingId
              ? { ...ev, ...form, updated_at: new Date().toISOString() }
              : ev,
          ),
        );
      } else {
        const newId = await createFamilyEvent(form);
        if (newId) {
          setEvents((prev) => [
            {
              id: newId,
              ...form,
              created_at: new Date().toISOString(),
            },
            ...prev,
          ]);
        }
      }
      setShowForm(false);
      setEditingId(null);
    } catch (err) {
      setError(readableError(err, t("unknownError")));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await deleteFamilyEvent(id);
      setEvents((prev) => prev.filter((ev) => ev.id !== id));
    } finally {
      setDeletingId(null);
    }
  };

  const inputCls =
    "w-full px-3 py-2 rounded-xl border border-stone-200 dark:border-stone-700 text-sm focus:outline-none focus:ring-2 focus:ring-teal-300 bg-white dark:bg-stone-800";

  return (
    <div className="space-y-6">
      {/* Create button */}
      {isAdmin && (
        <div className="flex justify-end">
          <button
            onClick={openCreate}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-semibold text-sm transition-colors shadow-sm"
          >
            <Plus className="size-4" />
            {t("add")}
          </button>
        </div>
      )}

      {/* Form */}
      {showForm && isAdmin && (
        <form
          onSubmit={handleSubmit}
          className="bg-white dark:bg-stone-800 rounded-2xl border border-amber-200 p-5 shadow-sm space-y-4 dark:border-amber-800"
        >
          <div className="flex items-center justify-between mb-1">
            <h3 className="font-semibold text-stone-800 dark:text-stone-100">
              {editingId ? t("editTitle") : t("createTitle")}
            </h3>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="p-1 rounded-lg hover:bg-stone-100 text-stone-500 dark:text-stone-400 dark:hover:bg-stone-700"
            >
              <X className="size-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="event-title" className="block text-xs font-semibold text-stone-600 mb-1 dark:text-stone-300">
                {t("title")} *
              </label>
              <input
                id="event-title"
                type="text"
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                className={inputCls}
                required
                placeholder={t("titlePlaceholder")}
              />
            </div>
            <div>
              <label htmlFor="event-eventType" className="block text-xs font-semibold text-stone-600 mb-1 dark:text-stone-300">
                {t("eventType")}
              </label>
              <select
                id="event-eventType"
                value={form.event_type}
                onChange={(e) => setForm((f) => ({ ...f, event_type: e.target.value as FamilyEventType }))}
                className={inputCls}
              >
                {(Object.keys(FAMILY_EVENT_ICONS) as FamilyEventType[]).map((type) => (
                  <option key={type} value={type}>{t(`types.${type}`)}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="event-eventDate" className="block text-xs font-semibold text-stone-600 mb-1 dark:text-stone-300">
                {t("eventDate")} *
              </label>
              <input
                id="event-eventDate"
                type="date"
                value={form.event_date}
                onChange={(e) => setForm((f) => ({ ...f, event_date: e.target.value }))}
                className={inputCls}
                required
              />
            </div>
            <div>
              <label htmlFor="event-location" className="block text-xs font-semibold text-stone-600 mb-1 dark:text-stone-300">
                {t("location")}
              </label>
              <PlaceInput id="event-location"
                label={t("location")}
                value={form.location}
                onChange={(location) => setForm((f) => ({ ...f, location }))}
                className={inputCls}
                placeholder={t("locationPlaceholder")}
              />
            </div>
            {branches.length > 0 && (
              <div>
                <label htmlFor="event-branchOptional" className="block text-xs font-semibold text-stone-600 mb-1 dark:text-stone-300">
                  {t("branchOptional")}
                </label>
                <select
                  id="event-branchOptional"
                  value={form.branch_id ?? ""}
                  onChange={(e) => setForm((f) => ({ ...f, branch_id: e.target.value || null }))}
                  className={inputCls}
                >
                  <option value="">{t("allBranches")}</option>
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
              </div>
            )}
            <div className="sm:col-span-2">
              <label htmlFor="event-description" className="block text-xs font-semibold text-stone-600 mb-1 dark:text-stone-300">
                {t("description")}
              </label>
              <textarea
                id="event-description"
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                className={`${inputCls} resize-none`}
                rows={3}
                placeholder={t("descriptionPlaceholder")}
              />
            </div>
            <div className="sm:col-span-2 flex items-center gap-2">
              <input
                type="checkbox"
                id="is_public"
                checked={form.is_public}
                onChange={(e) => setForm((f) => ({ ...f, is_public: e.target.checked }))}
                className="rounded accent-teal-500"
              />
              <label htmlFor="is_public" className="text-sm text-stone-600 cursor-pointer dark:text-stone-300">
                {t("showPublic")}
              </label>
            </div>
          </div>
          {error && (
            <p className="text-sm text-rose-600 bg-rose-50 px-3 py-2 rounded-lg border border-rose-100 dark:text-rose-400 dark:bg-rose-900/30 dark:border-rose-800">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 rounded-xl border border-stone-200 dark:border-stone-700 text-stone-600 text-sm hover:bg-stone-50 transition-colors dark:text-stone-300 dark:hover:bg-stone-700"
            >
              {t("cancel")}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold transition-colors disabled:opacity-60"
            >
              {saving ? t("saving") : editingId ? t("update") : t("create")}
            </button>
          </div>
        </form>
      )}

      {/* Events list */}
      {events.length === 0 ? (
        <div className="text-center py-16 text-stone-500 dark:text-stone-400">
          <CalendarDots weight="duotone" className="size-12 mx-auto mb-3 opacity-30" />
          <p className="font-medium">{t("empty")}</p>
          {isAdmin && (
            <p className="text-sm mt-1">{t("emptyHint")}</p>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {events.map((evt) => {
            const colorCls = EVENT_TYPE_COLORS[evt.event_type] ?? EVENT_TYPE_COLORS.other;
            const TypeIcon = FAMILY_EVENT_ICONS[knownType(evt.event_type)];
            const isExpanded = expandedId === evt.id;
            return (
              <div
                key={evt.id}
                className="bg-white dark:bg-stone-800 rounded-2xl border border-stone-200 dark:border-stone-700 shadow-sm overflow-hidden"
              >
                <div
                  className="flex items-start gap-4 p-4 cursor-pointer hover:bg-stone-50/40 dark:hover:bg-stone-700/40 transition-colors"
                  onClick={() => setExpandedId(isExpanded ? null : evt.id)}
                >
                  <div className={`inline-flex shrink-0 items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold ${colorCls}`}>
                    <TypeIcon weight="duotone" className="size-4" /> {t(`types.${knownType(evt.event_type)}`)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-stone-800 truncate dark:text-stone-100">{evt.title}</p>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1">
                      <span className="flex items-center gap-1 text-xs text-stone-500 dark:text-stone-400">
                        <CalendarDots weight="duotone" className="size-3" />
                        {new Date(evt.event_date).toLocaleDateString(locale)}
                      </span>
                      {evt.location && (
                        <span className="flex items-center gap-1 text-xs text-stone-500 dark:text-stone-400">
                          <MapPin weight="duotone" className="size-3" />
                          {evt.location}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {isAdmin && (
                      <>
                        <button
                          onClick={(e) => { e.stopPropagation(); openEdit(evt); }}
                          aria-label={tActions("edit")}
                          className="p-1.5 rounded-lg hover:bg-teal-50 text-stone-500 dark:text-stone-400 hover:text-teal-600 transition-colors dark:hover:bg-teal-900/30 dark:hover:text-teal-400"
                        >
                          <PencilSimple weight="duotone" className="size-3.5" />
                        </button>
                        <button
                          onClick={(e) => { e.stopPropagation(); handleDelete(evt.id); }}
                          aria-label={tActions("delete")}
                          disabled={deletingId === evt.id}
                          className="p-1.5 rounded-lg hover:bg-rose-50 text-stone-500 dark:text-stone-400 hover:text-rose-600 transition-colors disabled:opacity-50 dark:hover:bg-rose-900/30 dark:hover:text-rose-400"
                        >
                          <Trash weight="duotone" className="size-3.5" />
                        </button>
                      </>
                    )}
                    {isExpanded ? (
                      <CaretUp weight="bold" className="size-4 text-stone-500 dark:text-stone-400" />
                    ) : (
                      <CaretDown weight="bold" className="size-4 text-stone-500 dark:text-stone-400" />
                    )}
                  </div>
                </div>
                {isExpanded && evt.description && (
                  <div className="px-4 pb-4 pt-0 border-t border-stone-100 dark:border-stone-700">
                    <p className="text-sm text-stone-600 whitespace-pre-line leading-relaxed mt-3 dark:text-stone-300">
                      {evt.description}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
