"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import PlaceInput from "@/components/PlaceInput";
import type { Province, Ward } from "@/types";
import { customFetch } from "@/utils/api/fetch";

function Wards({ province }: { province: Province & { count: number } }) {
  const t = useTranslations("admin.adminUnits");
  const [wards, setWards] = useState<Ward[] | null>(null);

  return (
    <details
      className="rounded-2xl border border-stone-200 bg-white dark:border-stone-700 dark:bg-stone-900"
      onToggle={async (event) => {
        if (!event.currentTarget.open || wards) return;
        const response = await customFetch(`/api/v1/wards?province_id=${province.id}`);
        if (response.ok) setWards(await response.json());
      }}
    >
      <summary className="min-h-11 cursor-pointer px-4 py-3 text-base font-semibold text-stone-900 dark:text-stone-100">
        {province.name}
        <span className="ml-2 text-sm font-normal text-stone-600 dark:text-stone-300">
          {province.code} · {t("count", { count: province.count })}
        </span>
      </summary>
      <ul className="grid gap-x-6 gap-y-1 border-t border-stone-200 p-4 text-sm text-stone-800 sm:grid-cols-2 lg:grid-cols-3 dark:border-stone-700 dark:text-stone-200">
        {wards?.map(({ id, code, name }) => (
          <li key={id} className="flex justify-between gap-3">
            {name} <span className="font-mono text-stone-500 dark:text-stone-400">{code}</span>
          </li>
        ))}
      </ul>
    </details>
  );
}

export default function AdminUnitsClient({ provinces }: { provinces: (Province & { count: number })[] }) {
  const t = useTranslations("admin.adminUnits");
  const [text, setText] = useState("");
  return (
    <div className="space-y-4">
      <PlaceInput label={t("searchPlaceholder")} placeholder={t("searchPlaceholder")} value={text} onChange={setText} className="input-base min-h-11 w-full text-base" />
      <div className="space-y-2">
        {provinces.map((province) => <Wards key={province.id} province={province} />)}
      </div>
    </div>
  );
}
