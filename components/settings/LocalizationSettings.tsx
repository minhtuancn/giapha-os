"use client";

import { useTranslations } from "next-intl";

interface LocalizationSettingsProps {
  locale: 'vi' | 'en' | 'zh';
  dateFormat: 'DD/MM/YYYY' | 'MM/DD/YYYY' | 'YYYY-MM-DD';
  numberFormat: 'vi' | 'us';
  onChange: (field: string, value: string) => void;
}

export default function LocalizationSettings({
  locale, dateFormat, numberFormat, onChange,
}: LocalizationSettingsProps) {
  const t = useTranslations("dashboardWorkflow");
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <div>
        <label className="text-xs font-medium text-stone-500 dark:text-stone-400 uppercase tracking-wider">{t("language")}</label>
        <select
          value={locale}
          onChange={(e) => onChange('locale', e.target.value)}
          className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm bg-white dark:bg-stone-800 dark:border-stone-700 dark:text-stone-200"
        >
          <option value="vi">{t("languageVietnamese")}</option>
          <option value="en">{t("languageEnglish")}</option>
          <option value="zh">{t("languageChinese")}</option>
        </select>
      </div>
      <div>
        <label className="text-xs font-medium text-stone-500 dark:text-stone-400 uppercase tracking-wider">{t("dateFormat")}</label>
        <select
          value={dateFormat}
          onChange={(e) => onChange('date_format', e.target.value)}
          className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm bg-white dark:bg-stone-800 dark:border-stone-700 dark:text-stone-200"
        >
          <option value="DD/MM/YYYY">DD/MM/YYYY (31/12/2026)</option>
          <option value="MM/DD/YYYY">MM/DD/YYYY (12/31/2026)</option>
          <option value="YYYY-MM-DD">YYYY-MM-DD (2026-12-31)</option>
        </select>
      </div>
      <div>
        <label className="text-xs font-medium text-stone-500 dark:text-stone-400 uppercase tracking-wider">{t("numberFormat")}</label>
        <select
          value={numberFormat}
          onChange={(e) => onChange('number_format', e.target.value)}
          className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm bg-white dark:bg-stone-800 dark:border-stone-700 dark:text-stone-200"
        >
          <option value="vi">1.234.567,89 (VN)</option>
          <option value="us">1,234,567.89 (US)</option>
        </select>
      </div>
    </div>
  );
}
