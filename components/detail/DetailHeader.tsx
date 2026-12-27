import { useTranslations } from "next-intl";
import React from 'react';
import Link from 'next/link';
import {CaretLeft, PencilSimple, Trash} from "@phosphor-icons/react/ssr";

interface DetailHeaderProps {
  title: string;
  subtitle?: string;
  canEdit?: boolean;
  editHref?: string;
  canDelete?: boolean;
  deleteId?: string;
  onDelete?: (id: string) => void;
  actions?: React.ReactNode;
  backHref?: string;
  badge?: React.ReactNode;
}

export const DetailHeader: React.FC<DetailHeaderProps> = ({
  title,
  subtitle,
  canEdit,
  editHref,
  canDelete,
  deleteId,
  onDelete,
  actions,
  backHref,
  badge,
}) => {
  const t = useTranslations("detailPage");
  return (
    <div className="flex flex-col gap-4 pb-6 border-b border-stone-200 dark:border-stone-800 mb-6">
      <div className="flex min-w-0 items-center gap-2">
        <Link
          href={backHref || '#'}
          className="p-2 -ml-2 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-full transition-colors"
          aria-label={t("back")}
        >
          <CaretLeft weight="duotone" className="w-5 h-5 text-stone-500 dark:text-stone-400" />
        </Link>
        <div className="flex flex-col min-w-0">
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-2xl font-bold text-stone-900 dark:text-white max-w-full break-words">
              {title}
            </h1>
            {badge}
          </div>
          {subtitle && (
            <p className="text-sm text-stone-500 dark:text-stone-400 break-words mt-1">
              {subtitle}
            </p>
          )}
        </div>
        <div className="ml-auto flex shrink-0 items-center gap-2">
          {actions}
          {canEdit && editHref && (
            <Link
              href={editHref}
              aria-label={t("edit")}
              className="inline-flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-white bg-teal-600 hover:bg-teal-700 rounded-md transition-colors"
            >
              <PencilSimple weight="duotone" className="w-4 h-4" />
              <span className="hidden sm:inline">{t("edit")}</span>
            </Link>
          )}
          {canDelete && deleteId && onDelete && (
            <button
              onClick={() => onDelete(deleteId)}
              className="p-2 text-stone-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/20 rounded-md transition-colors dark:text-stone-400 dark:hover:text-rose-400"
              aria-label={t("delete")}
            >
              <Trash weight="duotone" className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
