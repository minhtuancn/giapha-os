"use client";

import { useJWT } from "@/hooks/useJWT";
import {SignOut} from "@phosphor-icons/react"
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function LogoutButton() {
  const router = useRouter();
  const { logout } = useJWT();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      logout();
      router.push("/login");
      router.refresh(); // Refresh to clear any cached Server Component data
    } catch (error) {
      console.error("Lỗi đăng xuất:", error);
      setIsLoggingOut(false);
    }
  };

  return (
    <button
      onClick={handleLogout}
      disabled={isLoggingOut}
      className="flex items-center gap-2 w-full px-4 py-2.5 text-sm font-medium text-stone-700 dark:text-stone-200 hover:text-rose-700 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-900/30 transition-colors"
    >
      <SignOut weight="duotone" className="size-4" />
      {isLoggingOut ? "Đang xử lý..." : "Đăng xuất"}
    </button>
  );
}
