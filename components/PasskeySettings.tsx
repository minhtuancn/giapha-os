"use client";

/**
 * PasskeySettings — WebAuthn / biometric registration and management.
 * Users can register passkeys (Touch ID, Face ID, Windows Hello) for passwordless login.
 */

import { apiClient } from "@/utils/api/client";
import { useState, useCallback } from "react";
import { Fingerprint, CheckCircle } from "@phosphor-icons/react";
import Toast from "@/components/Toast";
import type { ToastData } from "@/components/Toast";

interface Passkey {
  id: string;
  device_name: string | null;
  created_at: string;
  last_used_at: string | null;
}

export default function PasskeySettings() {
  const [passkeys, setPasskeys] = useState<Passkey[]>([]);
  const [loading, setLoading] = useState(true);
  const [registering, setRegistering] = useState(false);
  const [toast, setToast] = useState<ToastData | null>(null);

  // Load existing passkeys
  const fetchPasskeys = useCallback(async () => {
    setLoading(true);
    try {
      const response = await apiClient.get("/api/v1/auth/webauthn/credentials");
      if (!response.error) {
        setPasskeys((response.data as { credentials: Passkey[] }).credentials || []);
      }
    } catch {
      // Passkey support not available
    } finally {
      setLoading(false);
    }
  }, []);

  // Register new passkey (requires @simplewebauthn/browser on client)
  const handleRegister = useCallback(async () => {
    if (typeof window === "undefined") return;

    setRegistering(true);
    try {
      // 1. Get registration options from server
      const optsResponse = await apiClient.post("/api/v1/auth/webauthn/register", {});
      if (optsResponse.error || !optsResponse.data) {
        setToast({ type: "error", message: "Không thể bắt đầu đăng ký" });
        return;
      }

      const { options } = optsResponse.data as { options: PublicKeyCredentialCreationOptions };

      // 2. Create credential via browser WebAuthn API
      // @simplewebauthn/browser provides startRegistration()
      const { startRegistration } = await import("@simplewebauthn/browser");
      const credential = await startRegistration({ optionsJSON: options as any });

      // 3. Send credential to server for verification
      const verifyResponse = await apiClient.post("/api/v1/auth/webauthn/register/verify", {
        credential,
        deviceName: `${navigator.userAgent}`,
      });

      if (verifyResponse.error) {
        setToast({ type: "error", message: "Xác minh thất bại. Vui lòng thử lại." });
      } else {
        setToast({ type: "success", message: "Đã đăng ký passkey thành công!" });
        await fetchPasskeys();
      }
    } catch (err: any) {
      if (err?.name === "AbortError" || err?.message?.includes("cancelled")) {
        // User cancelled
      } else {
        setToast({ type: "error", message: "Lỗi khi đăng ký passkey" });
        console.error(err);
      }
    } finally {
      setRegistering(false);
    }
  }, [fetchPasskeys]);

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return "Chưa sử dụng";
    return new Date(dateStr).toLocaleDateString("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  };

  return (
    <div className="rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 p-6">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-base font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
            <Fingerprint weight="duotone" className="size-5 text-teal-600" />
            Passkey / Vân tay
          </h3>
          <p className="text-sm text-stone-500 dark:text-stone-400">
            Đăng nhập bằng vân tay, Face ID hoặc Windows Hello
          </p>
        </div>
        <button
          onClick={handleRegister}
          disabled={registering}
          className="px-4 py-2 text-sm font-semibold rounded-xl bg-teal-600 hover:bg-teal-700 dark:bg-teal-500 dark:hover:bg-teal-600 text-white transition-colors disabled:opacity-50 disabled:cursor-wait"
        >
          {registering ? "Đang đăng ký..." : "Thêm passkey"}
        </button>
      </div>

      {/* Feature explanation for browsers that don't support WebAuthn */}
      {typeof window !== "undefined" && !window.PublicKeyCredential && (
        <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-900/30 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300 text-sm font-medium">
          Trình duyệt của bạn không hỗ trợ WebAuthn. Vui lòng sử dụng Chrome, Edge, Safari hoặc Firefox mới nhất.
        </div>
      )}

      {loading && (
        <div className="h-12 bg-stone-100 dark:bg-stone-700 rounded-lg animate-pulse" />
      )}

      {!loading && passkeys.length === 0 && (
        <p className="text-sm text-stone-400 dark:text-stone-500 py-4 text-center">
          Chưa có passkey nào. Nhấn &ldquo;Thêm passkey&rdquo; để đăng ký.
        </p>
      )}

      {passkeys.length > 0 && (
        <div className="space-y-2">
          {passkeys.map((pk) => (
            <div
              key={pk.id}
              className="flex items-center justify-between p-3 rounded-lg bg-stone-50 dark:bg-stone-700/50"
            >
              <div className="flex items-center gap-3">
                <CheckCircle weight="duotone" className="size-5 text-emerald-500" />
                <div>
                  <p className="text-sm font-medium text-stone-800 dark:text-stone-200">
                    {pk.device_name || "Passkey"}
                  </p>
                  <p className="text-[11px] text-stone-400 dark:text-stone-500">
                    Lần cuối: {formatDate(pk.last_used_at)}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
