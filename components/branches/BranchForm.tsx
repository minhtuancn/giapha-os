"use client";

import { X } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { type FormEvent, useState } from "react";
import { StoredIcon } from "@/components/icons";
import SearchSelect, { peopleChoices } from "@/components/SearchSelect";
import type { BranchPerson, BranchRow } from "@/lib/branches/summary";
import { apiClient } from "@/utils/api/client";
import { readableError } from "@/utils/readableError";

const COLORS = ["#ef4444", "#f97316", "#eab308", "#22c55e", "#06b6d4", "#3b82f6", "#8b5cf6", "#ec4899", "#78716c", "#1e293b"];
const ICONS = ["🌿", "🌳", "🌲", "🍃", "🌺", "🌸", "🌻", "🌾", "⭐", "🌙", "☀️", "🪷", "🏔️", "🌊", "🔥", "💎"];
const LABEL = "mb-1 block text-base font-semibold text-stone-800 dark:text-stone-100";

interface BranchFormProps {
  /** Left out for a new one, which is placed after the others. */
  branch?: BranchRow;
  order?: number;
  people: Pick<BranchPerson, "id" | "full_name" | "birth_year">[];
  onDone: () => void;
  onCancel: () => void;
}

export default function BranchForm({ branch, order = 0, people, onDone, onCancel }: BranchFormProps) {
  const t = useTranslations("branches");
  const tCommon = useTranslations("common");
  const [name, setName] = useState(branch?.name ?? "");
  const [description, setDescription] = useState(branch?.description ?? "");
  const [root, setRoot] = useState(branch?.root_person_id ?? "");
  const [color, setColor] = useState(branch ? (branch.color ?? "") : COLORS[order % COLORS.length]);
  const [icon, setIcon] = useState(branch?.icon ?? ICONS[0]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    const values = { name: name.trim(), description: description.trim() || null, root_person_id: root || null, color: color || null, icon };
    const answer = branch
      ? await apiClient.patch(`/api/v1/branches/${branch.id}`, values)
      : await apiClient.post("/api/v1/branches", { ...values, display_order: order });
    setSaving(false);
    if (answer.error) setError(readableError(answer.error, tCommon("actionFailed")));
    else onDone();
  };

  return (
    <form onSubmit={save} aria-label={branch ? t("editTitle", { name: branch.name }) : t("addNew")} className="card-base space-y-4 p-4 sm:p-6">
      <h2 className="font-serif text-lg font-bold text-stone-900 dark:text-stone-100">{branch ? t("editTitle", { name: branch.name }) : t("addNew")}</h2>
      <label className="block">
        <span className={LABEL}>{t("name")}</span>
        <input required maxLength={120} value={name} onChange={(event) => setName(event.target.value)} placeholder={t("namePlaceholder")} className="input-base min-h-11 w-full text-base" />
      </label>
      <div>
        <span className={LABEL}>{t("rootPerson")}</span>
        <SearchSelect label={t("rootPerson")} value={root} onChange={setRoot} options={peopleChoices(people)} empty={t("noRootPerson")} className="input-base min-h-11 w-full text-base" />
        <p className="mt-1 text-sm text-stone-600 dark:text-stone-300">{t("rootPersonHint")}</p>
      </div>
      <label className="block">
        <span className={LABEL}>{t("descriptionLabel")}</span>
        <textarea rows={2} maxLength={1000} value={description} onChange={(event) => setDescription(event.target.value)} className="input-base w-full text-base" />
      </label>
      <fieldset>
        <legend className={LABEL}>{t("color")}</legend>
        <div className="flex flex-wrap gap-1">
          {["", ...COLORS].map((one, index) => (
            <button key={one || "none"} type="button" aria-pressed={color === one} aria-label={one ? t("colorNumber", { number: index }) : t("noColor")} onClick={() => setColor(one)} className={`flex size-11 items-center justify-center rounded-full border-2 ${color === one ? "border-teal-700 dark:border-teal-300" : "border-transparent"}`}>
              <span className="flex size-7 items-center justify-center rounded-full border border-stone-300 text-stone-500 dark:border-stone-600" style={{ backgroundColor: one || undefined }}>{!one && <X weight="bold" className="size-3.5" aria-hidden="true" />}</span>
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className={LABEL}>{t("icon")}</legend>
        <div className="flex flex-wrap gap-1">
          {ICONS.map((one, index) => (
            <button key={one} type="button" aria-pressed={icon === one} aria-label={t("iconNumber", { number: index + 1 })} onClick={() => setIcon(one)} className={`flex size-11 items-center justify-center rounded-xl border-2 ${icon === one ? "border-teal-700 bg-teal-50 dark:border-teal-300 dark:bg-teal-900/40" : "border-transparent hover:bg-stone-100 dark:hover:bg-stone-700"}`}>
              <StoredIcon icon={one} className="size-6 text-teal-700 dark:text-teal-300" />
            </button>
          ))}
        </div>
      </fieldset>
      {error && <p role="alert" className="text-base text-rose-700 dark:text-rose-300">{error}</p>}
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" onClick={onCancel} className="btn min-h-11">{tCommon("cancel")}</button>
        <button type="submit" disabled={saving || !name.trim()} className="btn-primary min-h-11">{tCommon("save")}</button>
      </div>
    </form>
  );
}
