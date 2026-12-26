import { useTranslations } from "next-intl";
import React from 'react';
import {Warning, ArrowClockwise, CaretLeft} from "@phosphor-icons/react/ssr";
import Link from 'next/link';

interface DetailErrorProps {
  message?: string;
  onRetry?: () => void;
  backHref?: string;
}

export const DetailError: React.FC<DetailErrorProps> = ({
  message,
  onRetry,
  backHref,
}) => {
  const t = useTranslations("detailPage");
  return (
    <div className="flex flex-col items-center justify-center py-20 px-4 text-center">
      <div className="w-16 h-16 bg-rose-100 dark:bg-rose-900/20 rounded-full flex items-center justify-center mb-4">
        <Warning weight="duotone" className="w-8 h-8 text-rose-600 dark:text-rose-500" />
      </div>
      <h3 className="text-xl font-bold text-stone-900 dark:text-white mb-2">
        {t("errorTitle")}
      </h3>
      <p className="text-stone-500 dark:text-stone-400 max-w-md mb-8">
        {message ?? t("errorDescription")}
      </p>
      <div className="flex flex-wrap items-center justify-center gap-4">
        {backHref && (
          <Link
            href={backHref}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-stone-700 dark:text-stone-200 bg-white dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-md hover:bg-stone-50 dark:hover:bg-stone-700 transition-colors"
          >
            <CaretLeft weight="duotone" className="w-4 h-4" />
            {t("back")}
          </Link>
        )}
        {onRetry && (
          <button
            onClick={onRetry}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-600 hover:bg-teal-700 rounded-md transition-colors"
          >
            <ArrowClockwise className="w-4 h-4" />
            {t("retry")}
          </button>
        )}
      </div>
    </div>
  );
};
