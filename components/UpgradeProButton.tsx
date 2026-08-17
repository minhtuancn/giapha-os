"use client";

import { useState } from "react";
import { getAccessToken } from "@/utils/auth/jwt";
import { customFetch } from "@/utils/api/fetch";
import { CircleNotch } from "@phosphor-icons/react";
import { CheckCircle, CreditCard } from "@phosphor-icons/react";

const PRO_PRICE_VND = 199000;

interface FamilyOption {
  id: string;
  name: string;
  slug?: string;
}

interface UpgradeProButtonProps {
  /** Optional: fixed family to upgrade. When omitted, the user picks from their families. */
  familyId?: string;
  /** Compact variant for in-dashboard CTAs. */
  compact?: boolean;
  className?: string;
}

/**
 * UpgradeProButton — starts the VNPay checkout for the Pro plan.
 * Calls POST /api/v1/payment/vnpay/create-payment and redirects to the
 * gateway. Falls back gracefully when VNPay is not configured yet.
 */
export default function UpgradeProButton({
  familyId,
  compact = false,
  className = "",
}: UpgradeProButtonProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [families, setFamilies] = useState<FamilyOption[] | null>(null);
  const [picking, setPicking] = useState(false);
  const [notConfigured, setNotConfigured] = useState(false);

  async function startCheckout(targetFamilyId: string) {
    setBusy(true);
    setError(null);
    try {
      const token = getAccessToken();
      const res = await customFetch("/api/v1/payment/vnpay/create-payment", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ family_id: targetFamilyId }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.paymentUrl) {
        window.location.href = data.paymentUrl;
        return;
      }
      if (data.code && data.code.endsWith("_NOT_CONFIGURED")) {
        setError("Cổng thanh toán chưa được cấu hình.");
        setNotConfigured(true);
      } else {
        setError(data.error || "Không thể tạo đơn thanh toán. Vui lòng thử lại.");
      }
    } catch {
      setError("Lỗi kết nối. Vui lòng thử lại.");
    } finally {
      setBusy(false);
    }
  }

  async function handleClick() {
    if (familyId) {
      await startCheckout(familyId);
      return;
    }
    // No fixed family — load the user's families and let them pick.
    setError(null);
    try {
      const token = getAccessToken();
      if (!token) {
        window.location.href = "/login";
        return;
      }
      const res = await customFetch("/api/v1/families");
      const data = await res.json().catch(() => ({}));
      const list: FamilyOption[] = data.families || [];
      if (list.length === 0) {
        setError("Bạn chưa là thành viên của gia phả nào. Vào phần Gia phả để tạo mới.");
        return;
      }
      if (list.length === 1) {
        await startCheckout(list[0].id);
        return;
      }
      setFamilies(list);
      setPicking(true);
    } catch {
      setError("Không tải được danh sách gia phả. Vui lòng thử lại.");
    }
  }

  const base =
    "inline-flex items-center justify-center gap-2 rounded-xl font-semibold text-sm transition-all shadow-sm hover:-translate-y-0.5 " +
    (compact ? "px-4 py-2 " : "px-6 py-3 ") +
    className ||
    "bg-amber-500 hover:bg-amber-600 text-white";

  return (
    <div className="inline-flex flex-col items-stretch gap-2">
      <button type="button" disabled={busy} onClick={handleClick} className={base + (busy ? " opacity-60" : "")}>
        {busy ? <CircleNotch className="size-4 animate-spin" /> : <CreditCard weight="duotone" className="size-4" />}
        {busy ? "Đang tạo đơn..." : `Nâng cấp Pro — ${PRO_PRICE_VND.toLocaleString("vi-VN")}đ/năm`}
      </button>
      {error && <p className="text-sm text-rose-600 dark:text-rose-400">{error}</p>}
      {notConfigured && (
        <a
          href="/admin/families"
          className="text-sm text-teal-600 dark:text-teal-400 font-medium underline underline-offset-2 hover:text-teal-700"
        >
          Nếu bạn là quản trị viên — kích hoạt gói Pro trực tiếp tại Trang quản trị →
        </a>
      )}

      {picking && families && (
        <div className="rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 p-3 shadow-lg space-y-2">
          <p className="text-sm font-medium text-stone-700 dark:text-stone-200">Chọn gia phả để nâng cấp:</p>
          {families.map((f) => (
            <button
              key={f.id}
              type="button"
              disabled={busy}
              onClick={() => startCheckout(f.id)}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-lg bg-stone-50 dark:bg-stone-700 hover:bg-amber-50 dark:hover:bg-stone-600 text-left text-sm text-stone-800 dark:text-stone-100"
            >
              <CheckCircle weight="duotone" className="size-4 text-teal-600 shrink-0" />
              <span className="truncate">{f.name}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
