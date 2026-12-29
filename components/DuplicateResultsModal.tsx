"use client";

import {Copy, ShieldWarning, X} from "@phosphor-icons/react"
import { useState } from "react";
import { useTranslations } from "next-intl";

export interface DuplicateCandidate {
  a: { id: string; full_name: string; birth_year: number | null; gender: string | null };
  b: { id: string; full_name: string; birth_year: number | null; gender: string | null };
  score: number;
  reasons: string[];
}

interface DuplicateResultsModalProps {
  open: boolean;
  onClose: () => void;
  candidates: DuplicateCandidate[];
  onIgnore?: (pair: DuplicateCandidate) => void;
}

export default function DuplicateResultsModal({
  open,
  onClose,
  candidates,
  onIgnore,
}: DuplicateResultsModalProps) {
  const t = useTranslations("featureUi");
  const [ignored, setIgnored] = useState<Set<string>>(new Set());

  if (!open) return null;

  const visible = candidates.filter(
    (c) => !ignored.has(`${c.a.id}-${c.b.id}`),
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-stone-800 rounded-2xl shadow-2xl border border-stone-200 dark:border-stone-700 w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-stone-100 dark:border-stone-700">
          <div className="flex items-center gap-2">
            <ShieldWarning weight="duotone" className="size-5 text-amber-600 dark:text-amber-400" />
            <span className="font-semibold text-stone-800 dark:text-stone-100">
              {t("duplicateTitle", { count: visible.length })}
            </span>
          </div>
          <button
            onClick={onClose}
            className="text-stone-500 dark:text-stone-400 hover:text-stone-600 transition-colors dark:hover:text-stone-300"
            aria-label={t("close")}
          >
            <X className="size-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
          {visible.length === 0 ? (
            <p className="text-center text-stone-500 dark:text-stone-400 text-sm py-10">
              {t("noDuplicatePairs")}
            </p>
          ) : (
            visible.map((c) => (
              <div
                key={`${c.a.id}-${c.b.id}`}
                className="border border-stone-200 dark:border-stone-700 rounded-xl p-4 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <div className="text-sm">
                    <span className="font-medium text-stone-800 dark:text-stone-100">
                      {c.a.full_name}
                    </span>
                    <span className="text-stone-500 dark:text-stone-400"> ↔ </span>
                    <span className="font-medium text-stone-800 dark:text-stone-100">
                      {c.b.full_name}
                    </span>
                  </div>
                  <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 dark:bg-teal-900/30 dark:text-teal-300">
                    {(c.score * 100).toFixed(0)}%
                  </span>
                </div>
                <div className="flex flex-wrap gap-1">
                  {c.reasons.map((r, i) => (
                    <span
                      key={i}
                      className="text-xs px-1.5 py-0.5 rounded bg-stone-100 dark:bg-stone-700 text-stone-500 dark:text-stone-400"
                    >
                      {r}
                    </span>
                  ))}
                </div>
                {onIgnore && (
                  <button
                    onClick={() => {
                      setIgnored((prev) => new Set(prev).add(`${c.a.id}-${c.b.id}`));
                      onIgnore(c);
                    }}
                    className="text-xs text-stone-500 dark:text-stone-400 hover:text-stone-600 flex items-center gap-1 dark:hover:text-stone-300"
                  >
                    <Copy className="size-3" /> {t("ignoreDuplicatePair")}
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
