"use client";

import {Copy, ShieldWarning, X} from "@phosphor-icons/react"
import { useState } from "react";
import { useTranslations } from "next-intl";
import { apiClient } from "@/utils/api/client";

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
  /** Shown to editors: the two records are made one, and the page is read again. */
  onMerged?: () => void;
}

export default function DuplicateResultsModal({
  open,
  onClose,
  candidates,
  onIgnore,
  onMerged,
}: DuplicateResultsModalProps) {
  const t = useTranslations("featureUi");
  const why = useTranslations("assistant.saveError");
  const [ignored, setIgnored] = useState<Set<string>>(new Set());
  const [asking, setAsking] = useState<string | null>(null);
  const [merging, setMerging] = useState(false);
  const [told, setTold] = useState<Record<string, string>>({});

  const merge = async (pair: DuplicateCandidate, keep: DuplicateCandidate["a"], drop: DuplicateCandidate["a"]) => {
    const key = `${pair.a.id}-${pair.b.id}`;
    setMerging(true);
    const { error } = await apiClient.post("/api/v1/persons/merge", { keep_id: keep.id, drop_id: drop.id });
    setMerging(false);
    const known = ["LINKED", "LINE", "PARENTS", "GRAVES", "FORBIDDEN"].find((code) => code === error?.code);
    if (error) return setTold((before) => ({ ...before, [key]: why(known ?? "OTHER") }));
    setTold((before) => ({ ...before, [key]: t("mergeDone", { name: drop.full_name, kept: keep.full_name }) }));
    setIgnored((before) => new Set(before).add(key));
    setAsking(null);
    onMerged?.();
  };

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
                {told[`${c.a.id}-${c.b.id}`] && <p role="status" className="text-sm text-amber-800 dark:text-amber-300">{told[`${c.a.id}-${c.b.id}`]}</p>}
                {onMerged && asking !== `${c.a.id}-${c.b.id}` && (
                  <button type="button" onClick={() => setAsking(`${c.a.id}-${c.b.id}`)} className="btn-secondary min-h-11 text-sm">
                    {t("mergePair")}
                  </button>
                )}
                {onMerged && asking === `${c.a.id}-${c.b.id}` && (
                  <div className="space-y-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-950 dark:bg-amber-900/30 dark:text-amber-100">
                    <p>{t("mergeQuestion")}</p>
                    <div className="flex flex-wrap gap-2">
                      {[[c.a, c.b], [c.b, c.a]].map(([keep, drop]) => (
                        <button key={keep.id} type="button" disabled={merging} onClick={() => void merge(c, keep, drop)} className="btn-primary min-h-11 text-sm disabled:opacity-50">
                          {t("mergeKeep", { name: `${keep.full_name}${keep.birth_year ? ` (${keep.birth_year})` : ""}` })}
                        </button>
                      ))}
                      <button type="button" disabled={merging} onClick={() => setAsking(null)} className="btn-secondary min-h-11 text-sm">{t("close")}</button>
                    </div>
                  </div>
                )}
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
