"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { apiClient } from "@/utils/api/client";
import { Invitation, Branch } from "@/types";
import InvitationManager from "./InvitationManager";

export default function InvitationsPage() {
  const t = useTranslations("invitations");
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [branches, setBranches] = useState<Pick<Branch, "id" | "name">[]>([]);
  const [isAdmin, setIsAdmin] = useState(false);

  const baseUrl =
    typeof window !== "undefined"
      ? window.location.origin
      : process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        setError(null);

        // Check admin status
        const settingsRes = await apiClient.get("/api/v1/settings");
        const userRole = (settingsRes.data as any)?.role;
        if (userRole !== "admin") {
          router.push("/dashboard");
          return;
        }
        setIsAdmin(true);

        // Fetch invitations and branches
        const [invRes, branchRes] = await Promise.all([
          apiClient.get("/api/v1/invitations?limit=1000&order_by=created_at&order_direction=desc"),
          apiClient.get("/api/v1/branches?limit=1000&order_by=name"),
        ]);

        if (invRes.error) {
          throw new Error(invRes.error.message || "Failed to fetch invitations");
        }
        if (branchRes.error) {
          throw new Error(branchRes.error.message || "Failed to fetch branches");
        }

        setInvitations((invRes.data as any)?.invitations || []);
        setBranches((branchRes.data as any)?.branches || []);
      } catch (err) {
        console.error("Error fetching invitations:", err);
        setError((err as Error).message || "Failed to load invitations");
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [router]);

  if (loading) {
    return (
      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
        <div className="mb-8">
          <h1 className="title">{t("title")}</h1>
        </div>
        <div className="text-center py-8">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-amber-600"></div>
          <p className="text-sm text-stone-500 mt-3">{t("loading")}</p>
        </div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
        <div className="mb-8">
          <h1 className="title">{t("title")}</h1>
        </div>
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <p className="text-sm text-red-700">{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="mt-3 px-4 py-2 bg-red-600 text-white rounded-lg text-sm hover:bg-red-700"
          >
            {t("retry")}
          </button>
        </div>
      </main>
    );
  }

  if (!isAdmin) {
    return null;
  }

  return (
    <main className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
      <div className="mb-8">
        <h1 className="title">{t("title")}</h1>
        <p className="text-stone-500 mt-1 text-sm">
          {t("description")}
        </p>
      </div>
      <InvitationManager
        invitations={invitations}
        branches={branches}
        baseUrl={baseUrl}
      />
    </main>
  );
}
