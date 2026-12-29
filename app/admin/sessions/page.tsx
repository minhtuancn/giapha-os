"use client";

/**
 * Admin Session Management — view and revoke active sessions.
 * Fetches from GET /api/v1/admin/sessions, revokes via DELETE.
 */

import { useLoad } from "@/hooks/useLoad";
import { apiClient } from "@/utils/api/client";
import { useState, useCallback } from "react";
import { useTranslations } from "next-intl";
import {
  Monitor,
  DeviceMobile,
  Globe,
  Clock,
  Prohibit,
  WifiX,
} from "@phosphor-icons/react";
import ConfirmModal from "@/components/ConfirmModal";
import Toast from "@/components/Toast";
import type { ToastData } from "@/components/Toast";
import { readableError } from "@/utils/readableError";

interface Session {
  id: string;
  user_id: string;
  device_name: string | null;
  ip_address: string | null;
  last_active_at: string | null;
  created_at: string;
  expires_at: string;
  auth_users?: { email: string };
}

export default function AdminSessionsPage() {
  const t = useTranslations("settings.sessions");
  const tCommon = useTranslations("common");
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [revokeTarget, setRevokeTarget] = useState<Session | null>(null);
  const [revoking, setRevoking] = useState(false);
  const [toast, setToast] = useState<ToastData | null>(null);

  const fetchSessions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await apiClient.get("/api/v1/admin/sessions");
      if (response.error) {
        setError(readableError(response.error, tCommon("loadFailed")));
      } else {
        setSessions((response.data as { sessions: Session[] }).sessions || []);
      }
    } catch (err) {
      setError(tCommon("loadFailed"));
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [tCommon]);

  useLoad(fetchSessions);

  const handleRevoke = useCallback(async () => {
    if (!revokeTarget) return;
    setRevoking(true);
    try {
      const response = await apiClient.delete("/api/v1/admin/sessions", {
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId: revokeTarget.id }),
      });
      if (response.error) {
        setToast({ type: "error", message: t("revokeFailed") });
      } else {
        setToast({ type: "success", message: t("revoked") });
        setSessions((prev) => prev.filter((s) => s.id !== revokeTarget.id));
      }
    } catch {
      setToast({ type: "error", message: t("revokeError") });
    } finally {
      setRevoking(false);
      setRevokeTarget(null);
    }
  }, [revokeTarget, t]);

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return "—";
    return new Date(dateStr).toLocaleDateString("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const getDeviceIcon = (deviceName: string | null) => {
    if (!deviceName) return <Globe weight="duotone" className="size-5 text-stone-500 dark:text-stone-400" />;
    const lower = deviceName.toLowerCase();
    if (lower.includes("mobile") || lower.includes("iphone") || lower.includes("android")) {
      return <DeviceMobile weight="duotone" className="size-5 text-teal-500" />;
    }
    return <Monitor weight="duotone" className="size-5 text-stone-500 dark:text-stone-400" />;
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-stone-900 dark:text-stone-100">
            {t("adminTitle")}
          </h1>
          <p className="text-sm text-stone-500 dark:text-stone-400 mt-1">
            {t("adminDescription")}
          </p>
        </div>
        <button
          onClick={fetchSessions}
          disabled={loading}
          className="px-4 py-2 text-sm font-semibold rounded-xl bg-white dark:bg-stone-700 border border-stone-200 dark:border-stone-600 text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-600 transition-colors disabled:opacity-50"
        >
          {loading ? t("loading") : t("refresh")}
        </button>
      </div>

      {/* Error */}
      {error && (
        <div className="p-4 bg-rose-50 dark:bg-rose-900/30 border border-rose-200 dark:border-rose-800 rounded-xl text-rose-700 dark:text-rose-300 text-sm font-medium">
          {error}
        </div>
      )}

      {/* Loading */}
      {loading && !error && (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="h-20 bg-stone-100 dark:bg-stone-800 rounded-xl animate-pulse"
            />
          ))}
        </div>
      )}

      {/* Sessions list */}
      {!loading && !error && sessions.length === 0 && (
        <div className="text-center py-12">
          <WifiX weight="duotone" className="size-12 text-stone-300 dark:text-stone-600 mx-auto mb-3" />
          <p className="text-stone-500 dark:text-stone-400 font-medium">
            {t("adminEmpty")}
          </p>
        </div>
      )}

      {sessions.length > 0 && (
        <div className="space-y-3">
          {sessions.map((session) => (
            <div
              key={session.id}
              className="flex items-center justify-between gap-4 p-4 bg-white dark:bg-stone-800/80 rounded-xl border border-stone-200 dark:border-stone-700 shadow-sm"
            >
              <div className="flex items-center gap-4 min-w-0">
                {getDeviceIcon(session.device_name)}
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-stone-900 dark:text-stone-100 truncate">
                    {session.device_name || "Unknown device"}
                  </p>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    {session.auth_users?.email || "Unknown user"}
                  </p>
                  <div className="flex items-center gap-3 mt-1 flex-wrap">
                    {session.ip_address && (
                      <span className="text-xs text-stone-500 dark:text-stone-500 flex items-center gap-1">
                        <Globe weight="duotone" className="size-3" />
                        {session.ip_address}
                      </span>
                    )}
                    <span className="text-xs text-stone-500 dark:text-stone-500 flex items-center gap-1">
                      <Clock weight="duotone" className="size-3" />
                      {formatDate(session.last_active_at || session.created_at)}
                    </span>
                  </div>
                </div>
              </div>

              <button
                onClick={() => setRevokeTarget(session)}
                className="shrink-0 p-2.5 rounded-xl text-rose-500 hover:text-rose-700 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-900/30 transition-all"
                title={t("revokeThis")}
              >
                <Prohibit weight="duotone" className="size-5" />
              </button>
            </div>
          ))}
        </div>
      )}

      <ConfirmModal
        open={!!revokeTarget}
        onClose={() => setRevokeTarget(null)}
        onConfirm={handleRevoke}
        title={t("revokeTitle")}
        description={t("adminRevokeDescription", { email: revokeTarget?.auth_users?.email || "?" })}
        confirmText={t("revoke")}
        cancelText={t("cancel")}
        variant="danger"
        loading={revoking}
      />

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
