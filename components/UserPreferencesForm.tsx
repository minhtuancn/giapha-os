"use client";

import { saveUserPreferences } from "@/app/dashboard/preferences/actions";
import SearchSelect, { peopleChoices } from "@/components/SearchSelect";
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
  kinship_region?: string | null;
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
  const [region, setRegion] = useState(initialPrefs?.kinship_region ?? "");
  const [loading, setLoading] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const inputClasses =
    "bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 placeholder-stone-400 block w-full rounded-xl border border-stone-300 shadow-sm focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 px-4 py-2.5 transition-all outline-none! min-h-11 text-base dark:border-stone-600";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSaved(false);
    try {
      await saveUserPreferences({
        default_root_person_id: rootPersonId || null,
        default_branch_id: branchId || null,
        kinship_region: region || null,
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
    <form onSubmit={handleSubmit} className="space-y-6">
      <div>
        <label className="mb-1.5 block text-base font-semibold text-stone-800 dark:text-stone-100">
          {t("defaultRootPerson")}
        </label>
        <p className="mb-2 text-sm text-stone-600 dark:text-stone-300">{t("rootPersonHelp")}</p>
        <SearchSelect label={t("defaultRootPerson")} value={rootPersonId} onChange={setRootPersonId} options={peopleChoices(persons)} empty={t("systemDefaultRoot")} className={inputClasses} />
      </div>

      {branches.length > 0 && (
        <div>
          <label className="mb-1.5 block text-base font-semibold text-stone-800 dark:text-stone-100">
            {t("defaultBranch")}
          </label>
          <p className="mb-2 text-sm text-stone-600 dark:text-stone-300">{t("branchHelp")}</p>
          <SearchSelect label={t("defaultBranch")} value={branchId} onChange={setBranchId} options={branches.map(({ id, name }) => ({ value: id, label: name }))} empty={t("allBranches")} className={inputClasses} />
        </div>
      )}

      <div>
        <label htmlFor="kinship-region" className="mb-1.5 block text-base font-semibold text-stone-800 dark:text-stone-100">
          {t("kinshipRegion")}
        </label>
        <p className="mb-2 text-sm text-stone-600 dark:text-stone-300">{t("kinshipRegionHelp")}</p>
        <select id="kinship-region" value={region} onChange={(event) => setRegion(event.target.value)} className={`${inputClasses} min-h-11`}>
          <option value="">{t("regionFamily")}</option>
          {(["bac", "trung", "nam"] as const).map((value) => (
            <option key={value} value={value}>
              {t(`regions.${value}`)}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <p className="text-rose-600 text-sm bg-rose-50 border border-rose-200 p-3 rounded-xl dark:text-rose-400 dark:bg-rose-900/30 dark:border-rose-800">{error}</p>
      )}

      <div className="flex items-center justify-between pt-2">
        {saved && (
          <p className="flex items-center gap-1.5 text-emerald-600 text-sm font-medium dark:text-emerald-400"><CheckCircle weight="duotone" className="size-5" /> {t("saveSuccess")}</p>
        )}
        <button type="submit" disabled={loading} className="btn-primary ml-auto min-h-11">
          {loading ? <CircleNotch className="size-4 animate-spin" /> : <FloppyDisk weight="duotone" className="size-4" />}
          {t("save")}
        </button>
      </div>
    </form>
  );
}
