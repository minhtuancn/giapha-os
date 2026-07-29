"use client";

/**
 * ImpersonationBanner — shows when an admin is impersonating another user.
 * Reads the `impersonator` claim from the JWT in localStorage.
 */

import { parseToken } from "@/utils/auth/jwt";
import { useEffect, useState } from "react";
import { Prohibit, ShieldCheck } from "@phosphor-icons/react";

export default function ImpersonationBanner() {
  const [impersonatorId, setImpersonatorId] = useState<string | null>(null);

  useEffect(() => {
    try {
      const token = typeof window !== "undefined"
        ? localStorage.getItem("giapha_access_token")
        : null;
      if (token) {
        const payload = parseToken(token);
        if (payload && (payload as any).impersonator) {
          setImpersonatorId((payload as any).impersonator);
        }
      }
    } catch {
      // Silent
    }
  }, []);

  if (!impersonatorId) return null;

  return (
    <div className="bg-amber-500/10 dark:bg-amber-500/20 border-b border-amber-400/30 dark:border-amber-500/30">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex items-center justify-center gap-2.5">
        <ShieldCheck weight="duotone" className="size-4 text-amber-600 dark:text-amber-400 shrink-0" />
        <p className="text-sm font-medium text-amber-800 dark:text-amber-200">
          Bạn đang xem với tư cách người dùng khác (Impersonation)
        </p>
        <button
          onClick={() => {
            // Clear tokens and redirect to login
            localStorage.removeItem("giapha_access_token");
            localStorage.removeItem("giapha_refresh_token");
            window.location.href = "/login";
          }}
          className="text-sm font-bold text-amber-700 dark:text-amber-300 hover:text-amber-800 dark:hover:text-amber-200 ml-2 underline underline-offset-2"
        >
          Thoát
        </button>
      </div>
    </div>
  );
}
