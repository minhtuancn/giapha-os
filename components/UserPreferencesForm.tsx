"use client";

import { saveUserPreferences } from "@/app/dashboard/preferences/actions";
import { CircleNotch, FloppyDisk, CheckCircle } from "@phosphor-icons/react"
import { useTranslations } from "next-intl";
import { useState } from "react";
import { readableError } from "@/utils/readableError";

interface Person {
  id: string;
  full_name: string;
  birth_year: number | null;
  generation: number | null;
}

interface Branch {
  id: string;
  name: string;
}

interface UserPrefs {
  default_root_person_id?: string | null;
  default_branch_id?: string | null;
  default_generation_from?: number | null;
}

interface UserPreferencesFormProps {
  persons: Person[];
  branches: Branch[];
  initialPrefs: UserPrefs | null;
}

export default function UserPreferencesForm({
  persons,
  branches,
  initialPrefs,
}: UserPreferencesFormProps) {
  const t = useTranslations("preferences");
  const tCommon = useTranslations("common");
  const [rootPersonId, setRootPersonId] = useState(initialPrefs?.default_root_person_id ?? "");
  const [branchId, setBranchId] = useState(initialPrefs?.default_branch_id ?? "");
  const [generationFrom, setGenerationFrom] = useState<number | "">(
    initialPrefs?.default_generation_from ?? ""
  );
  const [loading, setLoading] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const inputClasses =
    "bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 placeholder-stone-400 block w-full rounded-xl border border-stone-300 shadow-sm focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 text-sm px-4 py-2.5 transition-all outline-none! dark:border-stone-600";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSaved(false);
    try {
      await saveUserPreferences({
        default_root_person_id: rootPersonId || null,
        default_branch_id: branchId || null,
        default_generation_from: generationFrom === "" ? null : Number(generationFrom),
      });

      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (err) {
      setError(readableError(err, tCommon("actionFailed")));
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="bg-white/80 dark:bg-stone-800/80 p-6 rounded-2xl border border-stone-200 dark:border-stone-700 shadow-sm space-y-6">
      <div>
        <label className="block text-sm font-semibold text-stone-700 dark:text-stone-200 mb-1.5">
          {t("defaultRootPerson")}
        </label>
        <p className="text-xs text-stone-500 dark:text-stone-400 mb-2">{t("rootPersonHelp")}</p>
        <select
          value={rootPersonId}
          onChange={(e) => setRootPersonId(e.target.value)}
          className={`${inputClasses} appearance-none`}
        >
          <option value="">{t("systemDefaultRoot")}</option>
          {persons.map((p) => (
            <option key={p.id} value={p.id}>
              {p.full_name}
              {p.birth_year ? ` (${p.birth_year})` : ""}
              {p.generation != null ? t("generation", { generation: p.generation }) : ""}
            </option>
          ))}
        </select>
      </div>

      {branches.length > 0 && (
        <div>
          <label className="block text-sm font-semibold text-stone-700 dark:text-stone-200 mb-1.5">
            {t("defaultBranch")}
          </label>
          <p className="text-xs text-stone-500 dark:text-stone-400 mb-2">{t("branchHelp")}</p>
          <select
            value={branchId}
            onChange={(e) => setBranchId(e.target.value)}
            className={`${inputClasses} appearance-none`}
          >
            <option value="">{t("allBranches")}</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </select>
        </div>
      )}

      <div>
        <label className="block text-sm font-semibold text-stone-700 dark:text-stone-200 mb-1.5">
          {t("startGeneration")}
        </label>
        <p className="text-xs text-stone-500 dark:text-stone-400 mb-2">{t("startGenerationHelp")}</p>
        <input
          type="number"
          min="1"
          value={generationFrom}
          onChange={(e) => setGenerationFrom(e.target.value === "" ? "" : Number(e.target.value))}
          placeholder={t("startGenerationPlaceholder")}
          className={inputClasses}
        />
      </div>

      {error && (
        <p className="text-rose-600 text-sm bg-rose-50 border border-rose-200 p-3 rounded-xl dark:text-rose-400 dark:bg-rose-900/30 dark:border-rose-800">{error}</p>
      )}

      <div className="flex items-center justify-between pt-2">
        {saved && (
          <p className="flex items-center gap-1.5 text-emerald-600 text-sm font-medium dark:text-emerald-400"><CheckCircle weight="duotone" className="size-5" /> {t("saveSuccess")}</p>
        )}
        <button type="submit" disabled={loading} className="btn-primary ml-auto">
          {loading ? <CircleNotch className="size-4 animate-spin" /> : <FloppyDisk weight="duotone" className="size-4" />}
          {t("save")}
        </button>
      </div>
    </form>
  );
}
