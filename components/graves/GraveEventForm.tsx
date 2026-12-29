"use client";

import { addGraveEvent } from "@/app/dashboard/members/[id]/grave/actions";
import type { GraveEventType } from "@/types";
import {X} from "@phosphor-icons/react"
import { useTranslations } from "next-intl";
import { useState } from "react";
import { readableError } from "@/utils/readableError";

const EVENT_TYPES: GraveEventType[] = ["burial", "exhumation", "grave_construction", "grave_renovation", "cremation", "urn_placement", "cleaning", "other"];

interface GraveEventFormProps {
  graveId: string;
  personId: string;
  onClose: () => void;
  onSaved: () => void;
}

export default function GraveEventForm({
  graveId,
  personId: _personId,
  onClose,
  onSaved,
}: GraveEventFormProps) {
  const t = useTranslations("graves");
  const tActions = useTranslations("actions");
  const [eventType, setEventType] = useState<GraveEventType>("burial");
  const [eventDate, setEventDate] = useState("");
  const [notes, setNotes] = useState("");
  const [conductedBy, setConductedBy] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);
    try {
      await addGraveEvent(graveId, {
        event_type: eventType,
        event_date: eventDate || null,
        notes: notes || null,
        conducted_by: conductedBy || null,
      });
      onSaved();
    } catch (err) {
      setError(readableError(err, t("unknownError")));
    } finally {
      setIsSubmitting(false);
    }
  }

  const inputCls = "w-full px-3 py-2 text-sm border border-stone-200 dark:border-stone-700 rounded-lg bg-white dark:bg-stone-800 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-teal-400/50 focus:border-teal-400 transition-colors";
  const labelCls = "block text-xs font-medium text-stone-600 dark:text-stone-300 mb-1";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div className="bg-white dark:bg-stone-800 rounded-2xl shadow-xl w-full max-w-md">
        <div className="flex items-center justify-between px-5 py-4 border-b border-stone-100 dark:border-stone-700">
          <h3 className="font-semibold text-stone-800 dark:text-stone-100">{t("addEventTitle")}</h3>
          <button onClick={onClose} className="p-1.5 rounded-lg text-stone-500 dark:text-stone-400 hover:text-stone-600 hover:bg-stone-100 transition-colors dark:hover:text-stone-300 dark:hover:bg-stone-700">
            <X className="size-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className={labelCls}>{t("eventTypeLabel")}</label>
            <select
              value={eventType}
              onChange={(e) => setEventType(e.target.value as GraveEventType)}
              className={inputCls}
              required
            >
              {EVENT_TYPES.map((eventTypeOption) => (
                <option key={eventTypeOption} value={eventTypeOption}>{t(`eventType.${eventTypeOption}`)}</option>
              ))}
            </select>
          </div>

          <div>
            <label className={labelCls}>{t("eventDateLabel")}</label>
            <input
              type="date"
              value={eventDate}
              onChange={(e) => setEventDate(e.target.value)}
              className={inputCls}
            />
          </div>

          <div>
            <label className={labelCls}>{t("notesLabel")}</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              placeholder={t("eventNotesPlaceholder")}
              className={`${inputCls} resize-none`}
            />
          </div>

          <div>
            <label className={labelCls}>{t("conductedByLabel")}</label>
            <input
              type="text"
              value={conductedBy}
              onChange={(e) => setConductedBy(e.target.value)}
              placeholder={t("conductedByPlaceholder")}
              className={inputCls}
            />
          </div>

          {error && (
            <p className="text-sm text-rose-600 bg-rose-50 px-3 py-2 rounded-lg dark:text-rose-400 dark:bg-rose-900/30">{error}</p>
          )}

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 text-sm font-medium text-stone-600 bg-stone-100 rounded-lg hover:bg-stone-200 transition-colors dark:text-stone-300 dark:bg-stone-700 dark:hover:bg-stone-600"
            >
              {tActions("cancel")}
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex-1 px-4 py-2 text-sm font-medium text-white bg-teal-600 rounded-lg hover:bg-teal-700 disabled:opacity-50 transition-colors"
            >
              {isSubmitting ? tActions("saving") : tActions("save")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
