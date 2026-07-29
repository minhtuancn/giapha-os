"use client";

/**
 * LogoutButton — triggers confirmation modal, calls logout API, shows toast.
 */

import { useJWT } from "@/hooks/useJWT";
import { SignOut } from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { useState, useCallback } from "react";
import ConfirmModal from "@/components/ConfirmModal";
import Toast from "@/components/Toast";
import type { ToastData } from "@/components/Toast";

export default function LogoutButton() {
  const router = useRouter();
  const { logout } = useJWT();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [toast, setToast] = useState<ToastData | null>(null);

  const handleLogout = useCallback(async () => {
    setIsLoggingOut(true);
    try {
      await logout();
      setToast({ type: "success", message: "Đã đăng xuất thành công!" });
      // Brief pause for toast visibility, then redirect
      setTimeout(() => {
        router.push("/login");
        router.refresh();
      }, 600);
    } catch {
      setToast({ type: "error", message: "Lỗi khi đăng xuất. Vui lòng thử lại." });
      setIsLoggingOut(false);
      setShowConfirm(false);
    }
  }, [logout, router]);

  return (
    <>
      <button
        onClick={() => setShowConfirm(true)}
        className="flex items-center gap-2 w-full px-4 py-2.5 text-sm font-medium text-stone-700 dark:text-stone-200 hover:text-rose-700 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-900/30 transition-colors rounded-lg"
      >
        <SignOut weight="duotone" className="size-4" />
        Đăng xuất
      </button>

      <ConfirmModal
        open={showConfirm}
        onClose={() => { if (!isLoggingOut) setShowConfirm(false); }}
        onConfirm={handleLogout}
        title="Đăng xuất"
        description="Bạn có chắc chắn muốn đăng xuất khỏi tài khoản?"
        confirmText="Đăng xuất"
        cancelText="Hủy"
        variant="danger"
        loading={isLoggingOut}
      />

      <Toast toast={toast} onClose={() => setToast(null)} />
    </>
  );
}
