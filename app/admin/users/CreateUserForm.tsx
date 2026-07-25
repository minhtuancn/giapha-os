// app/admin/users/CreateUserForm.tsx
"use client";

import { useState } from "react";
import {X} from "@phosphor-icons/react"
import { useTranslations } from "next-intl";
import { customFetch } from "@/utils/api/fetch";

interface Props {
  open: boolean;
  onClose: () => void;
}

export default function CreateUserForm({ open, onClose }: Props) {
  const t = useTranslations("admin");
  const [email, setEmail]       = useState("");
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
      const res = await customFetch("/api/v1/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, full_name: fullName, role }),
      });
      if (!res.ok) {
        const json = await res.json() as { error?: string };
        throw new Error(json.error ?? t("users.create.error"));
      }
      onClose();
      window.location.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("users.create.unknownError"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
      <div className="relative w-full max-w-md rounded-2xl border border-stone-200 bg-white p-6 shadow-xl">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 text-stone-400 hover:text-stone-600"
          aria-label={t("users.create.close")}
        >
          <X className="size-4" />
        </button>

        <h2 className="text-lg font-semibold text-stone-800 mb-5">{t("users.create.title")}</h2>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-stone-700 mb-1">
              {t("users.create.email")} <span className="text-red-500">*</span>
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-amber-400 focus:ring-2 focus:ring-amber-100 outline-none"
              placeholder="user@example.com"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-stone-700 mb-1">
              {t("users.create.fullName")}
            </label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-amber-400 focus:ring-2 focus:ring-amber-100 outline-none"
              placeholder={t("users.create.namePlaceholder")}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-stone-700 mb-1">{t("users.create.role")}</label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as "admin" | "editor" | "member")}
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-amber-400 focus:ring-2 focus:ring-amber-100 outline-none bg-white"
            >
              <option value="member">{t("users.roles.member")}</option>
              <option value="editor">{t("users.roles.editor")}</option>
              <option value="admin">{t("users.roles.admin")}</option>
            </select>
          </div>

          {error && (
            <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-lg border border-stone-200 px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50"
            >
              {t("users.create.cancel")}
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 rounded-lg bg-amber-500 px-4 py-2 text-sm font-medium text-white hover:bg-amber-600 disabled:opacity-50"
            >
              {loading ? t("users.create.creating") : t("users.create.submit")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
