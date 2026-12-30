"use client";

import { useDates } from "@/components/DisplayProvider";
import { Invitation, Branch } from "@/types";
import SearchSelect from "@/components/SearchSelect";
import { changeInvitation, createInvitation, deleteInvitation } from "./actions";
import {
  Check,
  Copy,
  Link,
  Plus,
  Trash,
  X,
} from "@phosphor-icons/react";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { readableError } from "@/utils/readableError";

interface Props {
  invitations: Array<Invitation & { usedBy: string[] }>;
  branches: Pick<Branch, "id" | "name">[];
  baseUrl: string;
}

const EMPTY_FORM = {
  branch_id: null as string | null,
  role: "member" as "member" | "editor",
  email: "",
  max_uses: 1,
  expires_days: 30 as number | null,
};

export default function InvitationManager({ invitations, branches, baseUrl }: Props) {
  const show = useDates();
  const t = useTranslations("invitations");
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [copiedToken, setCopiedToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const created = await createInvitation(form);
      if (created) {
        if (created.emailed) setNotice(t("emailed", { email: form.email }));
        router.refresh();
      }
      setShowForm(false);
      setForm(EMPTY_FORM);
    } catch (err) {
      setError(readableError(err, t("unknownError")));
    } finally {
      setSaving(false);
    }
  };

  const change = (action: () => Promise<void>) =>
    startTransition(async () => {
      setError(null);
      try {
        await action();
        router.refresh();
      } catch (err) {
        setError(readableError(err, t("unknownError")));
      }
    });

  const copyLink = async (token: string) => {
    try {
      await navigator.clipboard.writeText(`${baseUrl}/join/${token}`);
      setCopiedToken(token);
      setTimeout(() => setCopiedToken(null), 2500);
    } catch {
      setError(t("copyFailed"));
    }
  };

  const inputCls =
    "w-full px-3 py-2 rounded-xl border border-stone-200 dark:border-stone-700 text-sm focus:outline-none focus:ring-2 focus:ring-teal-300 bg-white dark:bg-stone-800";

  return (
    <div className="space-y-6">
      {/* Create button */}
      <div className="flex justify-end">
        <button
          onClick={() => { setShowForm(!showForm); setError(null); }}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-semibold text-sm transition-colors shadow-sm"
        >
          {showForm ? <X className="size-4" /> : <Plus className="size-4" />}
          {showForm ? t("cancel") : t("createLink")}
        </button>
      </div>

      {/* Create form */}
      {notice && (
        <p role="status" className="text-sm text-emerald-700 bg-emerald-50 px-3 py-2 rounded-lg border border-emerald-100 dark:text-emerald-300 dark:bg-emerald-900/30 dark:border-emerald-800">
          {notice}
        </p>
      )}

      {error && (
        <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-base text-rose-700 dark:border-rose-800 dark:bg-rose-900/30 dark:text-rose-300">
          {error}
        </p>
      )}

      {showForm && (
        <form
          onSubmit={handleCreate}
          className="bg-white dark:bg-stone-800 rounded-2xl border border-amber-200 p-5 shadow-sm space-y-4 dark:border-amber-800"
        >
          <h3 className="font-semibold text-stone-800 mb-2 dark:text-stone-100">{t("createTitle")}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {branches.length > 0 && (
              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1 dark:text-stone-300">
                  {t("branch")}
                </label>
                <SearchSelect label={t("branch")} value={form.branch_id ?? ""} onChange={(id) => setForm((f) => ({ ...f, branch_id: id || null }))} options={branches.map(({ id, name }) => ({ value: id, label: name }))} empty={t("noBranch")} className={inputCls} />
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold text-stone-600 mb-1 dark:text-stone-300">
                {t("role")}
              </label>
              <select
                value={form.role}
                onChange={(e) => setForm((f) => ({ ...f, role: e.target.value as "member" | "editor" }))}
                className={inputCls}
              >
                <option value="member">{t("member")}</option>
                <option value="editor">{t("editor")}</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-600 mb-1 dark:text-stone-300">
                {t("emailOptional")}
              </label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                className={inputCls}
                placeholder={t("emailPlaceholder")}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-600 mb-1 dark:text-stone-300">
                {t("maxUses")}
              </label>
              <input
                type="number"
                min={1}
                max={100}
                value={form.max_uses}
                onChange={(e) => setForm((f) => ({ ...f, max_uses: Number(e.target.value) }))}
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-600 mb-1 dark:text-stone-300">
                {t("expiresAfterDays")}
              </label>
              <input
                type="number"
                min={1}
                value={form.expires_days ?? ""}
                onChange={(e) => setForm((f) => ({ ...f, expires_days: e.target.value ? Number(e.target.value) : null }))}
                className={inputCls}
                placeholder={t("unlimited")}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 rounded-xl border border-stone-200 dark:border-stone-700 text-stone-600 text-sm hover:bg-stone-50 transition-colors dark:text-stone-300 dark:hover:bg-stone-700"
            >
              {t("cancel")}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold transition-colors disabled:opacity-60"
            >
              {saving ? t("creating") : t("createLink")}
            </button>
          </div>
        </form>
      )}

      {/* List */}
      {invitations.length === 0 ? (
        <div className="text-center py-12 text-stone-500 dark:text-stone-400">
          <Link className="size-10 mx-auto mb-3 opacity-30" />
          <p className="font-medium">{t("empty")}</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {invitations.map((inv) => {
            const isExpired = Boolean(inv.expires_at && new Date(inv.expires_at) < new Date());
            const isFull = inv.uses_count >= inv.max_uses;
            const isPaused = Boolean(inv.paused_at);
            const isActive = !isExpired && !isFull && !isPaused;
            const branch = branches.find(({ id }) => id === inv.branch_id)?.name;
            return (
              <li key={inv.id} className="card-base p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-sm font-semibold ${
                      isActive
                        ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-200"
                        : "border-stone-200 bg-stone-100 text-stone-700 dark:border-stone-600 dark:bg-stone-700 dark:text-stone-200"
                    }`}
                  >
                    {isPaused ? t("paused") : isExpired ? t("expired") : isFull ? t("full") : t("active")}
                  </span>
                  <span className="text-base text-stone-800 dark:text-stone-100">
                    {[t(inv.role === "editor" ? "editor" : "member"), branch, inv.email].filter(Boolean).join(" · ")}
                  </span>
                </div>
                <p className="mt-1 text-sm text-stone-600 dark:text-stone-300">
                  {t("uses", { used: inv.uses_count, total: inv.max_uses })}
                  {inv.expires_at && t("expiresAt", { date: show.day(inv.expires_at) })}
                </p>
                {inv.usedBy.length > 0 && <p className="mt-1 text-base break-words text-stone-800 dark:text-stone-100">{t("usedBy", { names: inv.usedBy.join(", ") })}</p>}
                <div className="mt-3 flex flex-wrap gap-2">
                  {isActive && (
                    <button type="button" onClick={() => copyLink(inv.token)} className="btn-primary min-h-11">
                      {copiedToken === inv.token ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
                      {copiedToken === inv.token ? t("copied") : t("copyLink")}
                    </button>
                  )}
                  <button type="button" disabled={pending} onClick={() => change(() => changeInvitation(inv.id, isPaused ? "resume" : "pause"))} className="btn min-h-11">
                    {t(isPaused ? "resume" : "pause")}
                  </button>
                  {inv.expires_at && (
                    <button type="button" disabled={pending} onClick={() => change(() => changeInvitation(inv.id, "extend"))} className="btn min-h-11">
                      {t("extend")}
                    </button>
                  )}
                  <button type="button" disabled={pending} onClick={() => change(() => changeInvitation(inv.id, "more"))} className="btn min-h-11">
                    {t("moreUses")}
                  </button>
                  <button type="button" disabled={pending} onClick={() => window.confirm(t("deleteConfirm")) && change(() => deleteInvitation(inv.id))} className="btn min-h-11 text-rose-700 dark:text-rose-300">
                    <Trash weight="duotone" className="size-4" aria-hidden="true" />
                    {t("delete")}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
