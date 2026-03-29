"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiClient } from "@/utils/api/client";
import DataImportExport from "@/components/DataImportExport";

export default function DataManagementPage() {
  const router = useRouter();
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const checkAdmin = async () => {
      try {
        const response = await apiClient.get("/api/v1/me");
        const userRole = (response.data as any)?.profile?.role;
        if (userRole !== "admin") {
          router.push("/dashboard");
          return;
        }
        setIsAdmin(true);
      } catch (err) {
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
          <p className="text-sm text-stone-500 mt-3">Đang kiểm tra quyền...</p>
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
            <h1 className="title">Sao lưu & Phục hồi</h1>
            <p className="text-stone-500 mt-2 text-sm sm:text-base max-w-2xl">
              Quản lý dữ liệu an toàn. Bạn có thể tải xuống bản sao lưu để lưu
              trữ hoặc phục hồi lại dữ liệu từ file đã lưu. Tính năng này chỉ
              dành cho Quản trị viên.
            </p>
          </div>
        </div>

        <DataImportExport />
      </div>
    </main>
  );
}
