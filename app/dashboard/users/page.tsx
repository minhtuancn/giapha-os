"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiClient } from "@/utils/api/client";
import AdminUserList from "@/components/AdminUserList";
import PendingApprovalQueue from "@/components/PendingApprovalQueue";
import { AdminUserData } from "@/types";

export default function AdminUsersPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [users, setUsers] = useState<AdminUserData[]>([]);
  const [pendingUsers, setPendingUsers] = useState<AdminUserData[]>([]);
  const [persons, setPersons] = useState<any[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string>("");

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        setError(null);

        // Check admin status
        const meRes = await apiClient.get("/api/v1/auth/me");
        const user = (meRes.data as any)?.user;
        const userRole = user?.role;
        if (userRole !== "admin") {
          router.push("/dashboard");
          return;
        }
        setIsAdmin(true);
        setCurrentUserId(user?.id ?? "");

        // Fetch all users, persons, profiles, and accounts in parallel
        const [usersRes, personsRes, profilesRes, accountsRes] = await Promise.all([
          apiClient.get("/api/v1/users?limit=1000"),
          apiClient.get("/api/v1/persons?limit=1000&order_by=generation&order_direction=asc"),
          apiClient.get("/api/v1/profiles?limit=1000"),
          apiClient.get("/api/v1/admin/social/accounts"),
        ]);

        if (usersRes.error) {
          throw new Error(usersRes.error.message || "Failed to fetch users");
        }

        const usersList = (usersRes.data as any)?.users || [];
        const personsList = (personsRes.data as any)?.persons || [];
        const profilesList = (profilesRes.data as any)?.profiles || [];
        const accountsList = (accountsRes.data as any)?.accounts || [];

        // Build link map from profiles
        const linkMap = new Map(
          profilesList.map((p: any) => [p.id, p.linked_person_id])
        );

        // Build accounts map from accounts
        const accountsMap = new Map<string, { provider: string; email: string | null }[]>();
        accountsList.forEach((acc: any) => {
          const existing = accountsMap.get(acc.user_id) || [];
          existing.push({ provider: acc.provider, email: acc.email });
          accountsMap.set(acc.user_id, existing);
        });

        // Enrich users with linked_person_id and accounts
        const enrichedUsers = usersList.map((u: any) => ({
          ...u,
          linked_person_id: linkMap.get(u.id) ?? null,
          accounts: accountsMap.get(u.id) ?? [],
        }));

        // Separate pending from active
        const pending = enrichedUsers.filter(
          (u: any) => u.account_status === "pending"
        );
        const active = enrichedUsers.filter(
          (u: any) => u.account_status !== "pending"
        );

        setUsers(active.length > 0 ? active : enrichedUsers);
        setPendingUsers(pending);
        setPersons(personsList);
      } catch (err) {
        console.error("Error fetching admin data:", err);
        setError((err as Error).message || "Failed to load user management");
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [router]);

  if (loading) {
    return (
      <main className="flex-1 overflow-auto bg-stone-50/50 flex flex-col pt-8 relative w-full">
        <div className="max-w-7xl mx-auto px-4 pb-8 sm:px-6 lg:px-8 w-full relative z-10">
          <div className="text-center py-8">
            <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-amber-600"></div>
            <p className="text-sm text-stone-500 mt-3">Đang tải danh sách người dùng...</p>
          </div>
        </div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="flex-1 overflow-auto bg-stone-50/50 flex flex-col pt-8 relative w-full">
        <div className="max-w-7xl mx-auto px-4 pb-8 sm:px-6 lg:px-8 w-full relative z-10">
          <h1 className="title mb-4">Quản lý Người dùng</h1>
          <div className="bg-red-50 border border-red-200 rounded-lg p-4">
            <p className="text-sm text-red-700">{error}</p>
            <button
              onClick={() => window.location.reload()}
              className="mt-3 px-4 py-2 bg-red-600 text-white rounded-lg text-sm hover:bg-red-700"
            >
              Thử lại
            </button>
          </div>
        </div>
      </main>
    );
  }

  if (!isAdmin) {
    return null;
  }

  return (
    <main className="flex-1 overflow-auto bg-stone-50/50 flex flex-col pt-8 relative w-full">
      <div className="max-w-7xl mx-auto px-4 pb-8 sm:px-6 lg:px-8 w-full relative z-10">
        <div className="mb-8 flex flex-col sm:flex-row justify-between items-start sm:items-center">
          <div>
            <h1 className="title">Quản lý Người dùng</h1>
            <p className="text-stone-500 mt-2 text-sm sm:text-base">
              Danh sách các tài khoản đang tham gia vào hệ thống.
            </p>
          </div>
        </div>

        {/* Pending approval queue (shows only when there are pending users) */}
        <PendingApprovalQueue pendingUsers={pendingUsers} />

        <AdminUserList
          initialUsers={users}
          currentUserId={currentUserId}
          persons={persons}
        />
      </div>
    </main>
  );
}
