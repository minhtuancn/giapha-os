"use client";

import { GRAVE_EVENT_ICONS } from "@/components/icons";
import type { GraveEvent } from "@/types";
import {Trash, Plus} from "@phosphor-icons/react"
import { useTranslations } from "next-intl";

function formatEventDate(ev: GraveEvent, t: ReturnType<typeof useTranslations>): string {
  if (ev.event_date) {
    return new Date(ev.event_date).toLocaleDateString("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  }
  if (ev.event_lunar_year) {
    const day = ev.event_lunar_day ?? "?";
    const month = ev.event_lunar_month ?? "?";
    return t("lunarEventDate", { day, month, year: ev.event_lunar_year, isLeap: ev.event_lunar_is_leap ? t("leapMonth") : "" });
  }
  return t("unknownEventDate");
}

interface GraveTimelineProps {
  events: GraveEvent[];
  canEdit: boolean;
  onAddEvent?: () => void;
  onDeleteEvent?: (id: string) => void;
}

export default function GraveTimeline({
  events,
  canEdit,
  onAddEvent,
  onDeleteEvent,
}: GraveTimelineProps) {
  const t = useTranslations("graves");
  if (events.length === 0 && !canEdit) {
    return (
      <p className="text-sm text-stone-500 dark:text-stone-400 italic">{t("noEvents")}</p>
    );
  }

  return (
    <div className="space-y-0">
      {events.map((ev, idx) => {
        const EventIcon = GRAVE_EVENT_ICONS[ev.event_type] ?? GRAVE_EVENT_ICONS.other;
        return (
          <div key={ev.id} className="flex gap-3 group">
            {/* Timeline line */}
            <div className="flex flex-col items-center">
              <div className="w-8 h-8 rounded-full bg-amber-50 dark:bg-amber-900/30 border border-amber-200 dark:border-amber-700 flex items-center justify-center text-base flex-shrink-0 shadow-sm">
                <EventIcon weight="duotone" className="size-4 text-amber-700 dark:text-amber-400" />
              </div>
              {idx < events.length - 1 && (
                <div className="w-px flex-1 bg-stone-200 dark:bg-stone-700 my-1" />
              )}
            </div>
            {/* Content */}
            <div className="pb-5 flex-1 min-w-0">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold text-stone-800 dark:text-stone-100 text-sm">{t(`eventType.${ev.event_type}`)}</p>
                  <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">{formatEventDate(ev, t)}</p>
                  {ev.notes && (
                    <p className="text-sm text-stone-600 dark:text-stone-300 italic mt-1">{ev.notes}</p>
                  )}
                  {ev.conducted_by && (
                    <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">{t("conductedBy", { name: ev.conducted_by })}</p>
                  )}
                </div>
                {canEdit && onDeleteEvent && (
                  <button
                    onClick={() => onDeleteEvent(ev.id)}
                    className="p-1.5 rounded-md text-stone-500 dark:text-stone-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/30 transition-all flex-shrink-0"
                    title={t("deleteEvent")}
                  >
                    <Trash weight="duotone" className="size-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })}

      {canEdit && onAddEvent && (
        <button
          onClick={onAddEvent}
          className="flex items-center gap-1.5 text-sm text-amber-600 hover:text-teal-800 font-medium mt-2 transition-colors dark:text-amber-400 dark:hover:text-teal-300"
        >
          <Plus className="size-4" />
          {t("addEvent")}
        </button>
      )}
    </div>
  );
}
