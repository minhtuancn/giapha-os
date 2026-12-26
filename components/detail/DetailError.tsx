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
      <div className="w-16 h-16 bg-red-100 dark:bg-red-900/20 rounded-full flex items-center justify-center mb-4">
        <Warning weight="duotone" className="w-8 h-8 text-red-600 dark:text-red-500" />
      </div>
      <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">
        {t("errorTitle")}
      </h3>
      <p className="text-gray-500 dark:text-gray-400 max-w-md mb-8">
        {message ?? t("errorDescription")}
      </p>
      <div className="flex flex-wrap items-center justify-center gap-4">
        {backHref && (
          <Link
            href={backHref}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-700 rounded-md hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
          >
            <CaretLeft weight="duotone" className="w-4 h-4" />
            {t("back")}
          </Link>
        )}
        {onRetry && (
          <button
            onClick={onRetry}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-md transition-colors"
          >
            <ArrowClockwise className="w-4 h-4" />
            {t("retry")}
          </button>
        )}
      </div>
    </div>
  );
};
