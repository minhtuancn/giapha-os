"use client";

import { CustomEventRecord } from "@/utils/eventHelpers";
import { apiClient } from "@/utils/api/client";
import { AnimatePresence, motion, Variants } from "framer-motion";
import {
  Warning,
  AlignLeft,
  CalendarDots as CalendarIcon,
  CircleNotch,
  MapPin,
  Moon,
  X,
} from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";

interface CustomEventModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  eventToEdit?: CustomEventRecord | null;
}

/** The dialog is mounted while open, so each opening starts from the event it edits. */
export default function CustomEventModal({ isOpen, ...props }: CustomEventModalProps) {
  return <AnimatePresence>{isOpen && <EventDialog {...props} />}</AnimatePresence>;
}

function EventDialog({
  onClose,
  onSuccess,
  eventToEdit,
}: Omit<CustomEventModalProps, "isOpen">) {
  const t = useTranslations("customEvents");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState(eventToEdit?.name || "");
  const [eventDate, setEventDate] = useState(eventToEdit?.event_date || "");
  const [location, setLocation] = useState(eventToEdit?.location || "");
  const [content, setContent] = useState(eventToEdit?.content || "");
  const [isLunar, setIsLunar] = useState(!!(eventToEdit?.lunar_month && eventToEdit?.lunar_day));
  const [lunarMonth, setLunarMonth] = useState(eventToEdit?.lunar_month?.toString() || "");
  const [lunarDay, setLunarDay] = useState(eventToEdit?.lunar_day?.toString() || "");

  // Prevent background scrolling when modal is open
  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "unset";
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const lm = isLunar ? parseInt(lunarMonth) : null;
      const ld = isLunar ? parseInt(lunarDay) : null;
      const payload = {
        name,
        event_date: isLunar ? (eventDate || null) : eventDate,
        location: location || null,
        content: content || null,
        lunar_month: lm || null,
        lunar_day: ld || null,
      };

      let response;
      if (eventToEdit) {
        response = await apiClient.patch(`/api/v1/events/${eventToEdit.id}`, payload);
      } else {
        response = await apiClient.post("/api/v1/events", payload);
      }

      if (response.error) {
        throw new Error(response.error.message || t("saveError"));
      }

      onSuccess();
      onClose();
    } catch (err) {
      console.error(err);
      if (err instanceof Error) {
        setError(err.message || t("saveError"));
      } else {
        setError(t("saveError"));
      }
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!eventToEdit) return;
    if (!window.confirm(t("deleteConfirmation"))) return;

    setLoading(true);
    setError(null);
    try {
      const response = await apiClient.delete(`/api/v1/events/${eventToEdit.id}`);

      if (response.error) {
        throw new Error(response.error.message || t("deleteError"));
      }

      onSuccess();
      onClose();
    } catch (err) {
      console.error(err);
      if (err instanceof Error) {
        setError(err.message || t("deleteError"));
      } else {
        setError(t("deleteError"));
      }
    } finally {
      setLoading(false);
    }
  };

  const formSectionVariants: Variants = {
    hidden: { opacity: 0, y: 10 },
    show: {
      opacity: 1,
      y: 0,
      transition: { type: "spring", stiffness: 300, damping: 24 },
    },
  };

  const inputClasses =
    "bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 placeholder-stone-500 block w-full rounded-xl border border-stone-300 dark:border-stone-600 shadow-sm focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 focus:bg-white dark:focus:bg-stone-800 text-sm px-4 py-3 transition-all outline-none! dark:placeholder-stone-400";

  return (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-100 flex items-center justify-center p-4 sm:p-6 bg-stone-900/40 backdrop-blur-sm"
        >
          {/* Click-away backdrop */}
          <div className="absolute inset-0 cursor-pointer" onClick={onClose} />

          {/* Modal Content */}
          <motion.div
            initial={{ scale: 0.95, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.95, opacity: 0, y: 20 }}
            transition={{ type: "spring", stiffness: 350, damping: 25 }}
            className="relative bg-white/95 dark:bg-stone-800/95 backdrop-blur-2xl rounded-3xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col border border-stone-200 dark:border-stone-700"
          >
            {/* Sticky Header Actions */}
            <div className="absolute top-4 right-4 sm:top-5 sm:right-5 z-20 flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="size-10 flex items-center justify-center bg-stone-100/80 text-stone-600 rounded-full hover:bg-stone-200 hover:text-stone-900 shadow-sm border border-stone-200/50 transition-colors dark:bg-stone-700/80 dark:text-stone-300 dark:hover:bg-stone-600 dark:hover:text-stone-100 dark:border-stone-700/50"
                aria-label={t("close")}
              >
                <X className="size-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto custom-scrollbar px-4 sm:px-8 pt-16 pb-8">
              <h2 className="text-xl font-serif font-bold text-stone-800 dark:text-stone-100 mb-6">
                {eventToEdit ? t("editTitle") : t("createTitle")}
              </h2>

              <AnimatePresence>
                {error && (
                  <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    className="mb-6 p-4 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-sm font-medium flex items-start gap-3 shadow-sm dark:bg-rose-900/30 dark:border-rose-800 dark:text-rose-300"
                  >
                    <Warning weight="duotone" className="size-5 shrink-0 mt-0.5" />
                    <p>{error}</p>
                  </motion.div>
                )}
              </AnimatePresence>

              <form onSubmit={handleSubmit} className="space-y-6">
                <motion.div
                  variants={formSectionVariants}
                  initial="hidden"
                  animate="show"
                  className="bg-white/80 dark:bg-stone-800/80 p-5 sm:p-6 rounded-2xl shadow-sm border border-stone-200/80 dark:border-stone-700 space-y-5"
                >
                  <div>
                    <label className="block text-sm font-semibold text-stone-700 dark:text-stone-200 mb-1.5">
                      {t("name")} <span className="text-rose-500">*</span>
                    </label>
                    <input
                      required
                      type="text"
                      className={inputClasses}
                      placeholder={t("namePlaceholder")}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                    />
                  </div>

                  {/* Lunar toggle */}
                  <div className="flex items-center gap-3">
                    <label className="flex items-center gap-2 text-sm text-stone-600 cursor-pointer select-none dark:text-stone-300">
                      <input
                        type="checkbox"
                        checked={isLunar}
                        onChange={(e) => setIsLunar(e.target.checked)}
                        className="rounded text-amber-600 focus:ring-teal-500 cursor-pointer size-4 dark:text-amber-400"
                      />
                      <Moon weight="duotone" className="size-4 text-teal-500" />
                      {t("repeatLunar")}
                    </label>
                  </div>

                  {isLunar ? (
                    <div>
                      <label className="block text-sm font-semibold text-stone-700 dark:text-stone-200 mb-1.5">
                        {t("lunarDate")} <span className="text-rose-500">*</span>
                      </label>
                      <div className="flex gap-3">
                        <div className="flex-1">
                          <label className="block text-xs text-stone-500 mb-1 dark:text-stone-400">{t("lunarMonth")}</label>
                          <input
                            required={isLunar}
                            type="number"
                            min={1}
                            max={12}
                            className={inputClasses}
                            placeholder={t("month")}
                            value={lunarMonth}
                            onChange={(e) => setLunarMonth(e.target.value)}
                          />
                        </div>
                        <div className="flex-1">
                          <label className="block text-xs text-stone-500 mb-1 dark:text-stone-400">{t("lunarDay")}</label>
                          <input
                            required={isLunar}
                            type="number"
                            min={1}
                            max={30}
                            className={inputClasses}
                            placeholder={t("day")}
                            value={lunarDay}
                            onChange={(e) => setLunarDay(e.target.value)}
                          />
                        </div>
                      </div>
                      <p className="text-xs text-stone-400 mt-1.5">
                        {t("lunarDateHelp")}
                      </p>
                    </div>
                  ) : (
                    <div>
                      <label className="block text-sm font-semibold text-stone-700 dark:text-stone-200 mb-1.5">
                        {t("solarDate")}{" "}
                        <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative">
                        <CalendarIcon weight="duotone" className="absolute left-4 top-1/2 -translate-y-1/2 size-4 text-stone-400" />
                        <input
                          required={!isLunar}
                          type="date"
                          className={`${inputClasses} pl-11`}
                          value={eventDate}
                          onChange={(e) => setEventDate(e.target.value)}
                        />
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="block text-sm font-semibold text-stone-700 dark:text-stone-200 mb-1.5">
                      {t("location")}
                    </label>
                    <div className="relative">
                      <MapPin weight="duotone" className="absolute left-4 top-1/2 -translate-y-1/2 size-4 text-stone-400" />
                      <input
                        type="text"
                        className={`${inputClasses} pl-11`}
                        placeholder={t("locationPlaceholder")}
                        value={location}
                        onChange={(e) => setLocation(e.target.value)}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-stone-700 dark:text-stone-200 mb-1.5">
                      {t("details")}
                    </label>
                    <div className="relative">
                      <AlignLeft weight="duotone" className="absolute left-4 top-4 size-4 text-stone-400" />
                      <textarea
                        rows={3}
                        className={`${inputClasses} pl-11 resize-none custom-scrollbar`}
                        placeholder={t("detailsPlaceholder")}
                        value={content}
                        onChange={(e) => setContent(e.target.value)}
                      />
                    </div>
                  </div>
                </motion.div>

                <motion.div
                  variants={formSectionVariants}
                  initial="hidden"
                  animate="show"
                  transition={{ delay: 0.1 }}
                  className="flex justify-between items-center gap-4 pt-4 sm:pt-6"
                >
                  {eventToEdit ? (
                    <button
                      type="button"
                      onClick={handleDelete}
                      disabled={loading}
                      className="flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-rose-600 bg-rose-50 hover:bg-rose-100 rounded-xl transition-colors disabled:opacity-50 border border-rose-200/50 dark:text-rose-400 dark:bg-rose-900/30 dark:hover:bg-rose-900/40 dark:border-rose-800/50"
                    >
                      {t("delete")}
                    </button>
                  ) : (
                    <div /> /* Empty div to push right buttons to end */
                  )}

                  <div className="flex gap-3">
                    <button
                      type="button"
                      onClick={onClose}
                      disabled={loading}
                      className="btn"
                    >
                      {t("cancel")}
                    </button>
                    <button
                      type="submit"
                      disabled={loading}
                      className="btn-primary"
                    >
                      {loading && <CircleNotch className="size-4 animate-spin" />}
                      {loading ? t("saving") : t("save")}
                    </button>
                  </div>
                </motion.div>
              </form>
            </div>
          </motion.div>
        </motion.div>
  );
}
