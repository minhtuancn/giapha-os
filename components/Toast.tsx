"use client";

/**
 * Toast — reusable notification component
 *
 * Usage (inline state):
 *   const [toast, setToast] = useState<ToastData | null>(null);
 *   <Toast toast={toast} onClose={() => setToast(null)} />
 *
 * To auto-dismiss, call showToast("success", "Done!") with a 4s setTimeout.
 */

import { AnimatePresence, motion } from "framer-motion";
import {
  CheckCircle,
  XCircle,
  Info,
  WarningCircle,
  X,
} from "@phosphor-icons/react";
import { useEffect, useCallback } from "react";

export type ToastType = "success" | "error" | "info" | "warning";

export interface ToastData {
  type: ToastType;
  message: string;
  duration?: number; // ms, default 4000
}

interface ToastProps {
  toast: ToastData | null;
  onClose: () => void;
}

const TOAST_ICONS: Record<ToastType, React.ReactNode> = {
  success: <CheckCircle weight="duotone" className="size-5 text-emerald-500" />,
  error: <XCircle weight="duotone" className="size-5 text-rose-500" />,
  info: <Info weight="duotone" className="size-5 text-teal-500" />,
  warning: (
    <WarningCircle weight="duotone" className="size-5 text-amber-500" />
  ),
};

const TOAST_STYLES: Record<ToastType, string> = {
  success:
    "bg-emerald-50 dark:bg-emerald-900/40 border-emerald-200 dark:border-emerald-800",
  error:
    "bg-rose-50 dark:bg-rose-900/40 border-rose-200 dark:border-rose-800",
  info: "bg-teal-50 dark:bg-teal-900/40 border-teal-200 dark:border-teal-800",
  warning:
    "bg-amber-50 dark:bg-amber-900/40 border-amber-200 dark:border-amber-800",
};

export default function Toast({ toast, onClose }: ToastProps) {
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === "Escape" && toast) onClose();
    },
    [toast, onClose],
  );

  useEffect(() => {
    if (!toast) return;
    const duration = toast.duration ?? 4000;
    const timer = setTimeout(onClose, duration);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [toast, onClose, handleKeyDown]);

  return (
    <AnimatePresence>
      {toast && (
        <motion.div
          role="alert"
          aria-live="polite"
          initial={{ opacity: 0, x: 80, scale: 0.95 }}
          animate={{ opacity: 1, x: 0, scale: 1 }}
          exit={{ opacity: 0, x: 80, scale: 0.95 }}
          transition={{
            type: "spring",
            stiffness: 400,
            damping: 30,
          }}
          className={`fixed top-5 right-5 z-[9999] flex items-center gap-3 px-4 py-3.5 rounded-xl border shadow-lg backdrop-blur-sm ${TOAST_STYLES[toast.type]} max-w-sm w-full sm:w-auto`}
        >
          {TOAST_ICONS[toast.type]}
          <p className="text-sm font-medium text-stone-800 dark:text-stone-200 flex-1">
            {toast.message}
          </p>
          <button
            onClick={onClose}
            className="shrink-0 p-1 rounded-lg text-stone-500 dark:text-stone-400 hover:text-stone-600 dark:hover:text-stone-300 hover:bg-stone-200/50 dark:hover:bg-stone-700/50 transition-colors"
            aria-label="Close notification"
          >
            <X weight="bold" className="size-4" />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
