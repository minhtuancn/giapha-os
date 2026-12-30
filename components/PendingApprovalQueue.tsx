"use client";

import { useDates } from "@/components/DisplayProvider";
import { approveUser, batchApproveUsers, rejectUser } from "@/app/actions/user";
import { AdminUserData } from "@/types";
import {CheckCircle, CircleNotch, UserCheck, UserMinus, X} from "@phosphor-icons/react"
import { useTranslations } from "next-intl";
import { useState } from "react";

interface PendingApprovalQueueProps {
  pendingUsers: AdminUserData[];
}

export default function PendingApprovalQueue({
  pendingUsers: initialUsers,
}: PendingApprovalQueueProps) {
  const show = useDates();
  const t = useTranslations("admin");
  const [users, setUsers] = useState<AdminUserData[]>(initialUsers);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [batchLoading, setBatchLoading] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);

  if (users.length === 0) return null;

  const notify = (text: string, type: "success" | "error") => {
    setMessage({ text, type });
    setTimeout(() => setMessage(null), 4000);
  };

  const handleApprove = async (userId: string) => {
    setLoadingId(userId);
    const result = await approveUser(userId);
    if (result?.error) {
      notify(result.error, "error");
    } else {
      setUsers((prev) => prev.filter((u) => u.id !== userId));
      setSelected((prev) => { prev.delete(userId); return new Set(prev); });
      notify(t("approvals.approved"), "success");
    }
    setLoadingId(null);
  };

  const handleReject = async (userId: string) => {
    setLoadingId(userId + "_reject");
    const result = await rejectUser(userId);
    if (result?.error) {
      notify(result.error, "error");
    } else {
      setUsers((prev) => prev.filter((u) => u.id !== userId));
      setSelected((prev) => { prev.delete(userId); return new Set(prev); });
      notify(t("approvals.rejected"), "success");
    }
    setLoadingId(null);
  };

  const handleBatchApprove = async () => {
    if (selected.size === 0) return;
    setBatchLoading(true);
    const ids = Array.from(selected);
    const result = await batchApproveUsers(ids);
    if (result?.error) {
      notify(result.error, "error");
    } else {
      setUsers((prev) => prev.filter((u) => !selected.has(u.id)));
      setSelected(new Set());
      notify(t("approvals.bulkApproved", { count: ids.length }), "success");
    }
    setBatchLoading(false);
  };

  const toggleSelect = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAll = () => {
    if (selected.size === users.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(users.map((u) => u.id)));
    }
  };

  return (
    <div className="bg-amber-50 border border-amber-200 rounded-2xl overflow-hidden mb-8 dark:bg-amber-900/30 dark:border-amber-800">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-amber-200 bg-amber-100/50 dark:border-amber-800 dark:bg-amber-900/40">
        <div className="flex items-center gap-3">
          <div className="relative">
            <UserCheck weight="duotone" className="size-5 text-amber-700 dark:text-amber-300" />
            <span className="absolute -top-1.5 -right-1.5 size-4 bg-rose-500 text-white text-xs font-bold rounded-full flex items-center justify-center">
              {users.length}
            </span>
          </div>
          <div>
            <h2 className="font-semibold text-amber-900 text-sm dark:text-amber-300">
              {t("approvals.title")}
            </h2>
            <p className="text-xs text-amber-700/70 dark:text-amber-300">
              {t("approvals.description")}
            </p>
          </div>
        </div>
        {selected.size > 0 && (
          <button
            onClick={handleBatchApprove}
            disabled={batchLoading}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white text-sm font-semibold transition-colors disabled:opacity-60"
          >
            {batchLoading ? (
              <CircleNotch className="size-3.5 animate-spin" />
            ) : (
              <CheckCircle weight="duotone" className="size-3.5" />
            )}
            {t("approvals.approveCount", { count: selected.size })}
          </button>
        )}
      </div>

      {/* Notification */}
      {message && (
        <div
          className={`mx-4 mt-3 px-3 py-2 rounded-lg text-sm font-medium flex items-center justify-between ${
            message.type === "success"
              ? "bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800"
              : "bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-900/30 dark:text-rose-300 dark:border-rose-800"
          }`}
        >
          {message.text}
          <button onClick={() => setMessage(null)}>
            <X className="size-3.5" />
          </button>
        </div>
      )}

      {/* Select All */}
      <div className="px-5 py-2 flex items-center gap-2 border-b border-amber-100 dark:border-amber-800">
        <input
          type="checkbox"
          checked={selected.size === users.length && users.length > 0}
          onChange={toggleAll}
          className="rounded border-amber-300 accent-teal-500 dark:border-amber-800"
          id="select-all-pending"
        />
        <label htmlFor="select-all-pending" className="text-xs font-medium text-amber-700 cursor-pointer dark:text-amber-300">
          {t("approvals.selectAll")}
        </label>
      </div>

      {/* User list */}
      <ul className="divide-y divide-amber-100 dark:divide-amber-800">
        {users.map((user) => (
          <li
            key={user.id}
            className={`flex items-center gap-3 px-5 py-3.5 transition-colors ${
              selected.has(user.id) ? "bg-amber-50 dark:bg-amber-900/20" : "bg-white dark:bg-stone-800 hover:bg-teal-50/30"
            }`}
          >
            <input
              type="checkbox"
              checked={selected.has(user.id)}
              onChange={() => toggleSelect(user.id)}
              className="rounded border-stone-300 accent-teal-500 shrink-0 dark:border-stone-600"
            />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-stone-800 truncate dark:text-stone-100">{user.email}</p>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                {t("approvals.registeredAt", {
                  date: show.day(user.created_at),
                })}
                {" · "}{user.role}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => handleApprove(user.id)}
                disabled={loadingId === user.id}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 text-xs font-semibold transition-colors disabled:opacity-50 dark:bg-emerald-900/30 dark:hover:bg-emerald-900/40 dark:border-emerald-800 dark:text-emerald-300"
              >
                {loadingId === user.id ? (
                  <CircleNotch className="size-3 animate-spin" />
                ) : (
                  <UserCheck weight="duotone" className="size-3" />
                )}
                {t("approvals.approve")}
              </button>
              <button
                onClick={() => handleReject(user.id)}
                disabled={loadingId === user.id + "_reject"}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-600 text-xs font-semibold transition-colors disabled:opacity-50 dark:bg-rose-900/30 dark:hover:bg-rose-900/40 dark:border-rose-800 dark:text-rose-400"
              >
                {loadingId === user.id + "_reject" ? (
                  <CircleNotch className="size-3 animate-spin" />
                ) : (
                  <UserMinus weight="duotone" className="size-3" />
                )}
                {t("approvals.reject")}
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
