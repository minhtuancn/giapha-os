"use client";

import { useState } from "react";
import {Check, Layout, ArrowSquareOut} from "@phosphor-icons/react"
import { updateThemeTemplate } from "./actions";

const TEMPLATES = [
  { id: "classic", name: "Cổ điển", description: "Giao diện gia phả truyền thống với màu nâu ấm." },
  { id: "modern", name: "Hiện đại", description: "Thiết kế tối giản, tập trung vào dữ liệu." },
  { id: "zen", name: "Thiền (Zen)", description: "Phong cách tĩnh lặng, nhẹ nhàng với tông xanh lá." },
  { id: "lotus", name: "Hoa Sen", description: "Giao diện mang đậm bản sắc văn hoá Việt Nam." }
];

interface ThemeTemplateSettingsProps {
  initialTheme: string;
  slug?: string;
  isListedPublic?: boolean;
}

export default function ThemeTemplateSettings({ initialTheme, slug, isListedPublic: _isListedPublic }: ThemeTemplateSettingsProps) {
  const [theme, setTheme] = useState(initialTheme || "classic");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSelect = async (id: string) => {
    if (id === theme) return;
    setSaving(true);
    setError(null);
    setSuccess(false);
    
    try {
      await updateThemeTemplate(id);
      setTheme(id);
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Đã xảy ra lỗi khi lưu giao diện.");
    } finally {
      setSaving(false);
    }
  };

  const publicUrl = slug ? `/p/${slug}` : null;

  return (
    <div className="bg-white dark:bg-stone-800 rounded-2xl border border-stone-200 dark:border-stone-700 shadow-sm p-6 space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="p-2 bg-purple-100 rounded-xl text-purple-700 dark:bg-purple-900/30 dark:text-purple-400">
            <Layout weight="duotone" className="size-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-stone-900 dark:text-stone-100">
              Marketplace Giao Diện (Theme)
            </h2>
            <p className="text-sm text-stone-500 dark:text-stone-400 mt-0.5">
              Chọn giao diện cho trang Gia Phả Công Khai của dòng họ bạn.
            </p>
          </div>
        </div>
        {publicUrl && (
          <a
            href={publicUrl}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-purple-700 bg-purple-50 hover:bg-purple-100 rounded-xl transition-colors dark:text-purple-300 dark:bg-purple-900/20 dark:hover:bg-purple-900/40"
          >
            Xem Public <ArrowSquareOut weight="duotone" className="size-4" />
          </a>
        )}
      </div>

      {error && (
        <div className="rounded-lg bg-red-50 p-3 text-sm text-red-600 dark:bg-red-900/20 dark:text-red-400">
          {error}
        </div>
      )}

      {success && (
        <div className="rounded-lg bg-green-50 p-3 text-sm text-green-600 dark:bg-green-900/20 dark:text-green-400">
          Đã lưu giao diện thành công!
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {TEMPLATES.map((t) => (
          <button
            key={t.id}
            type="button"
            disabled={saving}
            onClick={() => handleSelect(t.id)}
            className={`relative flex flex-col items-start gap-2 rounded-xl border p-4 text-left transition-all ${
              theme === t.id
                ? "border-amber-500 bg-amber-50 ring-1 ring-amber-500 dark:bg-amber-900/20"
                : "border-stone-200 hover:border-amber-300 dark:border-stone-700 dark:hover:border-stone-600"
            }`}
          >
            <div className="flex w-full items-center justify-between">
              <span className={`font-medium ${theme === t.id ? "text-amber-900 dark:text-amber-100" : "text-stone-900 dark:text-stone-100"}`}>
                {t.name}
              </span>
              {theme === t.id && <Check className="size-5 text-amber-600 dark:text-amber-500" />}
            </div>
            <p className="text-sm text-stone-500 dark:text-stone-400">
              {t.description}
            </p>
          </button>
        ))}
      </div>
    </div>
  );
}
