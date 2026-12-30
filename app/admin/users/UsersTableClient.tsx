// app/admin/users/UsersTableClient.tsx
"use client";

import { useDates } from "@/components/DisplayProvider";
import { useState } from "react";
import { useRouter } from "next/navigation";
import {UserPlus, DotsThreeVertical} from "@phosphor-icons/react"
import CreateUserForm from "./CreateUserForm";
import { approveUser, setUserRole, blockUser, unblockUser } from "./actions";
import { useTranslations } from "next-intl";

interface User {
  id: string;
  full_name: string | null;
  email: string;
  role: string;
  account_status: string;
  is_active: boolean;
  created_at: string;
}

const ROLE_COLORS: Record<string, string> = {
  admin:  "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300",
  editor: "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300",
  member: "bg-stone-100 text-stone-700 dark:bg-stone-700 dark:text-stone-200",
};

const STATUS_COLORS: Record<string, string> = {
  active:  "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300",
  pending: "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300",
  blocked: "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300",
};

type FilterTab = "all" | "pending" | "blocked";

interface Props {
  users: User[];
  tab: FilterTab;
  counts: Record<FilterTab, number>;
}

const TABS: { key: FilterTab }[] = [
  { key: "all" },
  { key: "pending" },
  { key: "blocked" },
];

export default function UsersTableClient({ users, tab, counts }: Props) {
  const show = useDates();
  const t = useTranslations("admin");
  const router = useRouter();
  const [createOpen, setCreateOpen] = useState(false);
  const [openMenu, setOpenMenu]     = useState<string | null>(null);
  const [loading, setLoading]       = useState<string | null>(null);

  function switchTab(t: FilterTab) {
    router.push(`/admin/users?tab=${t}`);
  }

  async function runAction(action: () => Promise<void>, userId: string) {
    setLoading(userId);
    try { await action(); } finally { setLoading(null); setOpenMenu(null); }
  }

  return (
    <>
      <CreateUserForm open={createOpen} onClose={() => setCreateOpen(false)} />

      <div className="flex items-center justify-between">
        {/* Tabs */}
        <div className="flex gap-1 rounded-lg border border-stone-200 bg-stone-50 p-1 dark:border-stone-700 dark:bg-stone-800/60">
          {TABS.map(({ key }) => (
            <button
              key={key}
              onClick={() => switchTab(key)}
              className={`rounded-md px-3 py-1.5 text-sm font-medium transition-all ${
                tab === key
                  ? "bg-white shadow-sm text-stone-900 dark:bg-stone-800 dark:text-stone-100"
                  : "text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-100"
              }`}
            >
              {t(`users.tabs.${key}`)}
              <span className="ml-1.5 text-xs text-stone-500 dark:text-stone-400">({counts[key]})</span>
            </button>
          ))}
        </div>

        <button
          onClick={() => setCreateOpen(true)}
          className="flex items-center gap-2 rounded-lg bg-teal-600 px-3 py-2 text-sm font-medium text-white hover:bg-teal-700 transition-colors"
        >
          <UserPlus weight="duotone" className="size-4" />
          {t("users.create.button")}
        </button>
      </div>

      {/* Table */}
      <div className="rounded-xl border border-stone-200 bg-white shadow-sm overflow-x-auto dark:border-stone-700 dark:bg-stone-800">
        <table className="table-cards w-full min-w-[640px] text-sm">
          <thead className="bg-stone-50 border-b border-stone-200 dark:bg-stone-800/60 dark:border-stone-700">
            <tr>
              <th className="px-4 py-3 text-left font-medium text-stone-600 dark:text-stone-300">{t("users.columns.nameEmail")}</th>
              <th className="px-4 py-3 text-left font-medium text-stone-600 dark:text-stone-300">{t("users.columns.role")}</th>
              <th className="px-4 py-3 text-left font-medium text-stone-600 dark:text-stone-300">{t("users.columns.status")}</th>
              <th className="px-4 py-3 text-left font-medium text-stone-600 dark:text-stone-300">{t("users.columns.joined")}</th>
              <th className="px-4 py-3 text-right font-medium text-stone-600 dark:text-stone-300">{t("users.columns.actions")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100 dark:divide-stone-700">
            {users.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-stone-500 dark:text-stone-400">
                  {t("users.empty")}
                </td>
              </tr>
            )}
            {users.map((u) => {
              const statusLabel = !u.is_active ? "blocked" : u.account_status;
              return (
                <tr key={u.id} className="hover:bg-stone-50 transition-colors dark:hover:bg-stone-700">
                  <td data-label={t("users.columns.nameEmail")} className="px-4 py-3">
                    <p className="font-medium text-stone-800 dark:text-stone-100">{u.full_name ?? t("users.noName")}</p>
                    <p className="text-xs text-stone-500 dark:text-stone-400">{u.email}</p>
                  </td>
                  <td data-label={t("users.columns.role")} className="px-4 py-3">
                    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${ROLE_COLORS[u.role] ?? "bg-stone-100 text-stone-700 dark:bg-stone-700 dark:text-stone-200"}`}>
                      {t(`users.roles.${u.role}`)}
                    </span>
                  </td>
                  <td data-label={t("users.columns.status")} className="px-4 py-3">
                    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_COLORS[statusLabel] ?? "bg-stone-100 text-stone-700 dark:bg-stone-700 dark:text-stone-200"}`}>
                      {t(`users.status.${statusLabel}`)}
                    </span>
                  </td>
                  <td data-label={t("users.columns.joined")} className="px-4 py-3 text-stone-500 dark:text-stone-400">
                    {show.day(u.created_at)}
                  </td>
                  <td data-label={t("users.columns.actions")} className="px-4 py-3 text-right relative">
                    <button
                      onClick={() => setOpenMenu(openMenu === u.id ? null : u.id)}
                      className="inline-flex size-11 items-center justify-center rounded-md hover:bg-stone-100 transition-colors dark:hover:bg-stone-700"
                      disabled={loading === u.id}
                      aria-label={t("users.actions")}
                    >
                      <DotsThreeVertical weight="duotone" className="size-4 text-stone-500 dark:text-stone-400" />
                    </button>
                    {openMenu === u.id && (
                      <div className="absolute right-4 top-10 z-10 min-w-[160px] rounded-xl border border-stone-200 bg-white py-1 shadow-lg dark:border-stone-700 dark:bg-stone-800">
                        {u.account_status === "pending" && (
                          <button
                            onClick={() => runAction(() => approveUser(u.id), u.id)}
                            className="w-full px-4 py-2 text-left text-sm text-green-700 hover:bg-green-50 dark:text-green-300 dark:hover:bg-green-900/30"
                          >
                            {t("users.approve")}
                          </button>
                        )}
                        {(["admin", "editor", "member"] as const).filter((r) => r !== u.role).map((r) => (
                          <button
                            key={r}
                            onClick={() => runAction(() => setUserRole(u.id, r), u.id)}
                            className="w-full px-4 py-2 text-left text-sm text-stone-700 hover:bg-stone-50 dark:text-stone-200 dark:hover:bg-stone-700"
                          >
                            {t("users.setRole", { role: t(`users.roles.${r}`) })}
                          </button>
                        ))}
                        {u.is_active ? (
                          <button
                            onClick={() => runAction(() => blockUser(u.id), u.id)}
                            className="w-full px-4 py-2 text-left text-sm text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-900/30"
                          >
                            {t("users.block")}
                          </button>
                        ) : (
                          <button
                            onClick={() => runAction(() => unblockUser(u.id), u.id)}
                            className="w-full px-4 py-2 text-left text-sm text-green-700 hover:bg-green-50 dark:text-green-300 dark:hover:bg-green-900/30"
                          >
                            {t("users.unblock")}
                          </button>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
