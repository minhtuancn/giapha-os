"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { apiClient } from "@/utils/api/client";
import DataImportExport from "@/components/DataImportExport";

export default function DataManagementPage() {
  const t = useTranslations("dataManagement");
  const router = useRouter();
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const checkAdmin = async () => {
      try {
        const response = await apiClient.get("/api/v1/auth/me");
        const userRole = (response.data as any)?.user?.role;
        if (userRole !== "admin") {
          router.push("/dashboard");
          return;
        }
        setIsAdmin(true);
      } catch {
        router.push("/dashboard");
      } finally {
        setLoading(false);
      }
    };

    checkAdmin();
  }, [router]);

  if (loading) {
    return (
      <main className="flex-1 overflow-auto bg-stone-50/50 flex flex-col pt-8 relative w-full items-center justify-center">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-amber-600"></div>
          <p className="text-sm text-stone-500 mt-3">{t("checkingPermissions")}</p>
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
            <h1 className="title">{t("title")}</h1>
            <p className="text-stone-500 mt-2 text-sm sm:text-base max-w-2xl">
              {t("description")}
            </p>
          </div>
        </div>

        <DataImportExport />
      </div>
    </main>
  );
}
