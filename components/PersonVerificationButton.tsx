"use client";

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
    <div className="flex items-center gap-3 bg-white px-3 py-2 rounded-xl border border-stone-200 shadow-sm mt-3">
      <div className="flex items-center gap-1.5 text-stone-600 text-sm font-medium">
        <ShieldCheck weight="duotone" className="size-4 text-green-600" />
        <span>{count} lượt xác minh</span>
      </div>
      
      {currentUserId && (
        <button
          onClick={handleToggle}
          disabled={loading}
          className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 ${
            hasVerified
              ? "bg-green-50 text-green-700 hover:bg-green-100"
              : "bg-stone-100 text-stone-600 hover:bg-stone-200"
          }`}
        >
          {hasVerified ? (
            <>
              <CheckCircle weight="duotone" className="size-3.5" /> Đã xác minh
            </>
          ) : (
            "Xác minh thông tin"
          )}
        </button>
      )}
    </div>
  );
}
