"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import {CheckCircle, ShieldCheck} from "@phosphor-icons/react"
import { customFetch } from "@/utils/api/fetch";

interface PersonVerificationButtonProps {
  personId: string;
  verifications: any[];
  currentUserId?: string;
  onVerifyChanged?: () => void;
}

export default function PersonVerificationButton({
  personId,
  verifications = [],
  currentUserId,
  onVerifyChanged,
}: PersonVerificationButtonProps) {
  const t = useTranslations("memberDetail.verification");
  const [loading, setLoading] = useState(false);
  const [localVerifications, setLocalVerifications] = useState(verifications);
  
  const hasVerified = currentUserId
    ? localVerifications.some((v) => v.verifier_id === currentUserId)
    : false;

  const count = localVerifications.length;

  const handleToggle = async () => {
    if (!currentUserId || loading) return;
    
    setLoading(true);
    try {
      const res = await customFetch(`/api/v1/persons/${personId}/verify`, {
        method: "POST",
      });
      if (res.ok) {
        const { verified } = await res.json();
        
        if (verified) {
          setLocalVerifications([...localVerifications, { verifier_id: currentUserId }]);
        } else {
          setLocalVerifications(localVerifications.filter(v => v.verifier_id !== currentUserId));
        }
        
        if (onVerifyChanged) onVerifyChanged();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex items-center gap-3 bg-white font-sans dark:bg-stone-800 px-3 py-2 rounded-xl border border-stone-200 dark:border-stone-700 shadow-sm">
      <div className="flex items-center gap-1.5 text-stone-600 dark:text-stone-400 text-sm font-medium">
        <ShieldCheck weight="duotone" className="size-4 text-emerald-600 dark:text-emerald-400" />
        <span>{t("count", { count })}</span>
      </div>
      
      {currentUserId && (
        <button
          onClick={handleToggle}
          disabled={loading}
          className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 ${
            hasVerified
              ? "bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-900/40"
              : "bg-stone-100 dark:bg-stone-700 text-stone-600 dark:text-stone-400 hover:bg-stone-200 dark:hover:bg-stone-600"
          }`}
        >
          {hasVerified ? (
            <>
              <CheckCircle weight="duotone" className="size-3.5" /> {t("verified")}
            </>
          ) : (
            t("verify")
          )}
        </button>
      )}
    </div>
  );
}
