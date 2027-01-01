"use client";

import { getZodiacSign } from "@/utils/dateHelpers";
import { computeEvents } from "@/utils/eventHelpers";
import type { CustomEventRecord, FamilyEvent } from "@/utils/eventHelpers";
import { motion } from "framer-motion";
import {
  AlignLeft,
  Cake,
  CalendarDots,
  Clock,
  Flower,
  MapPin,
  Pencil,
  Plus,
  StarFour,
} from "@phosphor-icons/react";
import { Solar } from "lunar-javascript";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import CustomEventModal from "./CustomEventModal";
import { useDashboard } from "./DashboardContext";

interface EventsListProps {
  /** Reload the events after one is added, edited or deleted. */
  onChanged: () => void;
  persons: {
    id: string;
    full_name: string;
    birth_year: number | null;
    birth_month: number | null;
    birth_day: number | null;
    death_year: number | null;
    death_month: number | null;
    death_day: number | null;
    lunar_death_year: number | null;
    lunar_death_month: number | null;
    lunar_death_day: number | null;
    lunar_death_is_leap_month: boolean;
    is_deceased: boolean;
  }[];
  customEvents?: CustomEventRecord[];
}

function EventCard({
  event,
  index,
  onEditCustomEvent,
  daysUntilLabel,
  eventTypeLabel,
  eventActionLabel,
}: {
  event: FamilyEvent;
  index: number;
  onEditCustomEvent: (e: FamilyEvent) => void;
  daysUntilLabel: (days: number) => string;
  eventTypeLabel: (type: FamilyEvent["type"]) => string;
  eventActionLabel: (event: FamilyEvent) => string;
}) {
  const isBirthday = event.type === "birthday";
  const isCustom = event.type === "custom_event";
  const isToday = event.daysUntil === 0;
  const isSoon = event.daysUntil <= 7;

  const t = useTranslations("events");
  const { setMemberModalId } = useDashboard();

  const handleClick = () => {
    if (isCustom) {
      onEditCustomEvent(event);
    } else if (event.personId) {
      setMemberModalId(event.personId);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: index * 0.04 }}
      role="button"
      tabIndex={0}
      aria-label={eventActionLabel(event)}
      onClick={handleClick}
      onKeyDown={(keyboardEvent) => {
        if (keyboardEvent.key === "Enter" || keyboardEvent.key === " ") {
          keyboardEvent.preventDefault();
          handleClick();
        }
      }}
      className={`w-full text-left flex items-start gap-4 p-4 rounded-2xl border transition-all cursor-pointer hover:shadow-md group ${
        isToday
          ? "bg-amber-50 border-amber-300 shadow-sm dark:bg-amber-900/30 dark:border-amber-800"
          : isBirthday
            ? "bg-white/80 dark:bg-stone-800/80 border-stone-200/60 dark:border-stone-700 hover:border-blue-200 dark:hover:border-blue-800"
            : isCustom
              ? "bg-white/80 dark:bg-stone-800/80 border-stone-200/60 dark:border-stone-700 hover:border-purple-200 dark:hover:border-purple-800"
              : "bg-white/80 dark:bg-stone-800/80 border-stone-200/60 dark:border-stone-700 hover:border-rose-200 dark:hover:border-rose-800"
      }`}
    >
      {/* Icon */}
      <div
        className={`shrink-0 size-11 flex items-center justify-center rounded-xl mt-0.5 ${
          isToday
            ? "bg-teal-100 text-teal-600 dark:bg-teal-900/40 dark:text-teal-400"
            : isBirthday
              ? "bg-blue-50 text-blue-500 dark:bg-blue-900/30"
              : isCustom
                ? "bg-purple-50 text-purple-500 dark:bg-purple-900/30"
                : "bg-rose-50 text-rose-500 dark:bg-rose-900/30"
        }`}
      >
        {isBirthday ? (
          <Cake className="size-5" />
        ) : isCustom ? (
          <StarFour weight="duotone" className="size-5" />
        ) : (
          <Flower className="size-5" />
        )}
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          {/* On a phone the days badge leaves little room: the name wraps instead of being cut. */}
          <p
            className={`min-w-0 break-words font-semibold text-stone-800 transition-colors group-hover:text-teal-700 dark:text-stone-100 dark:group-hover:text-teal-300`}
          >
            {event.personName}
          </p>
          {isBirthday &&
            event.originDay &&
            event.originMonth &&
            getZodiacSign(event.originDay, event.originMonth) && (
              <span className="shrink-0 text-xs font-sans font-bold text-indigo-700 bg-indigo-50 border border-indigo-200/60 rounded-md px-1.5 py-0.5 whitespace-nowrap shadow-xs tracking-wider dark:text-indigo-300 dark:bg-indigo-900/30 dark:border-indigo-800/60">
                {getZodiacSign(event.originDay, event.originMonth)}
              </span>
            )}
        </div>
        <div className="flex flex-col gap-1 mt-1">
          <p className="text-sm text-stone-500 flex flex-wrap items-center gap-1.5 leading-tight dark:text-stone-400">
            <CalendarDots weight="duotone" className="size-3.5 shrink-0" />
            <span className="whitespace-nowrap">{eventTypeLabel(event.type)} —</span>
            <span className="font-medium text-stone-600 dark:text-stone-300">
              {event.eventDateLabel}
            </span>
            {/* Giỗ: hiển thị đầy đủ năm sinh–năm mất + tuổi thọ */}
            {event.type === "death_anniversary" ? (
              <>
                {event.lifespanLabel && (
                  <span className="text-stone-500 dark:text-stone-400">({event.lifespanLabel})</span>
                )}
                {event.ageAtDeath != null && (
                  <span className="inline-flex items-center gap-0.5 text-xs font-bold text-purple-700 bg-purple-50 border border-purple-200/60 rounded-md px-1.5 py-0.5 whitespace-nowrap dark:text-purple-300 dark:bg-purple-900/30 dark:border-purple-800/60">
                    <span className="opacity-60">†</span> {t("ageYears", { age: event.ageAtDeath })}
                  </span>
                )}
              </>
            ) : (
              event.originYear && (
                <span className="text-stone-500 dark:text-stone-400">({event.originYear})</span>
              )
            )}
          </p>
          {event.location && (
            <p className="text-sm text-stone-500 flex items-center gap-1.5 leading-tight dark:text-stone-400">
              <MapPin weight="duotone" className="size-3.5 shrink-0" />
              <span className="truncate">{event.location}</span>
            </p>
          )}
          {event.content && (
            <p className="text-sm text-stone-500 flex items-start gap-1.5 leading-tight mt-0.5 dark:text-stone-400">
              <AlignLeft weight="duotone" className="size-3.5 shrink-0 mt-0.5" />
              <span className="line-clamp-2">{event.content}</span>
            </p>
          )}
        </div>
      </div>

      {/* Days badge */}
      <div
        className={`shrink-0 flex items-center gap-1.5 whitespace-nowrap px-2.5 py-1.5 sm:px-3 rounded-xl text-xs font-bold ${
          isToday
            ? "bg-teal-500 text-white"
            : event.daysUntil < 0
              ? "bg-stone-100 text-stone-500 dark:bg-stone-700"
              : isSoon
                ? "bg-red-100 text-red-600 dark:bg-red-900/40 dark:text-red-400"
                : "bg-stone-100 text-stone-500 dark:bg-stone-700 dark:text-stone-400"
        }`}
      >
        <Clock weight="duotone" className="size-3" />
        {daysUntilLabel(event.daysUntil)}
      </div>

      {/* Edit hint for custom events */}
      {isCustom && (
        <div className="shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
          <Pencil weight="duotone" className="size-3.5 text-purple-400" />
        </div>
      )}
    </motion.div>
  );
}

export default function EventsList({
  onChanged,
  persons,
  customEvents = [],
}: EventsListProps) {
  const t = useTranslations("events");
  const locale = useLocale();
  const [filter, setFilter] = useState<
    "all" | "birthday" | "death_anniversary" | "custom_event"
  >("all");
  const [showCount, setShowCount] = useState(20);
  const [showDeceasedBirthdays, setShowDeceasedBirthdays] = useState(false);

  // Custom Event Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCustomEvent, setEditingCustomEvent] =
    useState<CustomEventRecord | null>(null);

  const handleOpenEditModal = (event: FamilyEvent) => {
    const rawEvent = customEvents.find((ce) => ce.id === event.personId);
    if (rawEvent) {
      setEditingCustomEvent(rawEvent);
      setIsModalOpen(true);
    }
  };

  const handleOpenCreateModal = () => {
    setEditingCustomEvent(null);
    setIsModalOpen(true);
  };

  const handleModalSuccess = () => {
    onChanged();
  };

  const [todayDate] = useState(() => {
    const today = new Date();
    const solarStr = new Intl.DateTimeFormat(locale, { dateStyle: "long" }).format(today);
    let lunarStr = "";
    try {
      const solar = Solar.fromYmd(
        today.getFullYear(),
        today.getMonth() + 1,
        today.getDate(),
      );
      const lunar = solar.getLunar();
      const lMonthRaw = lunar.getMonth();
      const isLeap = lMonthRaw < 0;
      const lMonth = Math.abs(lMonthRaw).toString().padStart(2, "0");
      const lDay = lunar.getDay().toString().padStart(2, "0");
      lunarStr = `${lDay}/${lMonth}${isLeap ? ` ${t("leapMonth")}` : ""} ${t("lunarAbbreviation")}`;
    } catch (e) {
      console.error(e);
    }
    return { solar: solarStr, lunar: lunarStr };
  });

  const allEvents = useMemo(
    () => computeEvents(persons, customEvents),
    [persons, customEvents],
  );

  const filtered = useMemo(() => {
    let result = allEvents;
    if (filter !== "all") {
      result = result.filter((e) => e.type === filter);
    }
    if (!showDeceasedBirthdays) {
      result = result.filter((e) => !(e.type === "birthday" && e.isDeceased));
    }
    return result;
  }, [allEvents, filter, showDeceasedBirthdays]);

  // Split into upcoming (daysUntil >= 0, within 365 days), past custom events, and far future
  const upcoming = filtered.filter((e) => e.daysUntil >= 0 && e.daysUntil <= 365);
  const pastCustom = filtered.filter((e) => e.type === "custom_event" && e.daysUntil < 0)
    .sort((a, b) => b.daysUntil - a.daysUntil); // most recent first
  const visible = upcoming.slice(0, showCount);

  const todayCount = allEvents.filter((e) => e.daysUntil === 0).length;
  const soonCount = allEvents.filter(
    (e) => e.daysUntil > 0 && e.daysUntil <= 7,
  ).length;

  const daysUntilLabel = (days: number): string => {
    if (days === 0) return t("today");
    if (days === 1) return t("tomorrow");
    if (days < 0) {
      const absoluteDays = Math.abs(days);
      if (absoluteDays <= 30) return t("daysAgo", { count: absoluteDays });
      if (absoluteDays <= 60) return t("weeksAgo", { count: Math.ceil(absoluteDays / 7) });
      return t("monthsAgo", { count: Math.ceil(absoluteDays / 30) });
    }
    if (days <= 30) return t("daysUntil", { count: days });
    if (days <= 60) return t("weeksUntil", { count: Math.ceil(days / 7) });
    return t("monthsUntil", { count: Math.ceil(days / 30) });
  };

  const eventTypeLabel = (type: FamilyEvent["type"]): string => {
    if (type === "birthday") return t("birthday");
    if (type === "custom_event") return t("customEvent");
    return t("anniversary");
  };

  const eventActionLabel = (event: FamilyEvent): string => t("openEvent", {
    name: event.personName,
    type: eventTypeLabel(event.type),
  });

  return (
    <div className="space-y-5">
      {/* Summary banner */}
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative overflow-hidden rounded-3xl bg-white dark:bg-stone-800 border border-stone-200/60 dark:border-stone-700 shadow-sm hover:shadow-stone-100 hover:border-stone-400 transition-all duration-300 mb-8 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6"
      >
        {/* Subtle background flair */}
        <div className="absolute top-0 right-0 w-64 h-64 bg-amber-50/50 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 pointer-events-none opacity-50 dark:bg-amber-900/30"></div>

        <div className="relative flex items-center gap-4 sm:gap-6">
          <div className="size-16 rounded-2xl bg-stone-50 flex items-center justify-center shrink-0 border border-stone-100 shadow-sm text-stone-600 dark:bg-stone-800/60 dark:border-stone-700 dark:text-stone-300">
            <CalendarDots weight="duotone" className="size-8" />
          </div>
          <div>
            <p className="text-xl sm:text-2xl font-bold text-stone-800 tracking-tight dark:text-stone-100">
              {todayDate.solar}
            </p>
            {todayDate.lunar && (
              <div className="mt-2.5 inline-flex flex-wrap items-center gap-2 px-3.5 py-1 rounded-full bg-stone-50 border border-stone-100 dark:bg-stone-800/60 dark:border-stone-700">
                <span className="text-xs font-medium text-stone-500 uppercase tracking-wider dark:text-stone-400">
                  {t("lunarCalendar")}
                </span>
                <span className="text-sm font-semibold text-stone-700 dark:text-stone-200">
                  {todayDate.lunar}
                </span>
              </div>
            )}
            {(todayCount > 0 || soonCount > 0) && (
              <p className="text-sm text-stone-500 mt-3 flex items-start sm:items-center gap-2.5 font-medium dark:text-stone-400">
                <span className="relative flex size-2.5 shrink-0 mt-1 sm:mt-0">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full size-2.5 bg-teal-600"></span>
                </span>
                <span className="flex flex-wrap items-center gap-1.5">
                  {todayCount > 0 && (
                    <span className="font-semibold text-stone-700 dark:text-stone-200">
                      {t("todayEventCount", { count: todayCount })}
                    </span>
                  )}
                  {todayCount > 0 && soonCount > 0 && (
                    <span className="hidden sm:inline">·</span>
                  )}
                  {soonCount > 0 && (
                    <span>{t("upcomingWeekEventCount", { count: soonCount })}</span>
                  )}
                </span>
              </p>
            )}
          </div>
        </div>

        <button
          onClick={handleOpenCreateModal}
          className="relative z-10 w-full sm:w-auto px-5 py-3 rounded-xl bg-stone-800 text-white font-semibold hover:bg-stone-900 active:scale-95 transition-all shadow-md hover:shadow-lg flex items-center justify-center gap-2"
        >
          <Plus className="size-5 text-stone-300" />
          <span>{t("addEvent")}</span>
        </button>
      </motion.div>

      {/* Controls */}
      <div className="flex flex-col gap-3">
        {/* Filter tabs */}
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { key: "all", label: t("all") },
              { key: "birthday", label: t("birthday") },
              { key: "death_anniversary", label: t("anniversary") },
              { key: "custom_event", label: t("customEvent") },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              onClick={() => setFilter(tab.key)}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all ${
                filter === tab.key
                  ? "bg-teal-600 text-white shadow-sm"
                  : "bg-white/80 dark:bg-stone-800/80 text-stone-600 dark:text-stone-300 border border-stone-200/60 dark:border-stone-700 hover:border-teal-200 hover:text-teal-700 dark:hover:border-teal-800 dark:hover:text-teal-300"
              }`}
            >
              {tab.label}
            </button>
          ))}
          <span className="ml-auto text-xs text-stone-500 dark:text-stone-400 self-center">
            {t("eventCountForYear", { count: filtered.length })}
          </span>
        </div>

        {/* Toggle options */}
        <div className="flex px-1">
          <label className="flex items-center gap-2.5 text-sm font-medium text-stone-600 cursor-pointer hover:text-stone-900 transition-colors select-none dark:text-stone-300 dark:hover:text-stone-100">
            <input
              type="checkbox"
              checked={showDeceasedBirthdays}
              onChange={(e) => setShowDeceasedBirthdays(e.target.checked)}
              className="rounded-md border-stone-300 text-amber-500 focus:ring-teal-500 size-4 transition-all dark:border-stone-600"
            />
            {t("showDeceasedBirthdays")}
          </label>
        </div>
      </div>

      {/* Event list */}
      {visible.length === 0 ? (
        <div className="text-center py-16 text-stone-500 dark:text-stone-400">
          <CalendarDots weight="duotone" className="size-10 mx-auto mb-3 opacity-40" />
          <p className="font-medium">{t("emptyTitle")}</p>
          <p className="text-sm mt-1">
            {t("emptyHint")}
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {visible.map((event, i) => (
            <EventCard
              key={`${event.personId}-${event.type}-${event.eventDateLabel}`}
              event={event}
              index={i}
              onEditCustomEvent={handleOpenEditModal}
              daysUntilLabel={daysUntilLabel}
              eventTypeLabel={eventTypeLabel}
              eventActionLabel={eventActionLabel}
            />
          ))}
        </div>
      )}

      {/* Load more */}
      {upcoming.length > showCount && (
        <button
          onClick={() => setShowCount((n) => n + 20)}
          className="w-full py-3 text-sm font-semibold text-stone-500 hover:text-teal-600 transition-colors dark:text-stone-400 dark:hover:text-teal-400"
        >
          {t("loadMore", { count: upcoming.length - showCount })}
        </button>
      )}

      {/* Past custom events */}
      {pastCustom.length > 0 && (
        <div className="mt-6">
          <p className="text-xs font-semibold uppercase tracking-widest text-stone-500 dark:text-stone-400 mb-3 px-1">
            {t("pastEvents")}
          </p>
          <div className="space-y-2.5 opacity-60">
            {pastCustom.map((event, i) => (
              <EventCard
                key={`past-${event.personId}-${event.eventDateLabel}`}
                event={event}
                index={i}
                onEditCustomEvent={handleOpenEditModal}
                daysUntilLabel={daysUntilLabel}
                eventTypeLabel={eventTypeLabel}
                eventActionLabel={eventActionLabel}
              />
            ))}
          </div>
        </div>
      )}

      <CustomEventModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSuccess={handleModalSuccess}
        eventToEdit={editingCustomEvent}
      />
    </div>
  );
}
