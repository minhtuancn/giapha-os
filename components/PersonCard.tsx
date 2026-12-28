"use client";

import { StoredIcon } from "@/components/icons";
import { Branch, Person } from "@/types";
import { formatAgeCard } from "@/utils/ageHelpers";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useDashboard } from "./DashboardContext";
import DefaultAvatar from "./DefaultAvatar";
import VerticalText from "./VerticalText";
import { FemaleIcon, MaleIcon } from "./GenderIcons";

interface PersonCardProps {
  person: Person;
  branch?: Branch | null;
  showVerticalName?: boolean;
  /** Parents and spouses in words, to tell people of the same name apart. */
  relatives?: string[];
}

export default function PersonCard({ person, branch = null, showVerticalName = false, relatives = [] }: PersonCardProps) {
  const tAge = useTranslations("age");
  const { setMemberModalId } = useDashboard();
  const t = useTranslations("personCard");

  const isDeceased = person.is_deceased;

  const getGenderStyle = (gender: string) => {
    if (gender === "male") return "bg-sky-100 text-sky-600 dark:bg-sky-900/40 dark:text-sky-400";
    if (gender === "female") return "bg-rose-100 text-rose-600 dark:bg-rose-900/40 dark:text-rose-400";
    return "bg-stone-100 text-stone-600 dark:bg-stone-700 dark:text-stone-300";
  };

  return (
    <button
      data-person-id={person.id}
      onClick={() => setMemberModalId(person.id)}
      className={`group block w-full text-left relative glass-panel hover-lift p-4 sm:p-5 rounded-2xl overflow-hidden
        ${isDeceased ? "opacity-85 grayscale-[0.2]" : ""}`}
    >
      {/* Decorative gradient blob */}
      {/* <div
        className={`absolute -right-10 -top-10 w-32 h-32 rounded-full blur-[50px] opacity-20 transition-all duration-500 group-hover:opacity-40 group-hover:scale-125 ${person.gender === "male" ? "bg-sky-400" : person.gender === "female" ? "bg-rose-400" : "bg-stone-400"}`}
      /> */}

      <div className="flex items-center space-x-4 relative z-10">
        <div className="relative">
          <div
            className={`h-16 w-16 sm:h-20 sm:w-20 rounded-2xl flex items-center justify-center text-xl font-bold text-white overflow-hidden shrink-0 shadow-md ring-2 ring-white/60 dark:ring-white/10 transition-transform duration-500 group-hover:scale-105
            ${person.gender === "male" ? "bg-linear-to-br from-sky-400 to-sky-700" : person.gender === "female" ? "bg-linear-to-br from-rose-400 to-rose-700" : "bg-linear-to-br from-stone-400 to-stone-600"}`}
          >
            {person.avatar_url ? (
              <Image
                unoptimized
                src={person.avatar_url}
                alt={person.full_name}
                width={64}
                height={64}
                className="h-full w-full object-cover"
              />
            ) : (
              <DefaultAvatar gender={person.gender} />
            )}
          </div>
          {/* Gender Indicator Icon */}
          <div
            className={`absolute bottom-0 right-0 size-5 rounded-full ring-2 ring-white shadow-sm flex items-center justify-center ${getGenderStyle(person.gender)}`}
          >
            {person.gender === "male" ? (
              <MaleIcon className="size-5" />
            ) : person.gender === "female" ? (
              <FemaleIcon className="size-5" />
            ) : null}
          </div>
        </div>

        <div className="flex-1 min-w-0">
          {showVerticalName ? (
            <div className="flex items-center gap-2">
              <VerticalText 
                text={person.full_name} 
                fontSize={13}
                fontWeight="bold"
                width={32}
                height={150}
              />
              <div className="flex-1 min-w-0">
                <span className="block text-sm text-stone-600 dark:text-stone-300 font-medium">
                  {formatAgeCard(person, tAge)}
                </span>
              </div>
            </div>
          ) : (
            <>
              <span
                role="heading"
                aria-level={3}
                className="block text-lg sm:text-xl font-extrabold text-stone-900 dark:text-white group-hover:text-teal-600 dark:group-hover:text-teal-400 transition-colors truncate mb-1 tracking-tight"
              >
                {person.full_name}
              </span>
              <span className="block text-sm text-stone-600 dark:text-stone-300 font-medium">
                {formatAgeCard(person, tAge)}
              </span>
            </>
          )}
          {relatives.map((line) => (
            <span key={line} className="block truncate text-sm text-stone-700 dark:text-stone-300">{line}</span>
          ))}
          {(isDeceased ||
            person.is_in_law ||
            person.birth_order != null ||
            person.generation != null) && (
            <div className="flex flex-wrap items-center gap-2 shrink-0 mt-2.5">
              {isDeceased && (
                <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-bold bg-stone-100/80 text-stone-700 border border-stone-200/50 dark:bg-stone-700/80 dark:text-stone-400 dark:border-stone-700/50">
                  {t("deceased")}
                </span>
              )}
              {person.is_in_law && (
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-bold border ${
                    person.gender === "male"
                      ? "bg-sky-50/80 text-sky-700 border-sky-200/50 dark:bg-sky-900/30 dark:text-sky-300 dark:border-sky-800/50"
                      : person.gender === "female"
                        ? "bg-rose-50/80 text-rose-700 border-rose-200/50 dark:bg-rose-900/30 dark:text-rose-300 dark:border-rose-800/50"
                        : "bg-stone-50/80 text-stone-700 border-stone-200/50 dark:bg-stone-800/60 dark:text-stone-200 dark:border-stone-700/50"
                  }`}
                >
                  {person.gender === "male"
                    ? t("sonInLaw")
                    : person.gender === "female"
                      ? t("daughterInLaw")
                      : t("guest")}
                </span>
              )}
              {person.birth_order != null && (
                <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-bold bg-amber-50/80 text-amber-700 border border-amber-200/50 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800/50">
                  {person.birth_order === 1
                    ? t("eldestSon")
                    : t("childNumber", { number: person.birth_order })}
                </span>
              )}
              {person.generation != null && (
                <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-bold bg-emerald-50/80 text-emerald-700 border border-emerald-200/50 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800/50">
                  {t("generation", { number: person.generation })}
                </span>
              )}
              {branch && (branch.color || branch.icon) && (
                <span
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-bold border"
                  style={{
                    backgroundColor: branch.color ? `${branch.color}15` : undefined,
                    borderColor: branch.color ?? undefined,
                    color: branch.color ?? "#52525b",
                  }}
                  title={branch.name}
                >
                  {branch.icon && <StoredIcon icon={branch.icon} className="size-3.5" />}
                  {branch.name}
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    </button>
  );
}
