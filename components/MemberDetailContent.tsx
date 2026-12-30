"use client";

import DefaultAvatar from "@/components/DefaultAvatar";
import MemberGraveCard from "@/components/graves/MemberGraveCard";
import GraveSection from "@/components/graves/GraveSection";
import MemberPhotoGallery from "@/components/MemberPhotoGallery";
import NoteRenderer from "@/components/NoteRenderer";
import RelationshipManager from "@/components/RelationshipManager";
import type { MemberLinks } from "@/lib/family/member-details";
import { Person, Religion } from "@/types";
import {
  calculateAge,
  formatDisplayDate,
  formatStoredLunarDate,
  getLunarDateString,
  getZodiacSign,
  getZodiacAnimal,
} from "@/utils/dateHelpers";
import { getCanChiYear } from "@/utils/canChi";
import { useTranslations } from "next-intl";
import { motion, Variants } from "framer-motion";
import { Briefcase, Camera, CaretDown, Cross, Info, MapPin, Moon, Phone, StarFour, UsersThree, Leaf, IdentificationCard, LockKey, EnvelopeSimple } from "@phosphor-icons/react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { FemaleIcon, MaleIcon } from "./GenderIcons";
import FamilyRelationsSuggest from "./FamilyRelationsSuggest";
import ShareCard from "./ShareCard";

import MemberStories from "@/components/MemberStories";
import PersonVerificationButton from "@/components/PersonVerificationButton";

interface MemberDetailContentProps {
  person: Person;
  /** The generation to show, counted from the relatives when it was not entered. */
  generation?: number | null;
  privateData: Record<string, unknown> | null;
  isAdmin: boolean;
  role: "admin" | "editor" | "member";
  canEdit?: boolean;
  /** The grave and the relatives. */
  links: MemberLinks;
  /** Show the grave section of a living member, to record a grave built in advance. */
  prepareGrave?: boolean;
  currentUserId?: string;
}

export default function MemberDetailContent({
  person,
  generation = person.generation,
  privateData,
  isAdmin,
  role,
  canEdit = false,
  links,
  prepareGrave = false,
  currentUserId,
}: MemberDetailContentProps) {
  const { grave: graveRecord, sharedGrave, elsewhere, persons, relationships, cemeteryNames } = links;
  const t = useTranslations();
  const [isNoteExpanded, setIsNoteExpanded] = useState(false);
  const [isCareerExpanded, setIsCareerExpanded] = useState(false);
  const fullPerson = { ...person, ...privateData };
  const note = (fullPerson.note as string) || "";
  const isNoteLong = note.length > 300;
  const careerDescription = (person.career_description as string) || "";
  const isCareerLong = careerDescription.length > 300;

  const RELIGION_LABELS: Record<Religion, string> = {
    none: t("members.noReligion"),
    buddhist: t("members.buddhist"),
    catholic: t("members.catholic"),
    protestant: t("members.protestant"),
    islam: t("members.islam"),
    cao_dai: t("members.caoDai"),
    hoa_hao: t("members.hoaHao"),
    other: t("members.otherReligion"),
  };

  const isDeceased =
    !!person.death_year || !!person.death_month || !!person.death_day;

  const containerVariants: Variants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: { staggerChildren: 0.1 },
    },
  };

  const itemVariants: Variants = {
    hidden: { opacity: 0, y: 15 },
    show: {
      opacity: 1,
      y: 0,
      transition: { type: "spring", stiffness: 300, damping: 24 },
    },
  };

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="show"
      className="bg-stone-50/50 dark:bg-stone-800/60"
    >
      {/* Header / Cover */}
      <div className="h-28 sm:h-36 bg-linear-to-r from-stone-200 via-stone-100 to-stone-200 relative shrink-0 dark:from-stone-800 dark:via-stone-800 dark:to-stone-800">
        {/* Decorative blur in cover */}
        <div
          className={`absolute right-0 -top-20 w-64 h-64 rounded-full blur-[60px] opacity-40 ${person.gender === "male" ? "bg-sky-300" : person.gender === "female" ? "bg-rose-300" : "bg-stone-300"}`}
        />
        <div className="absolute -left-20 -bottom-20 w-64 h-64 rounded-full blur-[60px] opacity-20 bg-amber-200 dark:bg-amber-900/50" />

        <motion.div
          variants={itemVariants}
          className="absolute -bottom-12 sm:-bottom-16 left-6 sm:left-8 z-10"
        >
          <div
            className={`h-24 w-24 sm:h-32 sm:w-32 rounded-full border-4 sm:border-[6px] border-white flex items-center justify-center text-3xl sm:text-4xl font-bold text-white overflow-hidden shadow-xl shrink-0
             ${
               person.gender === "male"
                 ? "bg-linear-to-br from-sky-400 to-sky-700"
                 : person.gender === "female"
                   ? "bg-linear-to-br from-rose-400 to-rose-700"
                   : "bg-linear-to-br from-stone-400 to-stone-600"
             }`}
          >
            {person.avatar_url ? (
              <Image
                unoptimized
                src={person.avatar_url}
                alt={person.full_name}
                width={128}
                height={128}
                className="h-full w-full object-cover"
              />
            ) : (
              <DefaultAvatar gender={person.gender} />
            )}
          </div>
          {/* Gender Indicator Icon */}
          <div
            className={`absolute bottom-1 right-1 sm:bottom-2 sm:right-2 size-6 sm:size-8 rounded-full ring-2 sm:ring-4 ring-white shadow-md flex items-center justify-center ${
              person.gender === "male"
                ? "bg-sky-100 text-sky-600 dark:bg-sky-900/40 dark:text-sky-400"
                : person.gender === "female"
                  ? "bg-rose-100 text-rose-600 dark:bg-rose-900/40 dark:text-rose-400"
                  : "bg-stone-100 text-stone-600 dark:bg-stone-700 dark:text-stone-300"
            }`}
          >
            {person.gender === "male" ? (
              <MaleIcon className="size-4 sm:size-5" />
            ) : person.gender === "female" ? (
              <FemaleIcon className="size-4 sm:size-5" />
            ) : null}
          </div>
        </motion.div>
      </div>

      <div className="pt-16 sm:pt-20 px-6 sm:px-8 pb-8 relative z-10">
        <motion.div
          variants={itemVariants}
          className="flex flex-col sm:flex-row justify-between items-start sm:items-center"
        >
          <div>
            <h1 className="text-2xl sm:text-3xl font-serif font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2 sm:gap-3 flex-wrap">
              {fullPerson.full_name}
              {isDeceased && (
                <span className="text-xs sm:text-xs font-sans font-bold text-stone-500 border border-stone-200/80 bg-stone-100/50 rounded-md px-2 py-0.5 whitespace-nowrap uppercase tracking-wider shadow-xs dark:text-stone-400 dark:border-stone-700/80 dark:bg-stone-700/50">
                  {t("memberDetail.deceased")}
                </span>
              )}
              {person.is_in_law && (
                <span
                  className={`text-xs sm:text-xs font-sans font-bold rounded-md px-2 py-0.5 whitespace-nowrap shadow-xs border uppercase tracking-wider ${
                    person.gender === "female"
                      ? "text-rose-700 bg-rose-50/50 border-rose-200/60 dark:text-rose-300 dark:bg-rose-900/30 dark:border-rose-800/60"
                      : person.gender === "male"
                        ? "text-sky-700 bg-sky-50/50 border-sky-200/60 dark:text-sky-300 dark:bg-sky-900/30 dark:border-sky-800/60"
                        : "text-stone-700 bg-stone-50/50 border-stone-200/60 dark:text-stone-200 dark:bg-stone-800/60 dark:border-stone-700/60"
                  }`}
                >
                  {person.gender === "female"
                    ? t("personCard.daughterInLaw")
                    : person.gender === "male"
                      ? t("personCard.sonInLaw")
                      : t("personCard.guest")}
                </span>
              )}
              {person.birth_order != null && (
                <span className="text-xs sm:text-xs font-sans font-bold rounded-md px-2 py-0.5 whitespace-nowrap shadow-xs border text-teal-700 bg-teal-50/60 border-teal-200/60 uppercase tracking-wider dark:text-teal-300 dark:bg-teal-900/30 dark:border-teal-800/60">
                  {person.birth_order === 1
                    ? t("memberDetail.eldest")
                    : t("personCard.childNumber", { number: person.birth_order })}
                </span>
              )}
              
            <PersonVerificationButton
              personId={person.id}
              verifications={(person as any).verifications || []}
              currentUserId={currentUserId}
            />  {generation != null && (
                <span className="text-xs sm:text-xs font-sans font-bold rounded-md px-2 py-0.5 whitespace-nowrap shadow-xs border text-emerald-700 bg-emerald-50/60 border-emerald-200/60 uppercase tracking-wider dark:text-emerald-300 dark:bg-emerald-900/30 dark:border-emerald-800/60">
                  {t("personCard.generation", { number: generation })}
                </span>
              )}
            </h1>
            {person.other_names && (
              <p className="mt-1.5 text-sm sm:text-base text-stone-600 font-medium italic dark:text-stone-300">
                {t("members.otherNames")}:{" "}
                <span className="font-semibold not-italic text-stone-700 dark:text-stone-200">
                  {person.other_names}
                </span>
              </p>
            )}
            {fullPerson.place_of_birth && (
              <p className="mt-1.5 text-sm sm:text-base text-stone-600 dark:text-stone-300">
                {t("members.hometown")}: <span className="font-semibold text-stone-700 dark:text-stone-200">{fullPerson.place_of_birth as string}</span>
              </p>
            )}
            {person.civil_title || person.religious_title ? (
              <p className="mt-1 text-sm text-stone-500 flex items-center gap-1.5 flex-wrap dark:text-stone-400">
                {person.civil_title && (
                  <span className="inline-flex items-center gap-1 bg-teal-50 border border-teal-200/60 text-teal-700 rounded-md px-2 py-0.5 text-xs font-bold uppercase tracking-wider dark:bg-teal-900/30 dark:border-teal-800/60 dark:text-teal-300">
                    <StarFour weight="duotone" className="size-3" />{person.civil_title}
                  </span>
                )}
                {person.religious_title && (
                  <span className="inline-flex items-center gap-1 bg-purple-50 border border-purple-200/60 text-purple-700 rounded-md px-2 py-0.5 text-xs font-bold uppercase tracking-wider dark:bg-purple-900/30 dark:border-purple-800/60 dark:text-purple-300">
                    <Cross className="size-3" />{person.religious_title}
                  </span>
                )}
              </p>
            ) : null}

            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 sm:gap-4">
              {/* Birth Card */}
              <motion.div
                variants={itemVariants}
                className="bg-white/80 dark:bg-stone-800/80 backdrop-blur-sm rounded-2xl p-4 border border-stone-200/60 dark:border-stone-700/60 shadow-sm transition-all hover:shadow-md hover:border-teal-200/60 dark:hover:border-teal-800/60"
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <span className="size-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.5)]"></span>
                    <h3 className="text-xs font-bold text-stone-500 dark:text-stone-400 uppercase tracking-widest">
                      {t("memberDetail.birth")}
                    </h3>
                  </div>
                  <div className="flex items-center gap-1">
                    {person.birth_year && getCanChiYear(person.birth_year) && (
                      <span className="text-xs font-sans font-bold text-amber-700 bg-amber-50 border border-amber-200/60 rounded-md px-1.5 py-0.5 whitespace-nowrap shadow-xs tracking-wider dark:text-amber-300 dark:bg-amber-900/30 dark:border-amber-800/60">
                        {getCanChiYear(person.birth_year)}
                      </span>
                    )}
                    {person.birth_year && getZodiacAnimal(person.birth_year, person.birth_month, person.birth_day) && (
                      <span className="text-xs font-sans font-bold text-rose-700 bg-rose-50 border border-rose-200/60 rounded-md px-1.5 py-0.5 whitespace-nowrap shadow-xs tracking-wider dark:text-rose-300 dark:bg-rose-900/30 dark:border-rose-800/60">
                        {t("members.tuoi")} {getZodiacAnimal(person.birth_year, person.birth_month, person.birth_day)}
                      </span>
                    )}
                    {person.birth_day && person.birth_month && getZodiacSign(person.birth_day, person.birth_month) && (
                      <span className="text-xs font-sans font-bold text-teal-700 bg-teal-50 border border-teal-200/60 rounded-md px-1.5 py-0.5 whitespace-nowrap shadow-xs tracking-wider dark:text-teal-300 dark:bg-teal-900/30 dark:border-teal-800/60">
                        {getZodiacSign(person.birth_day, person.birth_month)}
                      </span>
                    )}
                  </div>
                </div>
                <div className="space-y-1.5 pl-4 border-l-2 border-stone-100 dark:border-stone-700">
                  <p className="text-stone-800 font-semibold text-sm sm:text-base dark:text-stone-100">
                    {formatDisplayDate(
                      person.birth_year,
                      person.birth_month,
                      person.birth_day,
                    )}
                  </p>
                  {(person.birth_year ||
                    person.birth_month ||
                    person.birth_day ||
                    person.lunar_birth_day ||
                    person.lunar_birth_month) && (
                    <p className="text-sm font-medium text-stone-500 flex items-center gap-1.5 dark:text-stone-400">
                      <span className="text-xs border border-stone-200/60 bg-stone-50/80 rounded px-1.5 py-0.5 dark:border-stone-700/60 dark:bg-stone-800/60">
                        {t("memberDetail.lunar")}
                      </span>
                      {getLunarDateString(
                        person.birth_year,
                        person.birth_month,
                        person.birth_day,
                      ) ||
                        formatStoredLunarDate(
                          person.lunar_birth_year ?? null,
                          person.lunar_birth_month ?? null,
                          person.lunar_birth_day ?? null,
                          person.lunar_birth_is_leap_month ?? null,
                        ) ||
                        t("memberDetail.unknown")}
                      {person.birth_year && getCanChiYear(person.birth_year) && (
                        <span className="text-xs text-amber-700 bg-amber-50 border border-amber-200/60 rounded px-1.5 py-0.5 whitespace-nowrap dark:text-amber-300 dark:bg-amber-900/30 dark:border-amber-800/60">
                          {getCanChiYear(person.birth_year)}
                        </span>
                      )}
                    </p>
                  )}
                </div>
              </motion.div>

              {/* Death Card */}
              {isDeceased && (
                <motion.div
                  variants={itemVariants}
                  className="bg-white/80 dark:bg-stone-800/80 backdrop-blur-sm rounded-2xl p-4 border border-stone-200/60 dark:border-stone-700/60 shadow-sm transition-all hover:shadow-md hover:border-teal-200/60 dark:hover:border-teal-800/60"
                >
                  <div className="flex items-center gap-2 mb-2">
                    <span className="size-2 rounded-full bg-stone-400 shadow-[0_0_8px_rgba(156,163,175,0.5)]"></span>
                    <h3 className="text-xs font-bold text-stone-500 dark:text-stone-400 uppercase tracking-widest">
                      {t("memberDetail.death")}
                    </h3>
                  </div>
                  <div className="space-y-1.5 pl-4 border-l-2 border-stone-100 dark:border-stone-700">
                    <p className="text-stone-800 font-semibold text-sm sm:text-base dark:text-stone-100">
                      {formatDisplayDate(
                        person.death_year,
                        person.death_month,
                        person.death_day,
                      )}
                    </p>
                    {(person.death_year ||
                      person.death_month ||
                      person.death_day ||
                      person.lunar_death_day ||
                      person.lunar_death_month) && (
                      <p className="text-xs font-medium text-stone-500 flex items-center gap-1.5 dark:text-stone-400">
                        <span className="text-xs border border-stone-200/60 bg-stone-50/80 rounded px-1.5 py-0.5 dark:border-stone-700/60 dark:bg-stone-800/60">
                          {t("memberDetail.lunar")}
                        </span>
                        {getLunarDateString(
                          person.death_year,
                          person.death_month,
                          person.death_day,
                        ) ||
                          formatStoredLunarDate(
                            person.lunar_death_year ?? null,
                            person.lunar_death_month ?? null,
                            person.lunar_death_day ?? null,
                            person.lunar_death_is_leap_month ?? null,
                          ) ||
                          t("memberDetail.unknown")}
                      </p>
                    )}
                  </div>
                </motion.div>
              )}

              {/* Age Card */}
              {(() => {
                const ageData = calculateAge(
                  person.birth_year,
                  person.death_year,
                );
                if (!ageData) return null;
                return (
                  <motion.div
                    variants={itemVariants}
                    className="bg-linear-to-br from-teal-50 to-teal-100/40 rounded-2xl p-4 border border-teal-200/50 shadow-sm transition-all hover:shadow-md flex flex-col justify-center relative overflow-hidden dark:border-teal-800/50 dark:from-teal-950/40 dark:to-teal-950/40"
                  >
                    <Leaf className="absolute -bottom-4 -right-4 w-20 h-20 text-amber-500/10 rotate-12" />
                    <div className="flex items-center gap-2 mb-1.5 relative z-10">
                      <span
                        className={`size-2 rounded-full ${ageData.isDeceased ? "bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.6)]" : "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.6)]"}`}
                      ></span>
                      <p className="text-xs font-bold text-teal-800/60 uppercase tracking-widest dark:text-teal-300">
                        {ageData.isDeceased
                          ? ageData.age >= 60
                            ? t("members.huongTho")
                            : t("memberDetail.huongDuong")
                          : t("members.tuoi")}
                      </p>
                    </div>
                    <div className="pl-4 relative z-10">
                      <p className="text-3xl sm:text-4xl font-black text-transparent bg-clip-text bg-linear-to-br from-teal-700 to-teal-900 tracking-tight">
                        {ageData.age}
                        <span className="text-xs sm:text-sm font-bold text-teal-700/60 ml-1.5 uppercase tracking-wider dark:text-teal-300">
                          {t("members.tuoi")}
                        </span>
                      </p>
                      {ageData.isDeceased && person.death_year && (
                        <p className="mt-1 text-xs font-semibold text-amber-700/80 dark:text-amber-300">
                          {t("memberDetail.deceasedYears", { years: Math.max(0, new Date().getFullYear() - person.death_year) })}
                        </p>
                      )}
                    </div>
                  </motion.div>
                );
              })()}
            </div>
          </div>
        </motion.div>

        {elsewhere.length > 0 && (
          <ul className="mt-6 flex flex-wrap gap-2">
            {elsewhere.map(({ id, family }) => (
              <li key={id}>
                <a href={`/dashboard/members/${id}`} className="btn min-h-11 gap-2">
                  <UsersThree weight="duotone" className="size-5" aria-hidden="true" />
                  {t("elsewhere.alsoIn", { family })}
                </a>
              </li>
            ))}
          </ul>
        )}

        <MemberGraveCard grave={graveRecord} shared={sharedGrave} />
        {person.is_deceased && (
          <Link href={`/dashboard/members/${person.id}/letters`} className="btn mt-4 min-h-11">
            <EnvelopeSimple weight="duotone" className="size-5" aria-hidden="true" />
            {t("letters.open")}
          </Link>
        )}

        <div className="mt-8 grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-8">
          {/* Main Info */}
          <div className="lg:col-span-2 space-y-8">
            {/* Gợi ý gọn: cha mẹ, anh chị em, con cái */}
            <motion.section variants={itemVariants}>
              <h2 className="text-base sm:text-lg font-bold text-stone-800 mb-4 flex items-center gap-2 dark:text-stone-100">
                <UsersThree weight="duotone" className="size-5 text-teal-600 dark:text-teal-400" />
                {t("memberDetail.familySuggest")}
              </h2>
              <div className="bg-white/80 dark:bg-stone-800/80 backdrop-blur-sm p-4 sm:p-5 rounded-2xl border border-stone-200/60 dark:border-stone-700/60 shadow-sm">
                <FamilyRelationsSuggest
                  personId={person.id}
                  persons={persons}
                  relationships={relationships}
                />
              </div>
            </motion.section>
            {/* Notes — only rendered when a note exists (compact view: never
                show an empty section) */}
            {note && (
            <motion.section variants={itemVariants}>
              <h2 className="text-base sm:text-lg font-bold text-stone-800 mb-4 flex items-center gap-2 dark:text-stone-100">
                <Info weight="duotone" className="size-5 text-teal-600 dark:text-teal-400" />
                {t("members.notes")}
              </h2>
              <div className="bg-white/80 dark:bg-stone-800/80 backdrop-blur-sm p-5 sm:p-6 rounded-2xl border border-stone-200/60 dark:border-stone-700/60 shadow-sm relative overflow-hidden">
                <div className="flex flex-col">
                    <motion.div
                      initial={false}
                      animate={{
                        height:
                          !isNoteExpanded && isNoteLong ? "120px" : "auto",
                      }}
                      className="relative overflow-hidden"
                      transition={{
                        type: "spring",
                        stiffness: 100,
                        damping: 20,
                        duration: 0.4,
                      }}
                    >
                      <NoteRenderer
                        content={note}
                        className="whitespace-pre-wrap"
                      />
                      {/* Gradient fade overlay when collapsed */}
                      {!isNoteExpanded && isNoteLong && (
                        <div className="absolute bottom-0 left-0 right-0 h-16 bg-linear-to-t from-white/95 via-white/40 to-transparent pointer-events-none dark:from-stone-800 dark:via-stone-800" />
                      )}
                    </motion.div>

                    {isNoteLong && (
                      <button
                        onClick={() => setIsNoteExpanded(!isNoteExpanded)}
                        className="mt-4 text-teal-600 hover:text-teal-700 text-[13px] font-bold flex items-center gap-1.5 transition-colors w-fit group relative z-10 dark:text-teal-400 dark:hover:text-teal-300"
                      >
                        <span className="underline underline-offset-4 decoration-teal-600/30 group-hover:decoration-teal-700">
                          {isNoteExpanded ? t("memberDetail.collapse") : t("memberDetail.readMore")}
                        </span>
                        <motion.div
                          animate={{ rotate: isNoteExpanded ? 180 : 0 }}
                          transition={{ duration: 0.3 }}
                        >
                          <CaretDown weight="bold" className="size-3.5" />
                        </motion.div>
                      </button>
                    )}
                  </div>
              </div>
            </motion.section>
            )}

            {/* Extended Profile: religion, titles, career */}
            {(person.birth_name || person.common_name || person.religion || person.civil_title || person.religious_title || careerDescription) && (
              <motion.section variants={itemVariants}>
                <h2 className="text-base sm:text-lg font-bold text-stone-800 mb-4 flex items-center gap-2 dark:text-stone-100">
                  <StarFour weight="duotone" className="size-5 text-teal-600 dark:text-teal-400" />
                  {t("memberDetail.extendedProfile")}
                </h2>
                <div className="bg-white/80 dark:bg-stone-800/80 backdrop-blur-sm p-5 sm:p-6 rounded-2xl border border-stone-200/60 dark:border-stone-700/60 shadow-sm space-y-4">
                  {(person.birth_name || person.common_name) && (
                    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                      {person.birth_name && (
                        <div>
                          <dt className="text-xs font-bold text-stone-500 dark:text-stone-400 uppercase tracking-wider mb-0.5">{t("members.birthName")}</dt>
                          <dd className="font-semibold text-stone-800 dark:text-stone-100">{person.birth_name}</dd>
                        </div>
                      )}
                      {person.common_name && (
                        <div>
                          <dt className="text-xs font-bold text-stone-500 dark:text-stone-400 uppercase tracking-wider mb-0.5">{t("members.commonName")}</dt>
                          <dd className="font-semibold text-stone-800 dark:text-stone-100">{person.common_name}</dd>
                        </div>
                      )}
                    </dl>
                  )}

                  {(person.religion || person.saint_name || person.religious_title || person.civil_title) && (
                    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm border-t border-stone-100 pt-4 dark:border-stone-700">
                      {person.religion && person.religion !== "none" && (
                        <div className="flex items-start gap-2">
                          <Cross className="size-3.5 mt-0.5 text-stone-500 dark:text-stone-400 shrink-0" />
                          <div>
                            <dt className="text-xs font-bold text-stone-500 dark:text-stone-400 uppercase tracking-wider mb-0.5">{t("members.religion")}</dt>
                            <dd className="font-semibold text-stone-800 dark:text-stone-100">{RELIGION_LABELS[person.religion as Religion] ?? person.religion}</dd>
                          </div>
                        </div>
                      )}
                      {person.saint_name && (
                        <div>
                          <dt className="text-xs font-bold text-stone-500 dark:text-stone-400 uppercase tracking-wider mb-0.5">{t("members.saintName")}</dt>
                          <dd className="font-semibold text-stone-800 dark:text-stone-100">{person.saint_name}</dd>
                        </div>
                      )}
                      {person.religious_title && (
                        <div>
                          <dt className="text-xs font-bold text-stone-500 dark:text-stone-400 uppercase tracking-wider mb-0.5">{t("members.religiousTitle")}</dt>
                          <dd className="font-semibold text-stone-800 dark:text-stone-100">{person.religious_title}</dd>
                        </div>
                      )}
                      {person.civil_title && (
                        <div>
                          <dt className="text-xs font-bold text-stone-500 dark:text-stone-400 uppercase tracking-wider mb-0.5">{t("members.civilTitle")}</dt>
                          <dd className="font-semibold text-stone-800 dark:text-stone-100">{person.civil_title}</dd>
                        </div>
                      )}
                    </dl>
                  )}

                  {careerDescription && (
                    <div className="border-t border-stone-100 pt-4 dark:border-stone-700">
                      <dt className="text-xs font-bold text-stone-500 dark:text-stone-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                        <Briefcase className="size-3.5" />
                        {t("members.biography")}
                      </dt>
                      <div className="relative overflow-hidden">
                        <motion.div
                          initial={false}
                          animate={{ height: !isCareerExpanded && isCareerLong ? "120px" : "auto" }}
                          className="overflow-hidden"
                          transition={{ type: "spring", stiffness: 100, damping: 20 }}
                        >
                          <NoteRenderer content={careerDescription} className="whitespace-pre-wrap text-sm text-stone-700 dark:text-stone-200" />
                          {!isCareerExpanded && isCareerLong && (
                            <div className="absolute bottom-0 left-0 right-0 h-12 bg-linear-to-t from-white/95 to-transparent pointer-events-none dark:from-stone-800" />
                          )}
                        </motion.div>
                        {isCareerLong && (
                          <button
                            onClick={() => setIsCareerExpanded(!isCareerExpanded)}
                            className="mt-2 text-teal-600 hover:text-teal-700 text-[13px] font-bold flex items-center gap-1.5 transition-colors relative z-10 dark:text-teal-400 dark:hover:text-teal-300"
                          >
                            <span className="underline underline-offset-4 decoration-teal-600/30">
                              {isCareerExpanded ? t("memberDetail.collapse") : t("memberDetail.readMore")}
                            </span>
                            <motion.div animate={{ rotate: isCareerExpanded ? 180 : 0 }} transition={{ duration: 0.3 }}>
                              <CaretDown weight="bold" className="size-3.5" />
                            </motion.div>
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </motion.section>
            )}

            <motion.section variants={itemVariants}>
              <h2 className="text-base sm:text-lg font-bold text-stone-800 mb-4 flex items-center gap-2 dark:text-stone-100">
                <UsersThree weight="duotone" className="size-5 text-teal-600 dark:text-teal-400" />
                {t("memberDetail.family")}
              </h2>
              <div className="bg-white/80 dark:bg-stone-800/80 backdrop-blur-sm p-4 sm:p-6 rounded-2xl border border-stone-200/60 dark:border-stone-700/60 shadow-sm relative z-0">
                <RelationshipManager
                  personId={person.id}
                  isAdmin={isAdmin}
                  canEdit={canEdit}
                  personGender={person.gender}
                  personGeneration={person.generation}
                />
              </div>
            </motion.section>

            <motion.section variants={itemVariants}>
              <h2 className="text-base sm:text-lg font-bold text-stone-800 mb-4 flex items-center gap-2 dark:text-stone-100">
                <Camera weight="duotone" className="size-5 text-teal-600 dark:text-teal-400" />
                {t("memberDetail.photoGallery")}
              </h2>
              <div className="bg-white/80 dark:bg-stone-800/80 backdrop-blur-sm p-4 sm:p-6 rounded-2xl border border-stone-200/60 dark:border-stone-700/60 shadow-sm">
                <MemberPhotoGallery personId={person.id} canEdit={canEdit} />
              </div>
            </motion.section>

            <motion.div variants={itemVariants}>
              <MemberStories personId={person.id} canEdit={canEdit} currentUserId={currentUserId} />
            </motion.div>

            {(person.is_deceased || isDeceased || graveRecord || prepareGrave) && (
              <motion.section id="grave" className="scroll-mt-24" variants={itemVariants}>
                <h2 className="text-base sm:text-lg font-bold text-stone-800 mb-4 flex items-center gap-2 dark:text-stone-100">
                  <Moon weight="duotone" className="size-5 text-teal-600 dark:text-teal-400" />
                  {t("memberDetail.graveSection")}
                </h2>
                <div className="bg-white/80 dark:bg-stone-800/80 backdrop-blur-sm p-4 sm:p-6 rounded-2xl border border-stone-200/60 dark:border-stone-700/60 shadow-sm">
                  <GraveSection
                    personId={person.id}
                    initialRecord={graveRecord}
                    role={role}
                    persons={persons}
                    cemeteryNames={cemeteryNames}
                    isDeceased={person.is_deceased}
                    linkToRecord
                  />
                </div>
              </motion.section>
            )}
          </div>

          {/* Sidebar / Private Info */}
          <div className="space-y-6">
            <motion.div variants={itemVariants}>
              <ShareCard
                url={`/dashboard/members/${person.id}`}
                name={t("memberDetail.shareName", { name: person.full_name })}
                privateLink
                collapsible
              />
            </motion.div>
            <motion.div variants={itemVariants}>
              {isAdmin && (fullPerson.phone_number || fullPerson.occupation || fullPerson.current_residence || (person as { national_id?: string | null }).national_id) ? (
                <div className="bg-stone-50 p-5 sm:p-6 rounded-2xl border border-stone-200/80 shadow-sm dark:bg-stone-800/60 dark:border-stone-700/80">
                  <h3 className="font-bold text-stone-900 dark:text-stone-100 mb-4 flex items-center gap-2 text-sm sm:text-base border-b border-stone-200/60 dark:border-stone-700/60 pb-3">
                    <span className="bg-teal-100/80 text-teal-700 p-1.5 rounded-lg border border-teal-200/50 dark:bg-teal-900/40 dark:text-teal-300 dark:border-teal-800/50">
                      <LockKey weight="duotone" className="size-4" />
                    </span>
                    {t("memberDetail.contactInfo")}
                  </h3>
                  <dl className="space-y-4 text-sm sm:text-base">
                    <div>
                      <dt className="text-xs font-bold text-stone-500 uppercase tracking-wider flex items-center gap-1.5 mb-1 dark:text-stone-400">
                        <Phone className="w-3.5 h-3.5" /> {t("members.phone")}
                      </dt>
                      <dd className="text-stone-900 dark:text-stone-100 font-medium bg-white dark:bg-stone-800 px-3 py-2 rounded-lg border border-stone-200/60 dark:border-stone-700/60 shadow-xs">
                        {(fullPerson.phone_number as string) || (
                          <span className="text-stone-500 dark:text-stone-400 font-normal">
                            {t("memberDetail.notUpdated")}
                          </span>
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs font-bold text-stone-500 uppercase tracking-wider flex items-center gap-1.5 mb-1 dark:text-stone-400">
                        <Briefcase className="w-3.5 h-3.5" /> {t("members.occupation")}
                      </dt>
                      <dd className="text-stone-900 dark:text-stone-100 font-medium bg-white dark:bg-stone-800 px-3 py-2 rounded-lg border border-stone-200/60 dark:border-stone-700/60 shadow-xs">
                        {(fullPerson.occupation as string) || (
                          <span className="text-stone-500 dark:text-stone-400 font-normal">
                            {t("memberDetail.notUpdated")}
                          </span>
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs font-bold text-stone-500 uppercase tracking-wider flex items-center gap-1.5 mb-1 dark:text-stone-400">
                        <MapPin weight="duotone" className="w-3.5 h-3.5" /> {t("members.residence")}
                      </dt>
                      <dd className="text-stone-900 dark:text-stone-100 font-medium bg-white dark:bg-stone-800 px-3 py-2 rounded-lg border border-stone-200/60 dark:border-stone-700/60 shadow-xs">
                        {(fullPerson.current_residence as string) || (
                          <span className="text-stone-500 dark:text-stone-400 font-normal">
                            {t("memberDetail.notUpdated")}
                          </span>
                        )}
                      </dd>
                    </div>
                    {!person.is_deceased && (person as { national_id?: string | null }).national_id && (
                      <div>
                        <dt className="text-xs font-bold text-stone-500 uppercase tracking-wider flex items-center gap-1.5 mb-1 dark:text-stone-400">
                          <IdentificationCard weight="duotone" className="size-3.5" /> {t("members.nationalId")}
                        </dt>
                        <dd className="text-stone-900 dark:text-stone-100 font-medium bg-white dark:bg-stone-800 px-3 py-2 rounded-lg border border-stone-200/60 dark:border-stone-700/60 shadow-xs font-mono tracking-wider">
                          {(person as { national_id?: string | null }).national_id}
                        </dd>
                      </div>
                    )}
                  </dl>
                </div>
              ) : (fullPerson.phone_number || fullPerson.occupation || fullPerson.current_residence) ? (
                <div className="bg-stone-50/50 p-5 rounded-2xl border border-stone-200 border-dashed flex flex-col items-center justify-center text-center gap-2 dark:bg-stone-800/60 dark:border-stone-700">
                  <LockKey weight="duotone" className="size-7 text-stone-500 dark:text-stone-400" />
                  <p className="text-sm font-medium text-stone-500 dark:text-stone-400">
                    {t("memberDetail.contactAdminOnly")}
                  </p>
                </div>
              ) : null}
            </motion.div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
