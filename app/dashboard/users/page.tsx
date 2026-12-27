import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import AdminUserList from "@/components/AdminUserList";
import PendingApprovalQueue from "@/components/PendingApprovalQueue";
import { getDb } from "@/lib/db";
import type { AdminUserData } from "@/types";
import { getScopedDb } from "@/utils/auth/family-access";
import { getIsAdmin, getUser } from "@/utils/auth/queries";

export default async function AdminUsersPage() {
  const t = await getTranslations("userDetail");
  const [user, isAdmin] = await Promise.all([getUser(), getIsAdmin()]);
  if (!user || !isAdmin) redirect("/dashboard");

  const db = getDb();
  const [profiles, logins, accounts, persons] = await Promise.all([
    db
      .from("profiles")
      .select("id, role, is_active, account_status, created_at, linked_person_id")
      .neq("account_status", "deleted")
      .order("created_at", { ascending: false })
      .execute(),
    db.from("auth_users").select("id, email").execute(),
    db.from("accounts").select("user_id, provider, email").execute(),
    (await getScopedDb())
      .from("persons")
      .select("id, full_name, birth_year, generation")
      .order("generation", { ascending: true })
      .execute(),
  ]);
  if (profiles.error || logins.error) throw new Error("Failed to load users");

  const emails = new Map<string, string>(
    (logins.data ?? []).map((login: { id: string; email: string }) => [login.id, login.email]),
  );
  const users: AdminUserData[] = (profiles.data ?? []).map((profile) => ({
    ...profile,
    email: emails.get(profile.id) ?? "",
    accounts: (accounts.data ?? [])
      .filter((account) => account.user_id === profile.id)
      .map(({ provider, email }) => ({ provider, email })),
  }));

  return (
    <main className="flex-1 overflow-auto bg-stone-50/50 flex flex-col pt-8 relative w-full dark:bg-stone-800/60">
      <div className="max-w-7xl mx-auto px-4 pb-8 sm:px-6 lg:px-8 w-full relative z-10">
        <div className="mb-8 flex flex-col sm:flex-row justify-between items-start sm:items-center">
          <div>
            <h1 className="title">{t("listTitle")}</h1>
            <p className="text-stone-500 mt-2 text-sm sm:text-base dark:text-stone-400">
              {t("listDescription")}
            </p>
          </div>
        </div>

        {/* Pending approval queue (shows only when there are pending users) */}
        <PendingApprovalQueue pendingUsers={users.filter((u) => u.account_status === "pending")} />

        <AdminUserList
          initialUsers={users.filter((u) => u.account_status !== "pending")}
          currentUserId={user.id}
          persons={persons.data ?? []}
        />
      </div>
    </main>
  );
}
