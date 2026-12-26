"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { Tree, Users, MapPin } from "@phosphor-icons/react";

interface SampleFamilyCardProps {
  slug: string;
  name: string;
  desc: string;
}

export default function SampleFamilyCard({ slug, name, desc }: SampleFamilyCardProps) {
  const t = useTranslations("publicTree");
  return (
    <Link 
      href={`/gia-pha-cong-khai/${slug}`}
      className="group block rounded-2xl border border-stone-200 bg-white p-6 shadow-sm transition-all hover:-translate-y-1 hover:shadow-md dark:border-stone-700 dark:bg-stone-800"
    >
      <div className="mb-4 flex size-12 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400">
        <Tree weight="duotone" className="size-6" />
      </div>
      
      <h3 className="mb-2 font-serif text-xl font-bold text-stone-900 dark:text-stone-100 group-hover:text-teal-600 transition-colors dark:group-hover:text-teal-400">
        {name}
      </h3>
      
      <p className="mb-6 text-sm text-stone-500 dark:text-stone-400 line-clamp-2">
        {desc}
      </p>
      
      <div className="flex items-center gap-4 text-xs font-medium text-stone-400 dark:text-stone-500">
        <div className="flex items-center gap-1.5">
          <Users className="size-4" /> <span>{t("viewTree")}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <MapPin className="size-4" /> <span>{t("public")}</span>
        </div>
      </div>
    </Link>
  );
}
