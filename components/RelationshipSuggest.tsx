"use client";

import { useState } from "react";
import { apiClient } from "@/utils/api/client";
import { useTranslations } from "next-intl";
import {Brain, CaretDown, ArrowClockwise} from "@phosphor-icons/react"
import { readableError } from "@/utils/readableError";

interface PersonOption {
  id: string;
  full_name: string;
  gender: string | null;
  birth_year: number | null;
}

interface RelationshipSuggestProps {
  persons: PersonOption[];
}

export default function RelationshipSuggest({ persons }: RelationshipSuggestProps) {
  const t = useTranslations("aiRelationship");
  const [personAId, setPersonAId] = useState("");
  const [personBId, setPersonBId] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{
    relationship: string;
    aCallsB: string;
    bCallsA: string;
    description: string;
    distance: number;
    explanation: string | null;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSuggest = async () => {
    if (!personAId || !personBId) return;
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const res = await apiClient.post("/api/v1/ai/suggest-relationship", {
        personAId,
        personBId,
      });
      if (res.error) {
        setError(readableError(res.error, t("requestError")));
        return;
      }
      setResult(res.data as any);
    } catch (e) {
      setError(readableError(e, t("unknownError")));
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setPersonAId("");
    setPersonBId("");
    setResult(null);
    setError(null);
  };

  return (
    <div className="space-y-6">
      {/* Person selection */}
      <div className="bg-white dark:bg-stone-800 rounded-2xl border border-stone-200 dark:border-stone-700 shadow-sm p-6 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <label
              htmlFor="personA"
              className="block text-sm font-medium text-stone-600 dark:text-stone-300"
            >
              {t("personA")}
            </label>
            <div className="relative">
              <select
                id="personA"
                value={personAId}
                onChange={(e) => setPersonAId(e.target.value)}
                className="w-full appearance-none rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2.5 pr-8 text-sm text-stone-800 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
              >
                <option value="">{t("selectPersonA")}</option>
                {persons.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.full_name}
                    {p.birth_year ? ` (${p.birth_year})` : ""}
                    {p.gender ? ` · ${p.gender === "male" ? t("male") : p.gender === "female" ? t("female") : t("other")}` : ""}
                  </option>
                ))}
              </select>
              <CaretDown weight="bold" className="absolute right-2.5 top-1/2 -translate-y-1/2 size-4 text-stone-500 dark:text-stone-400 pointer-events-none" />
            </div>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="personB"
              className="block text-sm font-medium text-stone-600 dark:text-stone-300"
            >
              {t("personB")}
            </label>
            <div className="relative">
              <select
                id="personB"
                value={personBId}
                onChange={(e) => setPersonBId(e.target.value)}
                className="w-full appearance-none rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2.5 pr-8 text-sm text-stone-800 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
              >
                <option value="">{t("selectPersonB")}</option>
                {persons.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.full_name}
                    {p.birth_year ? ` (${p.birth_year})` : ""}
                    {p.gender ? ` · ${p.gender === "male" ? t("male") : p.gender === "female" ? t("female") : t("other")}` : ""}
                  </option>
                ))}
              </select>
              <CaretDown weight="bold" className="absolute right-2.5 top-1/2 -translate-y-1/2 size-4 text-stone-500 dark:text-stone-400 pointer-events-none" />
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handleSuggest}
            disabled={!personAId || !personBId || loading}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-600 text-white text-sm font-medium hover:bg-teal-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {loading ? (
              <ArrowClockwise className="size-4 animate-spin" />
            ) : (
              <Brain weight="duotone" className="size-4" />
            )}
            {loading ? t("analyzing") : t("suggest")}
          </button>
          <button
            onClick={handleReset}
            disabled={loading}
            className="px-4 py-2.5 text-sm text-stone-500 hover:text-stone-700 transition-colors disabled:opacity-50 dark:text-stone-400 dark:hover:text-stone-200"
          >
            {t("reset")}
          </button>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="bg-rose-50 dark:bg-rose-900/20 border border-rose-200 dark:border-rose-800 rounded-xl p-4 text-sm text-rose-700 dark:text-rose-400">
          {error}
        </div>
      )}

      {/* Result */}
      {result && (
        <div className="bg-white dark:bg-stone-800 rounded-2xl border border-stone-200 dark:border-stone-700 shadow-sm overflow-hidden">
          {/* Relationship badge */}
          <div className="bg-gradient-to-r from-teal-50 to-teal-100 dark:from-teal-900/30 dark:to-teal-900/30 px-6 py-5">
            <div className="flex items-center gap-3 mb-2">
              <span className="px-3 py-1 rounded-full bg-teal-600 text-white text-sm font-bold">
                {result.aCallsB}
              </span>
              <span className="text-stone-500 dark:text-stone-400 text-sm">↔</span>
              <span className="px-3 py-1 rounded-full bg-teal-600 text-white text-sm font-bold">
                {result.bCallsA}
              </span>
            </div>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              {result.description} · {t("distance", { count: result.distance })}
            </p>
          </div>

          {/* AI explanation */}
          <div className="px-6 py-5">
            <div className="flex items-center gap-2 mb-3">
              <div className="size-6 rounded-full bg-teal-100 dark:bg-teal-900/50 flex items-center justify-center">
                <Brain weight="duotone" className="size-3.5 text-teal-600 dark:text-teal-400" />
              </div>
              <span className="text-xs font-medium text-stone-500 dark:text-stone-400 uppercase tracking-wide">
                {t("aiExplanation")}
              </span>
            </div>
            <p className="text-stone-700 dark:text-stone-200 text-sm leading-relaxed">
              {result.explanation ?? t("noExplanation")}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
