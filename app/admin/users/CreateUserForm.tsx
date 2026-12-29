// app/admin/users/CreateUserForm.tsx
"use client";

import { useState } from "react";
import {X} from "@phosphor-icons/react"
import { useTranslations } from "next-intl";
import { adminCreateUser } from "@/app/actions/user";
import { readableError } from "@/utils/readableError";

interface Props {
  open: boolean;
  onClose: () => void;
}

export default function CreateUserForm({ open, onClose }: Props) {
  const t = useTranslations("admin");
  const [email, setEmail]       = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole]         = useState<"admin" | "editor" | "member">("member");
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState<string | null>(null);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const form = new FormData();
      form.set("email", email);
      form.set("password", password);
      form.set("full_name", fullName);
      form.set("role", role);
      const result = await adminCreateUser(form);
      if (result.error) throw new Error(result.error);
      onClose();
      window.location.reload();
    } catch (err) {
      setError(readableError(err, t("users.create.unknownError")));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
      <div className="relative w-full max-w-md rounded-2xl border border-stone-200 bg-white p-6 shadow-xl dark:border-stone-700 dark:bg-stone-800">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 text-stone-500 dark:text-stone-400 hover:text-stone-600 dark:hover:text-stone-300"
          aria-label={t("users.create.close")}
        >
          <X className="size-4" />
        </button>

        <h2 className="text-lg font-semibold text-stone-800 mb-5 dark:text-stone-100">{t("users.create.title")}</h2>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-stone-700 mb-1 dark:text-stone-200">
              {t("users.create.email")} <span className="text-rose-500">*</span>
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-teal-400 focus:ring-2 focus:ring-teal-100 outline-none dark:border-stone-600"
              placeholder="user@example.com"
            />
          </div>

          <div>
            <label htmlFor="new-user-password" className="block text-sm font-medium text-stone-700 mb-1 dark:text-stone-200">
              {t("users.create.password")} <span className="text-rose-500">*</span>
            </label>
            <input
              id="new-user-password"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-teal-400 focus:ring-2 focus:ring-teal-100 outline-none dark:border-stone-600"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-stone-700 mb-1 dark:text-stone-200">
              {t("users.create.fullName")}
            </label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-teal-400 focus:ring-2 focus:ring-teal-100 outline-none dark:border-stone-600"
              placeholder={t("users.create.namePlaceholder")}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-stone-700 mb-1 dark:text-stone-200">{t("users.create.role")}</label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as "admin" | "editor" | "member")}
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-teal-400 focus:ring-2 focus:ring-teal-100 outline-none bg-white dark:border-stone-600 dark:bg-stone-800"
            >
              <option value="member">{t("users.roles.member")}</option>
              <option value="editor">{t("users.roles.editor")}</option>
              <option value="admin">{t("users.roles.admin")}</option>
            </select>
          </div>

          {error && (
            <p className="text-sm text-rose-600 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2 dark:text-rose-400 dark:bg-rose-900/30 dark:border-rose-800">
              {error}
            </p>
          )}

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-lg border border-stone-200 px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50 dark:border-stone-700 dark:text-stone-200 dark:hover:bg-stone-700"
            >
              {t("users.create.cancel")}
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white hover:bg-teal-700 disabled:opacity-50"
            >
              {loading ? t("users.create.creating") : t("users.create.submit")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
