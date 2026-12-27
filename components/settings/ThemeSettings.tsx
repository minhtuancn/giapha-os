"use client";

import {Sun, Moon, Monitor} from "@phosphor-icons/react"
import { useTranslations } from "next-intl";

interface ThemeSettingsProps {
  value: 'light' | 'dark' | 'system';
  onChange: (value: 'light' | 'dark' | 'system') => void;
}

export default function ThemeSettings({ value, onChange }: ThemeSettingsProps) {
  const t = useTranslations("dashboardWorkflow");
  const themes = [
    { value: "light" as const, label: t("light"), icon: Sun },
    { value: "dark" as const, label: t("dark"), icon: Moon },
    { value: "system" as const, label: t("system"), icon: Monitor },
  ];
  return (
    <div className="flex gap-3">
      {themes.map(({ value: v, label, icon: Icon }) => (
        <button
          key={v}
          type="button"
          onClick={() => onChange(v)}
          className={`flex items-center gap-2 px-4 py-3 rounded-xl border transition-all ${
            value === v
              ? 'bg-amber-50 border-amber-300 text-amber-700 shadow-sm dark:bg-amber-900/30 dark:border-amber-800 dark:text-amber-300'
              : 'bg-white border-stone-200 text-stone-500 hover:border-stone-300 dark:bg-stone-800 dark:border-stone-700 dark:text-stone-400 dark:hover:border-stone-600'
          }`}
        >
          <Icon className="size-4" />
          <span className="text-sm font-medium">{label}</span>
        </button>
      ))}
    </div>
  );
}
