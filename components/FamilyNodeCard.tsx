"use client";

import { Branch, Person } from "@/types";
import { Minus, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import Image from "next/image";
import { useDashboard } from "./DashboardContext";
import DefaultAvatar from "./DefaultAvatar";

interface FamilyNodeCardProps {
  person: Person;
  role?: string; // e.g., "Chồng", "Vợ"
  note?: string | null;
  branchesMap?: Map<string, Branch>;
  onClickCard?: () => void;
  onClickName?: (e: React.MouseEvent) => void;
  isExpandable?: boolean;
  isExpanded?: boolean;
  isRingVisible?: boolean;
  isPlusVisible?: boolean;
  level: number;
}

export default function FamilyNodeCard({
  person,
  role,
  branchesMap,
  onClickCard,
  onClickName,
  isExpandable = false,
  isExpanded = false,
  isRingVisible = false,
  isPlusVisible = false,
  level,
}: FamilyNodeCardProps) {
  const t = useTranslations("tree");
  const { showAvatar, setMemberModalId, verticalName } = useDashboard();

  const isDeceased = person.is_deceased;
  const branch = person.branch_id && branchesMap ? branchesMap.get(person.branch_id) : undefined;

  // Vertical writing mode: manual toggle OR auto for deep levels (>= 4) in compact mode
  const useVertical = !showAvatar && (verticalName || level >= 4);
  const nameStyle = useVertical
    ? { writingMode: "vertical-rl" as const, textOrientation: "mixed" as const, maxHeight: "5rem" }
    : undefined;

  const content = (
    <div
      onClick={onClickCard}
      className={`
        group py-3 px-2 flex flex-col items-center justify-start rounded-2xl relative h-full glass-panel hover-lift
        ${isDeceased ? "grayscale-[0.4] opacity-80" : ""}
        ${showAvatar ? "w-28 sm:w-32 md:w-36" : useVertical ? "px-1.5" : "px-4 min-w-[90px]"}
      `}
    >
      {isRingVisible && (
        <div
          className={`
            absolute top-[15%] -left-2.5 sm:-left-3.5 size-5 sm:size-6 rounded-full z-100 flex items-center justify-center text-[10px] sm:text-sm font-medium text-stone-500
            ${showAvatar ? "shadow-sm bg-white dark:bg-stone-800" : ""}
          `}
        >
          <span className="leading-none">💍</span>
        </div>
      )}

      {/* Branch Badge (top-right) */}
      {branch && (branch.color || branch.icon) && (
        <div
          className={`absolute top-1 right-1 z-30 size-5 sm:size-6 rounded-full flex items-center justify-center text-[10px] sm:text-[11px] shadow-sm border ${
            showAvatar ? "bg-white dark:bg-stone-800 border-stone-200/80 dark:border-stone-700" : ""
          }`}
          style={{
            backgroundColor: branch.color ? `${branch.color}22` : undefined,
            borderColor: branch.color ?? undefined,
          }}
          title={branch.name}
        >
          {branch.icon ? (
            <span className="leading-none">{branch.icon}</span>
          ) : (
            <span
              className="leading-none size-2.5 rounded-full"
              style={{ backgroundColor: branch.color ?? "#94a3b8" }}
            />
          )}
        </div>
      )}
      {isPlusVisible && (
        <div
          className={`
            absolute top-[15%] -left-2.5 sm:-left-3.5 size-5 sm:size-6 rounded-full z-100 flex items-center justify-center text-[10px] sm:text-sm font-medium text-stone-500
            ${showAvatar ? "shadow-sm bg-white dark:bg-stone-800" : ""}
          `}
        >
          <span className="leading-none">+</span>
        </div>
      )}

      {/* Generation Badge */}
      {person.generation != null && (
        <div className="absolute top-1 left-1 z-20 text-[9px] font-bold text-emerald-700 bg-emerald-50/80 border border-emerald-200/60 rounded px-1 leading-tight">
          {t("generationShort", { generation: person.generation })}
        </div>
      )}

      {/* Expand/Collapse Indicator */}
      {isExpandable && (
        <div className="absolute -bottom-3 left-1/2 -translate-x-1/2 bg-white dark:bg-stone-800 border border-stone-200/80 dark:border-stone-700 rounded-full size-6 flex items-center justify-center shadow-md z-100 text-stone-500 dark:text-stone-400 hover:text-amber-600 transition-colors">
          {isExpanded ? (
            <Minus className="w-3.5 h-3.5" />
          ) : (
            <Plus className="w-3.5 h-3.5" />
          )}
        </div>
      )}

      {/* 1. Avatar */}
      {showAvatar && (
        <div className="relative z-10 mb-1.5 sm:mb-2">
          <div
            className={`
              h-10 w-10 sm:h-12 sm:w-12 md:h-14 md:w-14 rounded-full flex items-center justify-center text-[10px] sm:text-xs md:text-sm text-white overflow-hidden shrink-0 shadow-lg ring-2 ring-white transition-transform duration-300 group-hover:scale-105
              ${
                person.gender === "male"
                  ? "bg-linear-to-br from-sky-400 to-sky-700"
                  : person.gender === "female"
                    ? "bg-linear-to-br from-rose-400 to-rose-700"
                    : "bg-linear-to-br from-stone-400 to-stone-600"
              }
            `}
          >
            {person.avatar_url ? (
              <Image
                unoptimized
                src={person.avatar_url}
                alt={person.full_name}
                className="w-full h-full object-cover"
                width={64}
                height={64}
              />
            ) : (
              <DefaultAvatar gender={person.gender} />
            )}
          </div>
        </div>
      )}

      {/* 2. Name (+ saint name prefix) */}
      <div className="flex flex-col items-center justify-center gap-0.5 w-full px-0.5 sm:px-1 relative z-10">
        {person.saint_name && (
          <div className="text-[9px] sm:text-[10px] text-violet-600 dark:text-violet-400 font-semibold text-center leading-tight w-full break-words uppercase tracking-wider">
            {person.saint_name}
          </div>
        )}
        <div
          className={`
            text-[11px] sm:text-[13px] md:text-sm font-extrabold text-transparent bg-clip-text bg-linear-to-r from-amber-700 to-amber-500 dark:from-amber-400 dark:to-amber-200 text-center leading-tight transition-colors cursor-pointer line-clamp-3 w-full drop-shadow-sm
            ${onClickName ? "hover:scale-105" : ""}
          `}
          style={nameStyle}
          title={`${person.saint_name ? person.saint_name + " " : ""}${person.full_name}`}
          onClick={(e) => {
            if (onClickName) {
              e.stopPropagation();
              e.preventDefault();
              onClickName(e);
            }
          }}
        >
          {person.full_name}
        </div>
      </div>

      {/* Role Badge (Vai vế) */}
      {role && (
        <div className="mt-1.5 px-2 py-0.5 text-[9px] sm:text-[10px] font-medium text-amber-900 dark:text-amber-100 bg-amber-100/50 dark:bg-amber-900/40 border border-amber-200/60 dark:border-amber-700/50 rounded-full backdrop-blur-xs whitespace-nowrap">
          {role}
        </div>
      )}
    </div>
  );

  if (onClickCard || onClickName) {
    return content;
  }

  return (
    <button onClick={() => setMemberModalId(person.id)} className="block w-fit">
      {content}
    </button>
  );
}
