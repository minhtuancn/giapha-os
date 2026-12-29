"use client";

import { Invitation, Branch } from "@/types";
import { createInvitation, deleteInvitation } from "./actions";
import {
  Check,
  Copy,
  Link,
  Plus,
  Trash,
  X,
} from "@phosphor-icons/react";
import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { readableError } from "@/utils/readableError";

interface Props {
  invitations: Invitation[];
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

export default function InvitationManager({ invitations: init, branches, baseUrl }: Props) {
  const t = useTranslations("invitations");
  const locale = useLocale();
  const [invitations, setInvitations] = useState<Invitation[]>(init);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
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
        setInvitations((prev) => [
          {
            id: created.id,
            token: created.token,
            branch_id: form.branch_id,
            invited_by: null,
            role: form.role,
            email: form.email || null,
            max_uses: form.max_uses,
            uses_count: 0,
            expires_at: form.expires_days
              ? new Date(Date.now() + form.expires_days * 86400 * 1000).toISOString()
              : null,
            created_at: new Date().toISOString(),
          },
          ...prev,
        ]);
      }
      setShowForm(false);
      setForm(EMPTY_FORM);
    } catch (err) {
      setError(readableError(err, t("unknownError")));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await deleteInvitation(id);
      setInvitations((prev) => prev.filter((i) => i.id !== id));
    } finally {
      setDeletingId(null);
    }
  };

  const copyLink = (token: string) => {
    navigator.clipboard.writeText(`${baseUrl}/join/${token}`);
    setCopiedToken(token);
    setTimeout(() => setCopiedToken(null), 2500);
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
                <select
                  value={form.branch_id ?? ""}
                  onChange={(e) => setForm((f) => ({ ...f, branch_id: e.target.value || null }))}
                  className={inputCls}
                >
                  <option value="">{t("noBranch")}</option>
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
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
          {error && (
            <p className="text-sm text-rose-600 bg-rose-50 px-3 py-2 rounded-lg border border-rose-100 dark:text-rose-400 dark:bg-rose-900/30 dark:border-rose-800">
              {error}
            </p>
          )}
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
        <div className="space-y-3">
          {invitations.map((inv) => {
            const isExpired = inv.expires_at
              ? new Date(inv.expires_at) < new Date()
              : false;
            const isFull = inv.uses_count >= inv.max_uses;
            const isActive = !isExpired && !isFull;
            const link = `${baseUrl}/join/${inv.token}`;

            return (
              <div
                key={inv.id}
                className={`bg-white dark:bg-stone-800 rounded-2xl border shadow-sm p-4 ${
                  isActive ? "border-stone-200 dark:border-stone-700" : "border-stone-100 opacity-60 dark:border-stone-700"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs font-semibold border ${
                          isActive
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800"
                            : "bg-stone-50 text-stone-500 border-stone-200 dark:bg-stone-800/60 dark:text-stone-400 dark:border-stone-700"
                        }`}
                      >
                        {isExpired ? t("expired") : isFull ? t("full") : t("active")}
                      </span>
                      <span className="text-xs text-stone-500 capitalize dark:text-stone-400">{inv.role}</span>
                      {inv.email && (
                        <span className="text-xs text-stone-500 dark:text-stone-400 truncate max-w-[120px]">
                          {inv.email}
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-mono text-stone-500 dark:text-stone-400 truncate">
                      {link}
                    </p>
                    <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
                      {t("uses", { used: inv.uses_count, total: inv.max_uses })}
                      {inv.expires_at &&
                        t("expiresAt", { date: new Date(inv.expires_at).toLocaleDateString(locale) })}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => copyLink(inv.token)}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-stone-50 dark:bg-stone-900 hover:bg-teal-50 border border-stone-200 dark:border-stone-700 hover:border-teal-200 text-stone-500 dark:text-stone-400 hover:text-teal-700 text-xs font-medium transition-colors dark:hover:bg-teal-900/30 dark:hover:border-teal-800 dark:hover:text-teal-300"
                    >
                      {copiedToken === inv.token ? (
                        <Check className="size-3.5 text-emerald-500" />
                      ) : (
                        <Copy className="size-3.5" />
                      )}
                      {copiedToken === inv.token ? t("copied") : t("copyLink")}
                    </button>
                    <button
                      onClick={() => handleDelete(inv.id)}
                      disabled={deletingId === inv.id}
                      className="p-1.5 rounded-lg hover:bg-rose-50 text-stone-500 dark:text-stone-400 hover:text-rose-600 transition-colors disabled:opacity-50 dark:hover:bg-rose-900/30 dark:hover:text-rose-400"
                    >
                      <Trash weight="duotone" className="size-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
