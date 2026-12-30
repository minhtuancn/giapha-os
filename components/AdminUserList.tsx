"use client";

import { useDates } from "@/components/DisplayProvider";
import { useClientValue } from "@/hooks/useClientValue";
import SearchSelect, { peopleChoices } from "@/components/SearchSelect";
import {
  adminCreateUser,
  changeUserRole,
  createResetLink,
  deleteUser,
  linkUserToPerson,
  toggleUserStatus,
} from "@/app/actions/user";
import config from "@/app/config";
import { AdminUserData, UserRole } from "@/types";
import { AnimatePresence, motion } from "framer-motion";
import { Key, Trash } from "@phosphor-icons/react"
import { useTranslations } from "next-intl";
import { useState, useMemo } from "react";
import { readableError } from "@/utils/readableError";

interface PersonOption {
  id: string;
  full_name: string;
  birth_year: number | null;
  generation: number | null;
}

interface AdminUserListProps {
  initialUsers: AdminUserData[];
  currentUserId: string;
  persons?: PersonOption[];
}

interface Notification {
  message: string;
  type: "success" | "error" | "info";
}

const onDemoHost = () => window.location.hostname === config.demoDomain;

export default function AdminUserList({
  initialUsers,
  currentUserId,
  persons = [],
}: AdminUserListProps) {
  const show = useDates();
  const people = useMemo(() => peopleChoices(persons), [persons]);
  const t = useTranslations("admin");
  const [users, setUsers] = useState<AdminUserData[]>(initialUsers);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [notification, setNotification] = useState<Notification | null>(null);
  const [resetLink, setResetLink] = useState<string | null>(null);
  const isDemo = useClientValue(onDemoHost, false);

  const showNotification = (
    message: string,
    type: "success" | "error" | "info" = "info",
  ) => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 5000);
  };

  const handleRoleChange = async (userId: string, newRole: UserRole) => {
    if (isDemo) {
      showNotification(
        t("users.demoAccountLocked"),
        "info",
      );
      return;
    }
    try {
      setLoadingId(userId);
      const result = await changeUserRole(userId, newRole);

      if (result?.error) {
        showNotification(result.error, "error");
        return;
      }

      setUsers(
        users.map((u) => (u.id === userId ? { ...u, role: newRole } : u)),
      );
      showNotification(t("users.roleUpdateSuccess"), "success");
    } catch (error: unknown) {
      const msg =
        error instanceof Error
          ? error.message
          : t("users.roleUpdateError");
      showNotification(msg, "error");
    } finally {
      setLoadingId(null);
    }
  };

  const handleStatusChange = async (userId: string, newStatus: boolean) => {
    if (isDemo) {
      showNotification(
        t("users.demoAccountLocked"),
        "info",
      );
      return;
    }
    try {
      setLoadingId(userId);
      const result = await toggleUserStatus(userId, newStatus);

      if (result?.error) {
        showNotification(result.error, "error");
        return;
      }

      setUsers(
        users.map((u) =>
          u.id === userId ? { ...u, is_active: newStatus } : u,
        ),
      );
      showNotification(
        t(newStatus ? "users.approveSuccess" : "users.lockSuccess"),
        "success",
      );
    } catch (error: unknown) {
      const msg =
        error instanceof Error
          ? error.message
          : t("users.statusUpdateError");
      showNotification(msg, "error");
    } finally {
      setLoadingId(null);
    }
  };

  const handleDelete = async (userId: string) => {
    if (isDemo) {
      showNotification(
        t("users.demoAccountLocked"),
        "info",
      );
      return;
    }
    if (
      !confirm(
        t("users.deleteConfirm"),
      )
    )
      return;
    try {
      setLoadingId(userId);
      const result = await deleteUser(userId);

      if (result?.error) {
        showNotification(result.error, "error");
        return;
      }

      setUsers(users.filter((u) => u.id !== userId));
      showNotification(t("users.deleteSuccess"), "success");
    } catch (error: unknown) {
      const msg =
        error instanceof Error
          ? error.message
          : t("users.deleteError");
      showNotification(msg, "error");
    } finally {
      setLoadingId(null);
    }
  };

  /** Shown to be passed on by hand: no email is needed. */
  const handleResetLink = async (userId: string) => {
    setLoadingId(userId);
    const result = await createResetLink(userId).catch(() => ({ error: t("users.resetLinkFailed") }));
    setLoadingId(null);
    if ("error" in result) showNotification(result.error, "error");
    else setResetLink(`${window.location.origin}${result.path}`);
  };

  const handleLinkPerson = async (userId: string, personId: string | null) => {
    try {
      setLoadingId(userId);
      const result = await linkUserToPerson(userId, personId);
      if (result?.error) { showNotification(result.error, "error"); return; }
      setUsers(users.map((u) => u.id === userId ? { ...u, linked_person_id: personId } : u));
      showNotification(t(personId ? "users.linkSuccess" : "users.unlinkSuccess"), "success");
    } catch (error: unknown) {
      showNotification(readableError(error, t("common.unknownError")), "error");
    } finally {
      setLoadingId(null);
    }
  };

  const handleCreateUser = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isDemo) {
      showNotification(
        t("users.demoCreateRestricted"),
        "info",
      );
      setIsCreateModalOpen(false);
      return;
    }
    setIsCreating(true);
    const formData = new FormData(e.currentTarget);
    try {
      const result = await adminCreateUser(formData);

      if (result?.error) {
        showNotification(result.error, "error");
        return;
      }

      showNotification(
        t("users.createSuccess"),
        "success",
      );
      setIsCreateModalOpen(false);
      setTimeout(() => window.location.reload(), 1500);
    } catch (error: unknown) {
      const msg =
        error instanceof Error
          ? error.message
          : t("users.createError");
      showNotification(msg, "error");
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <div className="space-y-6 relative">
      {resetLink && (
        <div role="status" className="card-base space-y-3 border-teal-200 p-4 dark:border-teal-800">
          <p className="text-base text-stone-800 dark:text-stone-100">{t("users.resetLinkReady")}</p>
          <input readOnly value={resetLink} aria-label={t("users.resetLink")} onFocus={(event) => event.target.select()} className="input-base min-h-11 w-full font-mono" />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => navigator.clipboard.writeText(resetLink).then(() => showNotification(t("users.resetLinkCopied"), "success"), () => undefined)}
              className="btn-primary min-h-11"
            >
              {t("users.resetLinkCopy")}
            </button>
            <button type="button" onClick={() => setResetLink(null)} className="btn min-h-11">
              {t("users.resetLinkClose")}
            </button>
          </div>
        </div>
      )}
      <AnimatePresence>
        {notification && (
          <motion.div
            initial={{ opacity: 0, y: -20, x: "-50%" }}
            animate={{ opacity: 1, y: 0, x: "-50%" }}
            exit={{ opacity: 0, y: -20, x: "-50%" }}
            className={`fixed top-1/2 left-1/2 z-100 px-6 py-3 rounded-xl shadow-lg border flex items-center gap-3 min-w-[320px] max-w-[90vw] ${
              notification.type === "success"
                ? "bg-emerald-50/90 border-emerald-200 text-emerald-800 dark:bg-emerald-900/30 dark:border-emerald-800 dark:text-emerald-300"
                : notification.type === "error"
                  ? "bg-rose-50/90 border-rose-200 text-rose-800 dark:bg-rose-900/30 dark:border-rose-800 dark:text-rose-300"
                  : "bg-amber-50/90 border-amber-200 text-amber-800 dark:bg-amber-900/30 dark:border-amber-800 dark:text-amber-300"
            }`}
          >
            {notification.type === "success" && (
              <svg
                className="size-5 shrink-0"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M5 13l4 4L19 7"
                />
              </svg>
            )}
            {notification.type === "error" && (
              <svg
                className="size-5 shrink-0"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            )}
            {notification.type === "info" && (
              <svg
                className="size-5 shrink-0"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
            )}
            <p className="text-sm font-medium">{notification.message}</p>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex justify-end">
        <button
          onClick={() => setIsCreateModalOpen(true)}
          className="btn-primary"
        >
          <svg
            className="size-4"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 4v16m8-8H4"
            />
          </svg>
          {t("users.add")}
        </button>
      </div>

      <div className="bg-white/60 dark:bg-stone-800/60 backdrop-blur-xl rounded-2xl shadow-sm border border-stone-200/60 dark:border-stone-700/60 overflow-hidden">
        <div className="overflow-x-auto custom-scrollbar">
          <table className="table-cards w-full text-left text-sm whitespace-nowrap">
            <thead className="uppercase tracking-wider border-b border-stone-200/60 bg-stone-50/50 dark:border-stone-700/60 dark:bg-stone-800/50">
              <tr>
                <th className="px-6 py-4 text-stone-500 font-semibold text-xs dark:text-stone-400">
                  Email
                </th>
                <th className="px-6 py-4 text-stone-500 font-semibold text-xs dark:text-stone-400">
                  {t("users.role")}
                </th>
                <th className="px-6 py-4 text-stone-500 font-semibold text-xs dark:text-stone-400">
                  {t("users.statusLabel")}
                </th>
                <th className="px-6 py-4 text-stone-500 font-semibold text-xs dark:text-stone-400">
                  {t("users.createdAt")}
                </th>
                 <th className="px-6 py-4 text-stone-500 font-semibold text-xs dark:text-stone-400">
                   {t("users.columns.accounts")}
                 </th>
                 <th className="px-6 py-4 text-stone-500 font-semibold text-xs dark:text-stone-400">
                   {t("users.linkedMember")}
                 </th>
                 <th className="px-6 py-4 text-stone-500 font-semibold text-xs text-right dark:text-stone-400">
                   {t("common.actions")}
                 </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 dark:divide-stone-700">
              {users.map((user) => (
                <tr
                  key={user.id}
                  className="hover:bg-stone-50/80 transition-colors dark:hover:bg-stone-700/80"
                >
                  <td data-label="Email" className="px-6 py-4 font-medium text-stone-900 dark:text-stone-100">
                    {user.email}
                  </td>
                  <td data-label={t("users.role")} className="px-6 py-4">
                    {user.id === currentUserId ? (
                      <span
                        className={`inline-flex items-center px-2 py-1 rounded-md text-xs font-medium ${
                          user.role === "admin"
                            ? "bg-amber-100 text-amber-800 border border-amber-200 dark:bg-amber-900/40 dark:text-amber-300 dark:border-amber-800"
                            : user.role === "editor"
                              ? "bg-sky-100 text-sky-800 border border-sky-200 dark:bg-sky-900/40 dark:text-sky-300 dark:border-sky-800"
                              : "bg-stone-100 text-stone-600 border border-stone-200 dark:bg-stone-700 dark:text-stone-400 dark:border-stone-700"
                        }`}
                      >
                        {user.role}
                      </span>
                    ) : (
                      <select
                        value={user.role}
                        onChange={(e) =>
                          handleRoleChange(user.id, e.target.value as UserRole)
                        }
                        disabled={loadingId === user.id}
                        className="bg-stone-50 text-stone-700 border border-stone-200 text-xs rounded-md focus:ring-teal-500 focus:border-teal-500 px-2 py-1 hover:border-stone-300 transition-colors disabled:opacity-50 outline-none dark:bg-stone-700 dark:text-stone-300 dark:border-stone-600 dark:hover:border-stone-600"
                      >
                        <option value="admin">{t("users.roles.admin")}</option>
                        <option value="editor">{t("users.roles.editor")}</option>
                        <option value="member">{t("users.roles.member")}</option>
                      </select>
                    )}
                  </td>
                  <td data-label={t("users.statusLabel")} className="px-6 py-4">
                    <button
                      disabled={
                        loadingId === user.id || user.id === currentUserId
                      }
                      onClick={() =>
                        handleStatusChange(user.id, !user.is_active)
                      }
                      className={`inline-flex min-h-11 items-center px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                        user.is_active
                          ? "bg-emerald-100 text-emerald-800 border border-emerald-200 dark:bg-emerald-900/40 dark:text-emerald-300 dark:border-emerald-800"
                          : "bg-stone-100 text-stone-800 border border-stone-200 dark:bg-stone-700 dark:text-stone-100 dark:border-stone-700"
                      } ${
                        user.id !== currentUserId
                          ? "hover:opacity-80 cursor-pointer"
                          : "opacity-50 cursor-not-allowed"
                      } disabled:opacity-50`}
                      title={
                        user.id !== currentUserId
                          ? user.is_active
                            ? t("users.clickToLock")
                            : t("users.clickToApprove")
                          : t("users.cannotChangeOwnStatus")
                      }
                    >
                      {t(user.is_active ? "users.active" : "users.pending")}
                    </button>
                  </td>
                   <td data-label={t("users.createdAt")} className="px-6 py-4 text-stone-500 dark:text-stone-400 text-xs">
                     {show.day(user.created_at)}
                   </td>
                   <td data-label={t("users.columns.accounts")} className="px-6 py-4">
                     {user.accounts && user.accounts.length > 0 ? (
                       <div className="flex flex-wrap gap-1">
                         {user.accounts.map((acc, i) => (
                           <span
                             key={i}
                             className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-stone-100 text-stone-700 border border-stone-200 dark:bg-stone-700 dark:text-stone-300 dark:border-stone-600"
                           >
                             {acc.provider === "google" ? (
                               <svg className="size-3" viewBox="0 0 24 24" fill="currentColor">
                                 <path d="M12.545 10.239v3.821h5.445c-.712 2.315-2.647 3.972-5.445 3.972a6.033 6.033 0 110-12.064c1.498 0 2.866.549 3.921 1.453l2.814-2.814A9.969 9.969 0 0012.545 2C7.021 2 2.543 6.477 2.543 12s4.478 10 10.002 10c8.396 0 10.249-7.85 9.426-11.748l-9.426-.013z"/>
                               </svg>
                             ) : acc.provider === "facebook" ? (
                               <svg className="size-3" viewBox="0 0 24 24" fill="currentColor">
                                 <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
                               </svg>
                             ) : (
                               <svg className="size-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                 <circle cx="12" cy="12" r="10"/><path d="M12 6v12M6 12h12"/>
                               </svg>
                             )}
                             {acc.provider}
                           </span>
                         ))}
                       </div>
                     ) : (
                       <span className="text-stone-400 text-xs">—</span>
                     )}
                   </td>
                   <td data-label={t("users.linkedMember")} className="px-6 py-4">
                     {persons.length > 0 ? (
                      <SearchSelect
                        label={t("users.linkedMember")}
                        value={user.linked_person_id ?? ""}
                        onChange={(id) => handleLinkPerson(user.id, id || null)}
                        disabled={loadingId === user.id}
                        options={people}
                        empty={t("users.notLinked")}
                        className="min-h-11 w-full max-w-[220px] rounded-md border border-stone-200 bg-stone-50 px-2 text-sm text-stone-700 dark:border-stone-600 dark:bg-stone-700 dark:text-stone-200"
                      />
                    ) : (
                      <span className="text-stone-400 text-xs">—</span>
                    )}
                  </td>
                  <td data-label={t("common.actions")} className="px-6 py-4 text-right">
                    {user.id !== currentUserId && (
                      <div className="flex justify-end items-center gap-2">
                        <button
                          type="button"
                          title={t("users.resetLink")}
                          aria-label={t("users.resetLink")}
                          disabled={loadingId === user.id}
                          onClick={() => handleResetLink(user.id)}
                          className="inline-flex size-11 items-center justify-center rounded-md text-stone-500 transition-colors hover:bg-teal-50 hover:text-teal-700 disabled:opacity-50 dark:hover:bg-teal-900/30 dark:hover:text-teal-300"
                        >
                          <Key weight="duotone" className="size-4" aria-hidden="true" />
                        </button>
                        <button
                          title={t("users.delete")}
                          disabled={loadingId === user.id}
                          onClick={() => handleDelete(user.id)}
                          className="inline-flex size-11 items-center justify-center text-stone-500 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors disabled:opacity-50 dark:hover:bg-rose-900/30 dark:hover:text-rose-400"
                        >
                          <Trash weight="duotone" className="size-4" />
                        </button>
                      </div>
                    )}
                    {user.id === currentUserId && (
                      <span className="text-stone-400 italic text-xs">{t("users.you")}</span>
                    )}
                  </td>
                </tr>
              ))}
              {users.length === 0 && (
                <tr>
                  <td
                    colSpan={7}
                    className="px-6 py-8 text-center text-stone-500 dark:text-stone-400"
                  >
                    {t("users.empty")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create User Modal */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-stone-900/40 backdrop-blur-sm transition-opacity duration-300">
          <div className="bg-white/95 dark:bg-stone-800/95 backdrop-blur-xl rounded-2xl shadow-2xl border border-stone-200/60 dark:border-stone-700/60 w-full max-w-md overflow-hidden transform transition-all">
            <div className="px-6 py-5 border-b border-stone-100/80 flex justify-between items-center bg-stone-50/50 dark:border-stone-700/80 dark:bg-stone-800/50">
              <h3 className="text-xl font-serif font-bold text-stone-800 dark:text-stone-100">
                {t("users.createTitle")}
              </h3>
              <button
                onClick={() => setIsCreateModalOpen(false)}
                className="text-stone-400 hover:text-stone-600 transition-colors size-8 flex items-center justify-center hover:bg-stone-100 rounded-full dark:hover:text-stone-300 dark:hover:bg-stone-700"
              >
                <svg
                  className="size-5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="p-6">
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-stone-700 dark:text-stone-200 mb-1">
                    Email <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="email"
                    name="email"
                    required
                    className="w-full px-3 py-2 sm:py-2.5 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 placeholder-stone-400 border border-stone-300 rounded-lg shadow-sm focus:outline-none focus:ring-1 focus:ring-teal-500 focus:border-teal-500 transition-colors dark:border-stone-600"
                    placeholder="email@example.com"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-stone-700 dark:text-stone-200 mb-1">
                    {t("users.password")} <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="password"
                    name="password"
                    required
                    minLength={6}
                    className="w-full px-3 py-2 sm:py-2.5 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 placeholder-stone-400 border border-stone-300 rounded-lg shadow-sm focus:outline-none focus:ring-1 focus:ring-teal-500 focus:border-teal-500 transition-colors dark:border-stone-600"
                    placeholder={t("users.passwordPlaceholder")}
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-stone-700 dark:text-stone-200 mb-1">
                    {t("users.role")}
                  </label>
                  <select
                    name="role"
                    className="w-full px-3 py-2 sm:py-2.5 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 placeholder-stone-400 border border-stone-300 rounded-lg shadow-sm focus:outline-none focus:ring-1 focus:ring-teal-500 focus:border-teal-500 transition-colors dark:border-stone-600"
                    defaultValue="member"
                  >
                    <option value="member">{t("users.roles.member")}</option>
                    <option value="editor">{t("users.roles.editor")}</option>
                    <option value="admin">{t("users.roles.admin")}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-stone-700 dark:text-stone-200 mb-1">
                    {t("users.statusLabel")}
                  </label>
                  <select
                    name="is_active"
                    className="w-full px-3 py-2 sm:py-2.5 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 placeholder-stone-400 border border-stone-300 rounded-lg shadow-sm focus:outline-none focus:ring-1 focus:ring-teal-500 focus:border-teal-500 transition-colors dark:border-stone-600"
                    defaultValue="true"
                  >
                    <option value="true">{t("users.active")}</option>
                    <option value="false">{t("users.pending")}</option>
                  </select>
                </div>
              </div>

              <div className="mt-8 flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="btn"
                >
                  {t("common.cancel")}
                </button>
                <button
                  type="submit"
                  disabled={isCreating}
                  className="btn-primary"
                >
                  {t(isCreating ? "users.create.creating" : "users.create.submit")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
