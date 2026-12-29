import { useTranslations } from "next-intl";
import React from 'react';
import {Question, Plus} from "@phosphor-icons/react/ssr";
import Link from 'next/link';

interface DetailEmptyProps {
  title?: string;
  description?: string;
  addUrl?: string;
  addLabel?: string;
  action?: React.ReactNode;
}

export const DetailEmpty: React.FC<DetailEmptyProps> = ({
  title,
  description,
  addUrl,
  addLabel,
  action,
}) => {
  const t = useTranslations("detailPage");
  return (
    <div className="flex flex-col items-center justify-center py-20 px-4 text-center">
      <div className="w-16 h-16 bg-stone-100 dark:bg-stone-800 rounded-full flex items-center justify-center mb-4">
        <Question weight="duotone" className="w-8 h-8 text-stone-500 dark:text-stone-600" />
      </div>
      <h3 className="text-xl font-bold text-stone-900 dark:text-white mb-2">
        {title ?? t("emptyTitle")}
      </h3>
      <p className="text-stone-500 dark:text-stone-400 max-w-md mb-8">
        {description ?? t("emptyDescription")}
      </p>
      <div className="flex flex-wrap items-center justify-center gap-4">
        {action}
        {addUrl && (
          <Link
            href={addUrl}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-600 hover:bg-teal-700 rounded-md transition-colors"
          >
            <Plus className="w-4 h-4" />
            {addLabel ?? t("add")}
          </Link>
        )}
      </div>
    </div>
  );
};