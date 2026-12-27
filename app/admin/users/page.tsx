// app/admin/users/page.tsx
import { getIsAdmin } from "@/utils/auth/queries";
import { redirect } from "next/navigation";
import { getDb } from "@/lib/db";
import { getAccountNames } from "@/utils/accountNames";
import {UsersThree} from "@phosphor-icons/react/ssr"
import UsersTableClient from "./UsersTableClient";
import { getTranslations } from "next-intl/server";

export const dynamic = "force-dynamic";

type FilterTab = "all" | "pending" | "blocked";

interface PageProps {
  searchParams: Promise<{ tab?: string }>;
}

export default async function AdminUsersPage({ searchParams }: PageProps) {
  const t = await getTranslations("admin");
  const isAdmin = await getIsAdmin();
  if (!isAdmin) redirect("/dashboard");

  const params = await searchParams;
  const tab = (params.tab ?? "all") as FilterTab;

  const db = getDb();

  // Fetch profiles
  const { data: profiles } = await db
    .from("profiles")
    .select("id, full_name, role, account_status, is_active, created_at")
    .execute();

  // Fetch auth_users for emails
  const { data: authUsers } = await db
    .from("auth_users")
    .select("id, email, created_at")
    .execute();

  const names = await getAccountNames((profiles ?? []).map((p: { id: string }) => p.id));

  // Merge by id
  const authMap = new Map(
    (authUsers ?? []).map((u: { id: string; email: string; created_at: string }) => [u.id, u]),
  );

  const merged = (profiles ?? []).map(
    (p: {
      id: string;
      full_name: string | null;
      role: string;
      account_status: string;
      is_active: boolean;
      created_at: string;
    }) => ({
      ...p,
      full_name: names.get(p.id) ?? null,
      email: authMap.get(p.id)?.email ?? "",
    }),
  );

  // Apply tab filter
  const filtered = merged.filter((u) => {
    if (tab === "pending") return u.account_status === "pending";
    if (tab === "blocked") return !u.is_active;
    return true;
  });

  const counts = {
    all:     merged.length,
    pending: merged.filter((u) => u.account_status === "pending").length,
    blocked: merged.filter((u) => !u.is_active).length,
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6 px-4 sm:px-6 py-8">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <UsersThree weight="duotone" className="size-6 text-teal-600 dark:text-teal-400" />
          <div>
            <h1 className="text-2xl font-serif font-bold text-stone-900 dark:text-stone-100">{t("users.title")}</h1>
            <p className="text-sm text-stone-500 mt-0.5 dark:text-stone-400">{t("users.description")}</p>
          </div>
        </div>
      </div>

      <UsersTableClient users={filtered} tab={tab} counts={counts} />
    </div>
  );
}
