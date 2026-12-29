"use client";

/**
 * ConfirmModal — reusable confirmation dialog with backdrop.
 *
 * import ConfirmModal from "@/components/ConfirmModal";
 *
 * const [show, setShow] = useState(false);
 * <ConfirmModal
 *   open={show}
 *   onClose={() => setShow(false)}
 *   onConfirm={() => { doThing(); setShow(false); }}
 *   title="Xác nhận"
 *   description="Bạn có chắc chắn?"
 *   confirmText="Xóa"
 *   variant="danger"
 * />
 */

import { useTranslations } from "next-intl";
import { AnimatePresence, motion } from "framer-motion";
import { WarningCircle, X } from "@phosphor-icons/react";
import { useEffect, useCallback } from "react";
import { createPortal } from "react-dom";

interface ConfirmModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description?: string;
  confirmText?: string;
  cancelText?: string;
  variant?: "primary" | "danger";
  loading?: boolean;
}

export default function ConfirmModal({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmText,
  cancelText,
  variant = "primary",
  loading = false,
}: ConfirmModalProps) {
  const t = useTranslations("actions");
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === "Escape" && !loading) onClose();
    },
    [loading, onClose],
  );

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleKeyDown]);

  const confirmColors =
    variant === "danger"
      ? "bg-rose-600 hover:bg-rose-700 dark:bg-rose-500 dark:hover:bg-rose-600 focus:ring-rose-500 text-white"
      : "bg-teal-600 hover:bg-teal-700 dark:hover:bg-teal-500 focus:ring-teal-500 text-white";

  if (typeof document === "undefined") return null;

  // On the page itself, or a sticky bar beside the caller would lie on top of it.
  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[9998] flex items-center justify-center p-4">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            onClick={loading ? undefined : onClose}
          />

          {/* Modal */}
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-modal-title"
            initial={{ opacity: 0, scale: 0.92, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: 20 }}
            transition={{
              type: "spring",
              stiffness: 400,
              damping: 35,
            }}
            className="relative w-full max-w-sm bg-white dark:bg-stone-800 rounded-2xl shadow-2xl border border-stone-200 dark:border-stone-700 p-6"
          >
            {/* Close button */}
            <button
              onClick={onClose}
              disabled={loading}
              className="absolute top-4 right-4 p-1 rounded-lg text-stone-500 dark:text-stone-400 hover:text-stone-600 dark:hover:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-700 transition-colors disabled:opacity-50"
              aria-label="Close"
            >
              <X weight="bold" className="size-4" />
            </button>

            {/* Icon */}
            {variant === "danger" && (
              <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-rose-100 dark:bg-rose-900/50">
                <WarningCircle
                  weight="duotone"
                  className="size-6 text-rose-600 dark:text-rose-400"
                />
              </div>
            )}

            {/* Title */}
            <h3
              id="confirm-modal-title"
              className="text-lg font-bold text-stone-900 dark:text-stone-100 text-center"
            >
              {title}
            </h3>

            {/* Description */}
            {description && (
              <p className="mt-2 text-sm text-stone-500 dark:text-stone-400 text-center leading-relaxed">
                {description}
              </p>
            )}

            {/* Actions */}
            <div className="mt-6 flex items-center gap-3">
              <button
                onClick={onClose}
                disabled={loading}
                className="flex-1 rounded-xl border border-stone-200 dark:border-stone-600 bg-white dark:bg-stone-700 px-4 py-2.5 text-sm font-semibold text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-600 transition-colors disabled:opacity-50"
              >
                {cancelText ?? t("cancel")}
              </button>
              <button
                onClick={onConfirm}
                disabled={loading}
                className={`flex-1 rounded-xl px-4 py-2.5 text-sm font-bold transition-all duration-200 disabled:opacity-70 ${confirmColors} ${
                  loading ? "cursor-wait" : ""
                }`}
              >
                {loading ? (
                  <span className="flex items-center justify-center gap-2">
                    <svg
                      className="animate-spin size-4"
                      fill="none"
                      viewBox="0 0 24 24"
                    >
                      <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                      />
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                      />
                    </svg>
                    {t("processing")}
                  </span>
                ) : (
                  confirmText ?? t("confirm")
                )}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
