"use client";

import { AnimatePresence, motion } from "framer-motion";
import { GitMerge, X } from "@phosphor-icons/react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { Person, Relationship } from "@/types";
import type { KinshipTermsMap } from "@/utils/kinshipHelpers";

// Dynamic import with ssr:false — KinshipFinder uses useSearchParams() which
// must never run during SSR (it causes React hydration error #418). Loading it
// only on the client also avoids clobbering the tree page's own URL params.
const KinshipFinder = dynamic(
  () => import("@/components/KinshipFinder"),
  { ssr: false },
);

interface KinshipFinderModalProps {
  open: boolean;
  onClose: () => void;
  persons: Person[];
  relationships: Relationship[];
  terms?: KinshipTermsMap;
}

export default function KinshipFinderModal({
  open,
  onClose,
  persons,
  relationships,
  terms,
}: KinshipFinderModalProps) {
  const t = useTranslations("kinship");

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-6 bg-stone-950/50 backdrop-blur-sm"
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-label={t("title")}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="w-full max-w-2xl max-h-[85dvh] overflow-y-auto bg-stone-50 dark:bg-stone-900 rounded-3xl shadow-2xl border border-stone-200/60 dark:border-stone-700/60"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-4 bg-stone-50/90 dark:bg-stone-900/90 backdrop-blur-md border-b border-stone-200/60 dark:border-stone-700/60">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-amber-50 dark:bg-amber-900/30 rounded-xl text-amber-600 dark:text-amber-400">
                  <GitMerge weight="duotone" className="size-5" />
                </div>
                <div>
                  <h2 className="text-lg font-serif font-bold text-stone-800 dark:text-stone-100 leading-tight">
                    {t("title")}
                  </h2>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    {t("description")}
                  </p>
                </div>
              </div>
              <button
                onClick={onClose}
                aria-label={t("close")}
                className="flex items-center justify-center size-9 rounded-full text-stone-400 hover:text-stone-700 hover:bg-stone-200/70 dark:hover:text-stone-200 dark:hover:bg-stone-700 transition-colors"
              >
                <X className="size-5" />
              </button>
            </div>
            <div className="p-4 sm:p-6">
              <KinshipFinder persons={persons} relationships={relationships} terms={terms} />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
