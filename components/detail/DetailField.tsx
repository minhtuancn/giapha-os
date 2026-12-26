import { useTranslations } from "next-intl";
import React from 'react';

interface DetailFieldProps {
  label: string;
  value: React.ReactNode;
  icon?: React.ReactNode;
  className?: string;
  colSpan?: 1 | 2 | 3 | 4;
  helpText?: string;
}

const colSpanClass: Record<number, string> = {
  1: '',
  2: 'sm:col-span-2',
  3: 'sm:col-span-3',
  4: 'col-span-full',
};

export const DetailField: React.FC<DetailFieldProps> = ({
  label,
  value,
  icon,
  className = '',
  colSpan,
  helpText,
}) => {
  const t = useTranslations("detailPage");
  const displayValue = value || (
    <span className="text-gray-400 dark:text-gray-600 italic">{t("notSet")}</span>
  );

  return (
    <div
      className={`py-4 px-6 border-b last:border-0 border-gray-100 dark:border-gray-800 flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-4 ${colSpan ? colSpanClass[colSpan] : ''} ${className}`}
    >
      <div className="flex items-center gap-2 sm:w-1/3 lg:w-1/4 shrink-0">
        {icon && <span className="text-gray-400">{icon}</span>}
        <span className="text-sm font-medium text-gray-500 dark:text-gray-400">
          {label}
        </span>
      </div>
      <div className="flex flex-col gap-1 grow min-w-0">
        <div className="text-sm text-gray-900 dark:text-gray-100 break-words">
          {displayValue}
        </div>
        {helpText && (
          <p className="text-xs text-gray-400 dark:text-gray-500 italic">
            {helpText}
          </p>
        )}
      </div>
    </div>
  );
};
