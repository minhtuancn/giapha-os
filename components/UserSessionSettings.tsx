"use client";

/**
 * UserSessionSettings — shows the current user's active sessions with revoke capability.
 * Used in /dashboard/settings.
 */

import { apiClient } from "@/utils/api/client";
import { useEffect, useState, useCallback } from "react";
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

interface Session {
  id: string;
  device_name: string | null;
  ip_address: string | null;
  last_active_at: string | null;
  created_at: string;
  expires_at: string;
}

export default function UserSessionSettings() {
  const t = useTranslations("auth");
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);
  const [revokeTarget, setRevokeTarget] = useState<Session | null>(null);
  const [revoking, setRevoking] = useState(false);
  const [toast, setToast] = useState<ToastData | null>(null);

  const fetchSessions = useCallback(async () => {
    setLoading(true);
    try {
      const response = await apiClient.get("/api/v1/auth/sessions");
      if (!response.error) {
        setSessions((response.data as { sessions: Session[] }).sessions || []);
      }
    } catch {
      // Silent
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSessions();
  }, [fetchSessions]);

  const handleRevoke = useCallback(async () => {
    if (!revokeTarget) return;
    setRevoking(true);
    try {
      const response = await apiClient.delete("/api/v1/auth/sessions", {
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId: revokeTarget.id }),
      });
      if (response.error) {
        setToast({ type: "error", message: "Không thể thu hồi phiên làm việc" });
      } else {
        setToast({ type: "success", message: "Đã thu hồi phiên làm việc" });
        setSessions((prev) => prev.filter((s) => s.id !== revokeTarget.id));
      }
    } catch {
      setToast({ type: "error", message: "Lỗi khi thu hồi phiên làm việc" });
    } finally {
      setRevoking(false);
      setRevokeTarget(null);
    }
  }, [revokeTarget]);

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
    if (!deviceName) return <Globe weight="duotone" className="size-5 text-stone-400" />;
    const lower = deviceName.toLowerCase();
    if (lower.includes("mobile") || lower.includes("iphone") || lower.includes("android")) {
      return <DeviceMobile weight="duotone" className="size-5 text-teal-500" />;
    }
    return <Monitor weight="duotone" className="size-5 text-stone-500" />;
  };

  return (
    <div className="rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 p-6">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
            {t("sessionManagement")}
          </h3>
          <p className="text-sm text-stone-500 dark:text-stone-400">
            {t("sessionList")}
          </p>
        </div>
        <button
          onClick={fetchSessions}
          disabled={loading}
          className="text-sm font-semibold text-teal-600 dark:text-teal-400 hover:text-teal-700 dark:hover:text-teal-300 transition-colors disabled:opacity-50"
        >
          {loading ? "..." : "Làm mới"}
        </button>
      </div>

      {loading && (
        <div className="space-y-2">
          {Array.from({ length: 2 }).map((_, i) => (
            <div key={i} className="h-14 bg-stone-100 dark:bg-stone-700 rounded-lg animate-pulse" />
          ))}
        </div>
      )}

      {!loading && sessions.length === 0 && (
        <div className="flex items-center gap-3 py-6 text-stone-400 dark:text-stone-500">
          <WifiX weight="duotone" className="size-6 shrink-0" />
          <p className="text-sm font-medium">Không có phiên làm việc nào</p>
        </div>
      )}

      {sessions.length > 0 && (
        <div className="space-y-2">
          {sessions.map((session) => (
            <div
              key={session.id}
              className="flex items-center justify-between gap-3 p-3 rounded-lg bg-stone-50 dark:bg-stone-700/50 hover:bg-stone-100 dark:hover:bg-stone-700 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                {getDeviceIcon(session.device_name)}
                <div className="min-w-0">
                  <p className="text-sm font-medium text-stone-800 dark:text-stone-200 truncate">
                    {session.device_name || "Unknown device"}
                  </p>
                  <div className="flex items-center gap-2 text-[11px] text-stone-400 dark:text-stone-500">
                    {session.ip_address && (
                      <span className="flex items-center gap-1">
                        <Globe weight="duotone" className="size-3" />
                        {session.ip_address}
                      </span>
                    )}
                    <span className="flex items-center gap-1">
                      <Clock weight="duotone" className="size-3" />
                      {formatDate(session.last_active_at || session.created_at)}
                    </span>
                  </div>
                </div>
              </div>

              <button
                onClick={() => setRevokeTarget(session)}
                className="shrink-0 p-2 rounded-lg text-rose-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-900/30 transition-all"
                title="Thu hồi phiên này"
              >
                <Prohibit weight="duotone" className="size-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      <ConfirmModal
        open={!!revokeTarget}
        onClose={() => setRevokeTarget(null)}
        onConfirm={handleRevoke}
        title="Thu hồi phiên làm việc"
        description="Bạn sẽ bị đăng xuất khỏi thiết bị này."
        confirmText="Thu hồi"
        cancelText="Hủy"
        variant="danger"
        loading={revoking}
      />

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
