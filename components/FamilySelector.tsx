"use client";

import { selectFamily } from "@/utils/family/selection";
import { useEffect, useState, useRef } from "react";
import { customFetch } from "@/utils/api/fetch";
import { CaretDown, Check, PencilSimple, Plus, UsersThree } from "@phosphor-icons/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";

interface Family {
  id: string;
  name: string;
  slug: string;
  user_role: string;
}

const action = "flex min-h-11 w-full items-center gap-2 rounded-lg px-2 text-sm text-stone-700 hover:bg-stone-100 dark:text-stone-200 dark:hover:bg-stone-700";

export default function FamilySelector({ activeFamilyId: selectedId }: { activeFamilyId?: string }) {
  const [families, setFamilies] = useState<Family[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const t = useTranslations("common");

  useEffect(() => {
    async function loadFamilies() {
      try {
        const res = await customFetch("/api/v1/families");
        if (res.ok) {
          const data = await res.json();
          setFamilies(data.families || []);
        }
      } catch (err) {
        console.error("Failed to fetch families", err);
      } finally {
        setIsLoading(false);
      }
    }
    
    loadFamilies();
  }, []);

  useEffect(() => {
    // Close dropdown when clicking outside
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // A page of one family (/f/<slug>/...) shows that family, whichever was picked before.
  const pathname = usePathname();
  const [, pageSlug, page] = pathname?.match(/^\/f\/([^/]+)\/(.+)/) ?? [];
  const activeFamilyId = (pageSlug && families.find((f) => f.slug === pageSlug)?.id) || selectedId;

  const handleSelect = (id: string) => {
    if (id !== activeFamilyId) {
      selectFamily(id);
      setIsOpen(false);
      const slug = families.find((f) => f.id === id)?.slug;
      if (pageSlug && slug) {
        window.location.assign(`/f/${slug}/${page.split("/")[0]}`);
        return;
      }
      // Force a full reload so all queries use the new family
      window.location.reload();
    }
  };

  const currentFamily = families.find((f) => f.id === activeFamilyId);

  if (isLoading || families.length === 0) return null;

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="flex h-10 items-center gap-2 rounded-xl border border-stone-200 bg-white px-3 text-sm font-medium text-stone-700 shadow-sm transition-colors hover:bg-stone-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200 dark:hover:bg-stone-700"
      >
        <UsersThree weight="duotone" className="size-4 text-amber-600 dark:text-amber-500" />
        <span className="max-w-[120px] truncate sm:max-w-[160px]">
          {currentFamily?.name || t("loading")}
        </span>
        <CaretDown weight="bold" className="size-4 text-stone-500 dark:text-stone-400" />
      </button>

      {isOpen && (
        <div className="absolute right-0 top-full mt-2 w-64 origin-top-right rounded-xl border border-stone-200 bg-white p-1 shadow-lg outline-none dark:border-stone-700 dark:bg-stone-800 z-50">
          <div className="px-2 py-1.5 text-xs font-semibold text-stone-500 dark:text-stone-400">
            {t("switchFamily")}
          </div>
          {families.map((family) => (
            <button
              key={family.id}
              onClick={() => handleSelect(family.id)}
              className={`flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm transition-colors hover:bg-stone-100 dark:hover:bg-stone-700 ${
                family.id === activeFamilyId
                  ? "bg-amber-50 font-medium text-amber-900 dark:bg-amber-900/30 dark:text-amber-100"
                  : "text-stone-700 dark:text-stone-200"
              }`}
            >
              <div className="flex-1 truncate">{family.name}</div>
              {family.id === activeFamilyId && <Check className="size-4 text-amber-600 dark:text-amber-500" />}
            </button>
          ))}
          <div className="mt-1 border-t border-stone-200 pt-1 dark:border-stone-700">
            {["owner", "admin"].includes(currentFamily?.user_role ?? "") && (
              <Link href="/dashboard/families/edit" onClick={() => setIsOpen(false)} className={action}>
                <PencilSimple weight="duotone" className="size-4" aria-hidden="true" />
                {t("editFamily")}
              </Link>
            )}
            <Link href="/families/new" onClick={() => setIsOpen(false)} className={action}>
              <Plus className="size-4" aria-hidden="true" />
              {t("addFamily")}
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
