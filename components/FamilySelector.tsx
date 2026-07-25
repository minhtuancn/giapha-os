"use client";

import { useEffect, useState, useRef } from "react";
import { customFetch } from "@/utils/api/fetch";
import {CaretDown, UsersThree, Check} from "@phosphor-icons/react"
import { useTranslations } from "next-intl";

interface Family {
  id: string;
  name: string;
  slug: string;
  user_role: string;
}

export default function FamilySelector() {
  const [families, setFamilies] = useState<Family[]>([]);
  const [currentFamilyId, setCurrentFamilyId] = useState<string | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const t = useTranslations("common");

  useEffect(() => {
    // Read from localStorage initially
    const saved = localStorage.getItem("current_family_id");
    setCurrentFamilyId(saved);

    // Fetch user's families
    async function loadFamilies() {
      try {
        const res = await customFetch("/api/v1/families");
        if (res.ok) {
          const data = await res.json();
          setFamilies(data.families || []);
          
          // Auto-select first family if none selected
          if (!saved && data.families?.length > 0) {
            const firstId = data.families[0].id;
            localStorage.setItem("current_family_id", firstId);
            document.cookie = `current_family_id=${firstId}; path=/; max-age=31536000`; // 1 year
            setCurrentFamilyId(firstId);
            // Reload page to apply changes everywhere
            window.location.reload();
          }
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

  const handleSelect = (id: string) => {
    if (id !== currentFamilyId) {
      localStorage.setItem("current_family_id", id);
      document.cookie = `current_family_id=${id}; path=/; max-age=31536000`; // 1 year
      setCurrentFamilyId(id);
      setIsOpen(false);
      // Force a full reload so all queries use the new family
      window.location.reload();
    }
  };

  const currentFamily = families.find((f) => f.id === currentFamilyId);

  if (isLoading || families.length <= 1) {
    return null; // Don't show switcher if they only have 1 family
  }

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="flex h-10 items-center gap-2 rounded-xl border border-stone-200 bg-white px-3 text-sm font-medium text-stone-700 shadow-sm transition-colors hover:bg-stone-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200 dark:hover:bg-stone-700"
      >
        <UsersThree weight="duotone" className="size-4 text-amber-600 dark:text-amber-500" />
        <span className="max-w-[120px] truncate sm:max-w-[160px]">
          {currentFamily?.name || t("loading")}
        </span>
        <CaretDown weight="duotone" className="size-4 text-stone-400" />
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
                family.id === currentFamilyId
                  ? "bg-amber-50 font-medium text-amber-900 dark:bg-amber-900/30 dark:text-amber-100"
                  : "text-stone-700 dark:text-stone-200"
              }`}
            >
              <div className="flex-1 truncate">{family.name}</div>
              {family.id === currentFamilyId && <Check className="size-4 text-amber-600 dark:text-amber-500" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
