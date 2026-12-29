"use client";

import { Person } from "@/types";
import { toPlain } from "@/utils/plain";
import { AnimatePresence, motion } from "framer-motion";
import {Check, CaretDown, Database, MagnifyingGlass} from "@phosphor-icons/react"
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import DefaultAvatar from "./DefaultAvatar";
import { FemaleIcon, MaleIcon } from "./GenderIcons";

// ── Helpers ──────────────────────────────────────────────────────────────────
const getGenderStyle = (gender: string) => {
  if (gender === "male") return "bg-sky-100 text-sky-600 dark:bg-sky-900/40 dark:text-sky-400";
  if (gender === "female") return "bg-rose-100 text-rose-600 dark:bg-rose-900/40 dark:text-rose-400";
  return "bg-stone-100 text-stone-600 dark:bg-stone-700 dark:text-stone-300";
};

const getAvatarBg = (gender: string) => {
  if (gender === "male") return "bg-linear-to-br from-sky-400 to-sky-700";
  if (gender === "female") return "bg-linear-to-br from-rose-400 to-rose-700";
  return "bg-linear-to-br from-stone-400 to-stone-600";
};

export default function PersonSelector({
  persons,
  selectedId,
  onSelect,
  placeholder,
  label,
  className = "w-full sm:w-72",
  showAllOption = false,
  allOptionLabel,
}: {
  persons: Person[];
  selectedId?: string | null;
  onSelect: (id: string | null) => void;
  placeholder?: string;
  label?: string;
  className?: string;
  showAllOption?: boolean;
  allOptionLabel?: string;
}) {
  const t = useTranslations("personSelector");
  const resolvedPlaceholder = placeholder ?? t("placeholder");
  const resolvedLabel = label ?? t("defaultLabel");
  const resolvedAllOptionLabel = allOptionLabel ?? t("allData");
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [visibleCount, setVisibleCount] = useState(20);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const currentPerson = persons.find((p) => p.id === selectedId);

  const allFiltered = persons.filter((p) => {
    const searchStr = toPlain(`${p.full_name} ${p.birth_year || ""}`);
    return searchStr.includes(toPlain(searchTerm).trim());
  });
  const filteredPersons = allFiltered.slice(0, visibleCount);
  const hasMore = allFiltered.length > filteredPersons.length;

  const handleSelect = (personId: string | null) => {
    onSelect(personId);
    setIsOpen(false);
    setSearchTerm("");
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div className={`relative ${className}`} ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={`w-full flex items-center gap-3 bg-white/60 dark:bg-stone-800/60 border rounded-xl px-3 py-2 text-sm shadow-sm transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-teal-500/20 group
          ${isOpen ? "border-amber-300 bg-white dark:bg-stone-800 shadow-md ring-2 ring-amber-500/10 dark:border-amber-800" : "border-stone-200/60 dark:border-stone-700/60 hover:border-teal-300 hover:bg-white/90 dark:hover:bg-stone-800/90 hover:shadow-md dark:hover:border-teal-800"}`}
      >
        <div className="relative shrink-0">
          <div
            className={`size-8 rounded-full flex items-center justify-center text-xs font-bold overflow-hidden ring-2 ring-white shadow-xs
            ${
              currentPerson
                ? `${getAvatarBg(currentPerson.gender)} text-white`
                : showAllOption && selectedId === null
                  ? "bg-stone-500 text-white"
                  : "bg-stone-100 text-stone-500 dark:text-stone-400 dark:bg-stone-700"
            }`}
          >
            {currentPerson ? (
              currentPerson.avatar_url ? (
                <Image
                  unoptimized
                  src={currentPerson.avatar_url}
                  alt={currentPerson.full_name}
                  width={32}
                  height={32}
                  className="h-full w-full object-cover"
                />
              ) : (
                <DefaultAvatar gender={currentPerson.gender} />
              )
            ) : showAllOption && selectedId === null ? (
              <Database weight="duotone" className="size-4" />
            ) : (
              "?"
            )}
          </div>
          {currentPerson && (
            <div
              className={`absolute -bottom-0.5 -right-0.5 size-3.5 rounded-full ring-2 ring-white shadow-xs flex items-center justify-center ${getGenderStyle(currentPerson.gender)}`}
            >
              {currentPerson.gender === "male" ? (
                <MaleIcon className="size-2.5" />
              ) : currentPerson.gender === "female" ? (
                <FemaleIcon className="size-2.5" />
              ) : null}
            </div>
          )}
        </div>

        <div className="flex-1 min-w-0 text-left">
          {resolvedLabel && (
            <p className="text-xs font-bold text-stone-500 dark:text-stone-400 uppercase tracking-widest leading-none mb-0.5">
              {resolvedLabel}
            </p>
          )}
          <p className="truncate text-stone-800 font-semibold select-none leading-tight dark:text-stone-100">
            {currentPerson
              ? `${currentPerson.full_name} ${currentPerson.birth_year ? `(${currentPerson.birth_year})` : ""}`
              : showAllOption && !selectedId
                ? resolvedAllOptionLabel
                : resolvedPlaceholder}
          </p>
        </div>

        <motion.div
          animate={{ rotate: isOpen ? 180 : 0 }}
          transition={{ duration: 0.3, ease: "easeInOut" }}
        >
          <CaretDown weight="bold"
            className={`size-4 shrink-0 transition-colors ${isOpen ? "text-amber-600 dark:text-amber-400" : "text-stone-500 group-hover:text-stone-600 dark:group-hover:text-stone-300"}`}
          />
        </motion.div>
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="absolute z-50 w-full mt-2 bg-white/95 dark:bg-stone-800/95 backdrop-blur-xl border border-stone-200/80 dark:border-stone-700/80 rounded-xl shadow-xl max-h-80 flex flex-col overflow-hidden ring-1 ring-black/5"
          >
            <div className="p-2 border-b border-stone-100/80 bg-stone-50/50 backdrop-blur-sm sticky top-0 z-10 dark:border-stone-700/80 dark:bg-stone-800/60">
              <div className="relative">
                <MagnifyingGlass weight="duotone" className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-stone-500 dark:text-stone-400" />
                <input
                  type="text"
                  aria-label={t("searchAriaLabel")}
                  className="w-full text-stone-900 dark:text-stone-100 placeholder-stone-400 bg-white dark:bg-stone-800 border border-stone-200/80 dark:border-stone-700/80 rounded-lg pl-9 pr-3 py-2 text-sm outline-none focus:border-teal-400 focus:ring-2 focus:ring-teal-400/20 transition-all shadow-sm"
                  placeholder={t("searchPlaceholder")}
                  value={searchTerm}
                  onChange={(e) => {
                    setSearchTerm(e.target.value);
                    setVisibleCount(20);
                  }}
                  autoFocus
                />
              </div>
            </div>
            <div className="overflow-y-auto flex-1 p-1.5 custom-scrollbar">
              {showAllOption && searchTerm.toLowerCase() === "" && (
                <button
                  type="button"
                  onClick={() => handleSelect(null)}
                  className={`w-full flex items-center gap-3 px-3 py-2 text-sm rounded-lg transition-all duration-200 group/item mb-1
                     ${
                       selectedId === null
                         ? "bg-amber-50 text-amber-900 border border-amber-200/50 shadow-sm dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800/50"
                         : "text-stone-700 hover:bg-stone-100/80 border border-transparent dark:text-stone-200 dark:hover:bg-stone-700/80"
                     }`}
                >
                  <div className="relative shrink-0">
                    <div className="size-8 rounded-full bg-stone-500 flex items-center justify-center text-white ring-1 ring-white shadow-xs">
                      <Database weight="duotone" className="size-4" />
                    </div>
                  </div>
                  <div className="flex-1 min-w-0 text-left">
                    <p
                      className={`truncate ${selectedId === null ? "font-bold" : "font-medium group-hover/item:text-stone-900 dark:group-hover/item:text-stone-100"}`}
                    >
                      {resolvedAllOptionLabel}
                    </p>
                  </div>
                  {selectedId === null && (
                    <Check className="size-4 text-amber-600 shrink-0 dark:text-amber-400" />
                  )}
                </button>
              )}

              {filteredPersons.length > 0 ? (
                <div className="space-y-0.5">
                  {filteredPersons.map((person) => {
                    const isSelected = person.id === selectedId;
                    return (
                      <button
                        type="button"
                        key={person.id}
                        onClick={() => handleSelect(person.id)}
                        className={`w-full flex items-center gap-3 px-3 py-2 text-sm rounded-lg transition-all duration-200 group/item
                          ${
                            isSelected
                              ? "bg-amber-50 text-amber-900 border border-amber-200/50 shadow-sm dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800/50"
                              : "text-stone-700 hover:bg-stone-100/80 border border-transparent dark:text-stone-200 dark:hover:bg-stone-700/80"
                          }`}
                      >
                        <div className="relative shrink-0">
                          <div
                            className={`size-8 rounded-full flex items-center justify-center text-xs font-bold text-white overflow-hidden ring-1 ring-white shadow-xs
                            ${getAvatarBg(person.gender)}`}
                          >
                            {person.avatar_url ? (
                              <Image
                                unoptimized
                                src={person.avatar_url}
                                alt={person.full_name}
                                width={32}
                                height={32}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <DefaultAvatar gender={person.gender} />
                            )}
                          </div>
                          <div
                            className={`absolute -bottom-0.5 -right-0.5 size-3.5 rounded-full ring-1 ring-white shadow-xs flex items-center justify-center ${getGenderStyle(person.gender)}`}
                          >
                            {person.gender === "male" ? (
                              <MaleIcon className="size-2.5" />
                            ) : person.gender === "female" ? (
                              <FemaleIcon className="size-2.5" />
                            ) : null}
                          </div>
                        </div>

                        <div className="flex-1 min-w-0 text-left">
                          <p
                            className={`truncate ${isSelected ? "font-bold" : "font-medium group-hover/item:text-stone-900 dark:group-hover/item:text-stone-100"}`}
                          >
                            {person.full_name}{" "}
                            {person.birth_year ? (
                              <span className="text-stone-500 dark:text-stone-400 font-normal">
                                ({person.birth_year})
                              </span>
                            ) : null}
                          </p>
                          {person.generation != null && (
                            <p className="text-xs text-stone-500 dark:text-stone-400 font-medium">
                              {t("generation", { generation: person.generation })}
                            </p>
                          )}
                        </div>

                        {isSelected && (
                          <Check className="size-4 text-amber-600 shrink-0 dark:text-amber-400" />
                        )}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="px-4 py-8 text-center flex flex-col items-center justify-center gap-2">
                  <div className="size-10 rounded-full bg-stone-100 flex items-center justify-center mb-1 dark:bg-stone-700">
                    <MagnifyingGlass weight="duotone" className="size-5 text-stone-300" />
                  </div>
                  <div className="text-sm font-medium text-stone-600 dark:text-stone-300">
                    {t("noResults")}
                  </div>
                  <div className="text-xs text-stone-500 dark:text-stone-400">
                    {t("tryAnotherName")}
                  </div>
                </div>
              )}

              {hasMore && (
                <button
                  type="button"
                  onClick={() => setVisibleCount((n) => n + 20)}
                  className="w-full mt-1 px-3 py-2.5 text-sm font-semibold text-teal-600 hover:text-teal-700 hover:bg-teal-50/60 dark:hover:bg-teal-900/20 rounded-lg transition-colors border-t border-stone-100/80 dark:border-stone-700/60 dark:text-teal-400 dark:hover:text-teal-300"
                >
                  {t("loadMore", { count: allFiltered.length - filteredPersons.length })}
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
