"use client";

import { useTranslations } from "next-intl";
import { deleteMemberProfile } from "@/app/actions/member";
import {Warning, X} from "@phosphor-icons/react"
import { isRedirectError } from "next/dist/client/components/redirect-error";
import { useState } from "react";
import { readableError } from "@/utils/readableError";

interface DeleteMemberButtonProps {
  memberId: string;
}

export default function DeleteMemberButton({
  memberId,
}: DeleteMemberButtonProps) {
  const t = useTranslations("memberDetail.delete");
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleDelete = async () => {
    if (
      !window.confirm(
        t("confirm"),
      )
    ) {
      return;
    }

    setIsDeleting(true);
    setError(null);
    try {
      const result = await deleteMemberProfile(memberId);
      if (result?.error) {
        setError(result.error);
        setIsDeleting(false);
        return;
      }
      // Note: the server action will redirect on success
    } catch (err) {
      if (isRedirectError(err)) {
        throw err;
      }
      console.error("Delete failed:", err);
      setError(
        readableError(err, t("failed")),
      );
      setIsDeleting(false);
    }
  };

  return (
    <div className="relative">
      <button
        onClick={handleDelete}
        disabled={isDeleting}
        className="px-4 py-2 bg-rose-100 text-rose-800 rounded-md hover:bg-rose-200 font-medium text-sm disabled:opacity-50 disabled:cursor-not-allowed transition-colors dark:bg-rose-900/40 dark:text-rose-300 dark:hover:bg-rose-900/50"
      >
        {isDeleting ? t("deleting") : t("button")}
      </button>

      {error && (
        <div className="absolute right-0 top-full mt-2 w-72 p-3 bg-rose-50 border border-rose-200 rounded-lg shadow-lg z-50 animate-in fade-in slide-in-from-top-2 duration-200 dark:bg-rose-900/30 dark:border-rose-800">
          <div className="flex items-start gap-2 text-sm text-rose-800 dark:text-rose-300">
            <Warning weight="duotone" className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
            <div className="flex-1 pr-4">{error}</div>
            <button
              onClick={() => setError(null)}
              className="absolute top-2 right-2 text-rose-400 hover:text-rose-600 transition-colors dark:hover:text-rose-400"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
