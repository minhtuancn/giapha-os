"use client";

import { StoredIcon } from "@/components/icons";
import { apiClient } from "@/utils/api/client";
import { AnimatePresence, motion } from "framer-motion";
import { GitBranch, CircleNotch, Plus, Trash, UsersThree, ShareNetwork, X } from "@phosphor-icons/react"
import { useTranslations } from "next-intl";
import { useState } from "react";
import QRCodeSection from "./QRCodeSection";
import { readableError } from "@/utils/readableError";

const BRANCH_COLORS = [
  "#ef4444", "#f97316", "#eab308", "#22c55e", "#06b6d4",
  "#3b82f6", "#8b5cf6", "#ec4899", "#78716c", "#1e293b",
];
const BRANCH_ICONS = [
  "🌿", "🌳", "🌲", "🍃", "🌺", "🌸", "🌻", "🌾",
  "⭐", "🌙", "☀️", "🪷", "🏔️", "🌊", "🔥", "💎",
];

interface Branch {
  id: string;
  name: string;
  description: string | null;
  root_person_id: string | null;
  color: string | null;
  icon: string | null;
  created_at?: string;
  updated_at?: string;
}

interface Person {
  id: string;
  full_name: string;
  birth_year: number | null;
}

interface BranchManagerProps {
  initialBranches: Branch[];
  persons: Person[];
  publicShareEnabled?: boolean;
  publicShareToken?: string | null;
}

export default function BranchManager({
  initialBranches,
  persons,
  publicShareEnabled = false,
  publicShareToken = null,
}: BranchManagerProps) {
  const t = useTranslations("admin");
  const tCommon = useTranslations("common");
  const [branches, setBranches] = useState<Branch[]>(initialBranches);
  const [isAdding, setIsAdding] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [newName, setNewName] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newRootPersonId, setNewRootPersonId] = useState("");
  const [newColor, setNewColor] = useState(BRANCH_COLORS[0]);
  const [newIcon, setNewIcon] = useState(BRANCH_ICONS[0]);

  // Branch share: reuse the family public-share token and point the QR to the
  // public tree filtered to this branch (?branchId=...). No DB migration.
  const [shareBranch, setShareBranch] = useState<Branch | null>(null);

  const handleShare = (branch: Branch) => {
    if (!publicShareEnabled || !publicShareToken) {
      alert(t("branches.shareDisabledAlert"));
      return;
    }
    setShareBranch(branch);
  };

  const shareUrlFor = (branch: Branch) => {
    if (typeof window === "undefined" || !publicShareToken) return "";
    return `${window.location.protocol}//${window.location.host}/public/${publicShareToken}/tree?branchId=${branch.id}`;
  };

  const inputClasses =
    "bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 placeholder-stone-400 block w-full rounded-xl border border-stone-300 dark:border-stone-600 shadow-sm focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 text-sm px-4 py-2.5 transition-all outline-none!";

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const response = await apiClient.post("/api/v1/branches", {
        name: newName.trim(),
        description: newDescription.trim() || null,
        root_person_id: newRootPersonId || null,
        color: newColor,
        icon: newIcon,
      });

      if (response.error) {
        throw new Error(readableError(response.error, t("branches.addError")));
      }

      const newBranch = response.data as Branch;
      setBranches((prev) => [...prev, newBranch]);
      setNewName("");
      setNewDescription("");
      setNewRootPersonId("");
      setNewColor(BRANCH_COLORS[0]);
      setNewIcon(BRANCH_ICONS[0]);
      setIsAdding(false);
    } catch (err) {
      setError(readableError(err, tCommon("actionFailed")));
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(t("branches.deleteConfirm", { name }))) return;
    setLoading(true);
    setError(null);
    try {
      const response = await apiClient.delete(`/api/v1/branches/${id}`);
      if (response.error) {
        throw new Error(readableError(response.error, t("branches.deleteError")));
      }
      setBranches((prev) => prev.filter((b) => b.id !== id));
    } catch (err) {
      setError(readableError(err, tCommon("actionFailed")));
    } finally {
      setLoading(false);
    }
  };

  const rootPersonMap = Object.fromEntries(persons.map((p) => [p.id, p.full_name]));

  return (
    <div className="space-y-4">
      {error && (
        <div className="text-rose-700 text-sm bg-rose-50 border border-rose-200 p-3 rounded-xl dark:text-rose-300 dark:bg-rose-900/30 dark:border-rose-800">
          {error}
        </div>
      )}

      {branches.length === 0 && !isAdding && (
        <div className="text-center py-12 text-stone-400 bg-white/60 dark:bg-stone-800/60 rounded-2xl border border-stone-200 dark:border-stone-700 border-dashed">
          <GitBranch weight="duotone" className="size-10 mx-auto mb-3 opacity-30" />
          <p className="font-medium">{t("branches.empty")}</p>
          <p className="text-sm mt-1">{t("branches.emptyDescription")}</p>
        </div>
      )}

      <AnimatePresence mode="popLayout">
        {branches.map((branch) => (
          <motion.div
            key={branch.id}
            layout
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97 }}
            className="bg-white dark:bg-stone-800 rounded-2xl border border-stone-200 dark:border-stone-700 shadow-sm p-5 flex items-start gap-4"
          >
            <div
              className="p-2.5 rounded-xl shrink-0 flex items-center justify-center size-11"
              style={{
                backgroundColor: branch.color ? `${branch.color}18` : undefined,
                borderColor: branch.color ?? undefined,
                borderWidth: 1,
              }}
            >
              {branch.icon ? (
                <span style={{ color: branch.color ?? undefined }}><StoredIcon icon={branch.icon} className="size-5" /></span>
              ) : (
                <GitBranch weight="duotone" className="size-5" style={{ color: branch.color ?? undefined }} />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
                {branch.name}
                {branch.color && (
                  <span
                    className="inline-block size-3 rounded-full shrink-0"
                    style={{ backgroundColor: branch.color }}
                  />
                )}
              </h3>
              {branch.description && (
                <p className="text-sm text-stone-500 dark:text-stone-400 mt-0.5">{branch.description}</p>
              )}
              {branch.root_person_id && (
                <p className="text-xs text-stone-400 mt-1 flex items-center gap-1">
                  <UsersThree weight="duotone" className="size-3" />
                  {t("branches.rootPerson")}: {rootPersonMap[branch.root_person_id] ?? branch.root_person_id}
                </p>
              )}
            </div>
            <div className="flex flex-col items-center gap-2 shrink-0">
              <button
                onClick={() => handleShare(branch)}
                className="text-stone-300 hover:text-teal-600 transition-colors dark:hover:text-teal-400"
                title={t("branches.shareBranch")}
              >
                <ShareNetwork weight="duotone" className="size-4" />
              </button>
              <button
                onClick={() => handleDelete(branch.id, branch.name)}
                disabled={loading}
                className="text-stone-300 hover:text-rose-500 transition-colors"
                title={t("branches.delete")}
              >
                <Trash weight="duotone" className="size-4" />
              </button>
            </div>
          </motion.div>
        ))}
      </AnimatePresence>

      <AnimatePresence>
        {isAdding ? (
          <motion.form
            key="add-form"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -5 }}
            onSubmit={handleAdd}
            className="bg-amber-50/60 border border-amber-200/60 rounded-2xl p-5 space-y-4 dark:bg-amber-900/30 dark:border-amber-800/60"
          >
            <h4 className="font-semibold text-amber-900 flex items-center gap-2 dark:text-amber-300">
              <Plus className="size-4" /> {t("branches.addNew")}
            </h4>
            <div>
              <label className="block text-sm font-semibold text-stone-700 dark:text-stone-200 mb-1">
                {t("branches.name")} <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder={t("branches.namePlaceholder")}
                className={inputClasses}
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-stone-700 dark:text-stone-200 mb-1">
                {t("branches.description")}
              </label>
              <input
                type="text"
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                placeholder={t("branches.descriptionPlaceholder")}
                className={inputClasses}
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-stone-700 dark:text-stone-200 mb-1">
                {t("branches.rootPersonOptional")}
              </label>
              <select
                value={newRootPersonId}
                onChange={(e) => setNewRootPersonId(e.target.value)}
                className={`${inputClasses} appearance-none`}
              >
                <option value="">{t("branches.selectRootPerson")}</option>
                {persons.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.full_name}{p.birth_year ? ` (${p.birth_year})` : ""}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-semibold text-stone-700 dark:text-stone-200 mb-1">
                {t("branches.color")}
              </label>
              <div className="flex flex-wrap gap-2">
                {BRANCH_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setNewColor(c)}
                    className={`size-7 rounded-full border-2 transition-all ${
                      newColor === c ? "border-stone-800 scale-110 shadow-md" : "border-transparent"
                    }`}
                    style={{ backgroundColor: c }}
                    title={c}
                  />
                ))}
                <button
                  type="button"
                  onClick={() => setNewColor("")}
                  className={`size-7 rounded-full border-2 border-dashed flex items-center justify-center text-xs text-stone-400 transition-all ${
                    !newColor ? "border-stone-800 scale-110" : "border-stone-300 dark:border-stone-600"
                  }`}
                  title={t("branches.noColor")}
                >
                  <X weight="bold" className="size-3" />
                </button>
              </div>
            </div>
            <div>
              <label className="block text-sm font-semibold text-stone-700 dark:text-stone-200 mb-1">
                {t("branches.icon")}
              </label>
              <div className="flex flex-wrap gap-1.5">
                {BRANCH_ICONS.map((ic) => (
                  <button
                    key={ic}
                    type="button"
                    onClick={() => setNewIcon(ic)}
                    className={`size-8 flex items-center justify-center rounded-lg border text-lg transition-all ${
                      newIcon === ic
                        ? "border-amber-500 bg-amber-50 scale-110 shadow-sm dark:bg-amber-900/30"
                        : "border-transparent hover:border-stone-300 dark:hover:border-stone-600"
                    }`}
                  >
                    <StoredIcon icon={ic} className="size-5 text-teal-700 dark:text-teal-300" />
                  </button>
                ))}
              </div>
            </div>
            <div className="flex gap-3 justify-end pt-1">
              <button
                type="button"
                onClick={() => { setIsAdding(false); setNewName(""); setNewDescription(""); setNewRootPersonId(""); setNewColor(BRANCH_COLORS[0]); setNewIcon(BRANCH_ICONS[0]); setError(null); }}
                className="btn"
              >
                {t("common.cancel")}
              </button>
              <button type="submit" disabled={loading} className="btn-primary">
                {loading ? <CircleNotch className="size-4 animate-spin" /> : <Plus className="size-4" />}
                {t("branches.add")}
              </button>
            </div>
          </motion.form>
        ) : (
          <motion.button
            key="add-btn"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            onClick={() => setIsAdding(true)}
            className="w-full py-3 border-2 border-dashed border-stone-200 rounded-2xl text-stone-400 hover:border-teal-300 hover:text-teal-600 transition-colors text-sm font-medium flex items-center justify-center gap-2 dark:border-stone-700 dark:hover:border-teal-800 dark:hover:text-teal-400"
          >
            <Plus className="size-4" />
            {t("branches.addNew")}
          </motion.button>
        )}
      </AnimatePresence>

      {/* Branch share QR modal */}
      <AnimatePresence>
        {shareBranch && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-stone-950/50 backdrop-blur-sm"
            onClick={() => setShareBranch(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              transition={{ duration: 0.2 }}
              className="w-full max-w-sm bg-white dark:bg-stone-800 rounded-3xl shadow-2xl border border-stone-200/60 dark:border-stone-700/60 p-6"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="text-center mb-5">
                <h3 className="text-lg font-serif font-bold text-stone-900 dark:text-stone-100">
                  {t("branches.shareBranch")}
                </h3>
                <p className="text-sm text-stone-500 dark:text-stone-400 mt-1">
                  {shareBranch.name}
                  {shareBranch.description ? ` — ${shareBranch.description}` : ""}
                </p>
              </div>
              <QRCodeSection
                url={shareUrlFor(shareBranch)}
                name={`${shareBranch.name || "branch"}-share`}
              />
              <div className="flex justify-end mt-5">
                <button
                  onClick={() => setShareBranch(null)}
                  className="btn"
                >
                  {t("common.cancel")}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
