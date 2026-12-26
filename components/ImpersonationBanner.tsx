"use client";

/**
 * ImpersonationBanner — shows when an admin is impersonating another user.
 * Reads the `impersonator` claim from the JWT in localStorage.
 *
 * Uses `useSyncExternalStore` to subscribe to localStorage so the initial
 * snapshot is read during render (no setState-in-effect cascade).
 */

import { useTranslations } from "next-intl";
import { parseToken } from "@/utils/auth/jwt";
import { useCallback, useSyncExternalStore } from "react";
import { ShieldCheck } from "@phosphor-icons/react";

function readImpersonatorId(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const token = window.localStorage.getItem("giapha_access_token");
    if (!token) return null;
    const payload = parseToken(token);
    const impersonator = (payload as unknown as { impersonator?: unknown })?.impersonator;
    if (impersonator) {
      return String(impersonator);
    }
  } catch {
    // Silent
  }
  return null;
}

export default function ImpersonationBanner() {
  const t = useTranslations("admin.impersonation");
  const subscribe = useCallback(
    (onChange: () => void) => {
      if (typeof window === "undefined") return () => undefined;
      window.addEventListener("storage", onChange);
      window.addEventListener("giapha:impersonation-changed", onChange);
      return () => {
        window.removeEventListener("storage", onChange);
        window.removeEventListener("giapha:impersonation-changed", onChange);
      };
    },
    [],
  );

  const getSnapshot = useCallback(() => readImpersonatorId(), []);
  const getServerSnapshot = useCallback(() => null as string | null, []);

  const impersonatorId = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );

  if (!impersonatorId) return null;

  return (
    <div className="bg-amber-500/10 dark:bg-amber-500/20 border-b border-amber-400/30 dark:border-amber-500/30">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex items-center justify-center gap-2.5">
        <ShieldCheck weight="duotone" className="size-4 text-amber-600 dark:text-amber-400 shrink-0" />
        <p className="text-sm font-medium text-amber-800 dark:text-amber-200">
          {t("notice")}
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
          {t("exit")}
        </button>
      </div>
    </div>
  );
}
