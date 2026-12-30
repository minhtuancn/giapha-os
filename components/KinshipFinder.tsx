"use client";

import { computeKinship, type KinshipTermsMap } from "@/utils/kinshipHelpers";
import { toPlain } from "@/utils/plain";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowsLeftRight,
  BookOpenText,
  GitMerge,
  Info,
  MagnifyingGlass,
  Sparkle,
  UsersThree,
} from "@phosphor-icons/react";
import Image from "next/image";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import DefaultAvatar from "./DefaultAvatar";
import { FemaleIcon, MaleIcon } from "./GenderIcons";

interface PersonNode {
  id: string;
  full_name: string;
  gender: "male" | "female" | "other";
  birth_year: number | null;
  birth_order: number | null;
  generation: number | null;
  is_in_law: boolean;
  avatar_url?: string | null;
}

interface RelEdge {
  type: string;
  person_a: string;
  person_b: string;
}

interface Props {
  persons: PersonNode[];
  relationships: RelEdge[];
  /** The words of the region. */
  terms?: KinshipTermsMap;
}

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

// ── Person selector dropdown ──────────────────────────────────────────────────
function PersonSelector({
  label,
  selected,
  onSelect,
  persons,
  disabledId,
}: {
  label: string;
  selected: PersonNode | null;
  onSelect: (p: PersonNode) => void;
  persons: PersonNode[];
  disabledId?: string;
}) {
  const t = useTranslations("kinship");
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);

  const filtered = useMemo(
    () =>
      persons
        .filter(
          (p) =>
            p.id !== disabledId &&
            toPlain(p.full_name).includes(toPlain(search).trim()),
        )
        .slice(0, 20),
    [persons, disabledId, search],
  );

  return (
    <div className="w-full flex-1 min-w-0 relative">
      <p className="text-xs font-semibold text-stone-500 dark:text-stone-400 uppercase tracking-wider mb-2">
        {label}
      </p>
      <button
        onClick={() => setOpen((v) => !v)}
        className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl border text-left transition-all ${
          selected
            ? "bg-amber-50 border-amber-300 text-stone-800 dark:bg-amber-900/30 dark:border-amber-800 dark:text-stone-100"
            : "bg-white/80 dark:bg-stone-800/80 border-stone-200 dark:border-stone-700 text-stone-500 hover:border-teal-200 dark:hover:border-teal-800"
        }`}
      >
        <div className="relative shrink-0">
          <div
            className={`size-10 rounded-full flex items-center justify-center text-sm font-bold text-white overflow-hidden ring-2 ring-white shadow-sm
            ${selected ? getAvatarBg(selected.gender) : "bg-stone-100 text-stone-500 dark:text-stone-400 dark:bg-stone-700"}`}
          >
            {selected ? (
              selected.avatar_url ? (
                <Image
                  unoptimized
                  src={selected.avatar_url}
                  alt={selected.full_name}
                  width={40}
                  height={40}
                  className="h-full w-full object-cover"
                />
              ) : (
                <DefaultAvatar gender={selected.gender} />
              )
            ) : (
              "?"
            )}
          </div>
          {selected && (
            <div
              className={`absolute -bottom-1 -right-1 size-4 rounded-full ring-2 ring-white shadow-xs flex items-center justify-center ${getGenderStyle(selected.gender)}`}
            >
              {selected.gender === "male" ? (
                <MaleIcon className="size-3" />
              ) : selected.gender === "female" ? (
                <FemaleIcon className="size-3" />
              ) : null}
            </div>
          )}
        </div>

        <span className="font-semibold truncate">
          {selected ? selected.full_name : t("selector.placeholder")}
        </span>
        {selected?.birth_year && (
          <span className="text-xs text-stone-500 dark:text-stone-400 shrink-0">
            ({selected.birth_year})
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.97 }}
            transition={{ duration: 0.15 }}
            className="absolute top-full mt-2 left-0 right-0 z-50 bg-white dark:bg-stone-800 rounded-2xl shadow-xl border border-stone-200/60 dark:border-stone-700/60 overflow-hidden"
          >
            <div className="p-3 border-b border-stone-100 dark:border-stone-700">
              <div className="relative">
                <MagnifyingGlass weight="duotone" className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-stone-500 dark:text-stone-400" />
                <input
                  autoFocus
                  aria-label={t("selector.searchAria")}
                  placeholder={t("selector.searchPlaceholder")}
                  className="w-full pl-9 pr-4 py-2 text-base sm:text-sm rounded-xl border border-stone-200 dark:border-stone-700 focus:outline-none focus:border-teal-400"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            </div>
            <div className="max-h-52 overflow-y-auto">
              {filtered.length === 0 ? (
                <p className="text-center py-6 text-sm text-stone-500 dark:text-stone-400">
                  {t("selector.noResults")}
                </p>
              ) : (
                filtered.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => {
                      onSelect(p);
                      setOpen(false);
                      setSearch("");
                    }}
                    className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-teal-50 transition-colors text-left dark:hover:bg-teal-900/30"
                  >
                    <div className="relative shrink-0">
                      <div
                        className={`size-8 rounded-full flex items-center justify-center text-xs font-bold text-white overflow-hidden ring-1 ring-white shadow-xs
                        ${getAvatarBg(p.gender)}`}
                      >
                        {p.avatar_url ? (
                          <Image
                            unoptimized
                            src={p.avatar_url}
                            alt={p.full_name}
                            width={32}
                            height={32}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <DefaultAvatar gender={p.gender} />
                        )}
                      </div>
                      <div
                        className={`absolute -bottom-0.5 -right-0.5 size-3.5 rounded-full ring-1 ring-white shadow-xs flex items-center justify-center ${getGenderStyle(p.gender)}`}
                      >
                        {p.gender === "male" ? (
                          <MaleIcon className="size-2.5" />
                        ) : p.gender === "female" ? (
                          <FemaleIcon className="size-2.5" />
                        ) : null}
                      </div>
                    </div>

                    <span className="text-sm font-medium text-stone-700 dark:text-stone-200 truncate">
                      {p.full_name}
                    </span>
                    {p.birth_year && (
                      <span className="text-xs text-stone-500 dark:text-stone-400 ml-auto shrink-0">
                        {p.birth_year}
                      </span>
                    )}
                    {p.generation != null && (
                      <span className="text-xs text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded-md shrink-0 dark:text-emerald-400 dark:bg-emerald-900/30">
                        {t("generationShort", { generation: p.generation })}
                      </span>
                    )}
                  </button>
                ))
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
export default function KinshipFinder({ persons, relationships, terms }: Props) {
  const t = useTranslations("kinship");
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const p1Id = searchParams.get("p1");
  const p2Id = searchParams.get("p2");

  const personA = useMemo(
    () => persons.find((p) => p.id === p1Id) || null,
    [persons, p1Id],
  );
  const personB = useMemo(
    () => persons.find((p) => p.id === p2Id) || null,
    [persons, p2Id],
  );

  const [showGuide, setShowGuide] = useState(false);
  const referenceTerms = [
    "parent",
    "grandparent",
    "ancestor",
    "descendant",
    "cousin",
    "paternalAuntUncle",
    "maternalAuntUncle",
    "inLaw",
  ] as const;

  const updateUrl = (p1Id: string | null, p2Id: string | null) => {
    const params = new URLSearchParams(searchParams.toString());
    if (p1Id) params.set("p1", p1Id);
    else params.delete("p1");
    if (p2Id) params.set("p2", p2Id);
    else params.delete("p2");

    const newUrl = `${pathname}?${params.toString()}`;
    router.replace(newUrl, { scroll: false });
  };

  const result = useMemo(() => {
    if (!personA || !personB) return null;
    return computeKinship(personA, personB, persons, relationships, terms);
  }, [personA, personB, persons, relationships, terms]);

  const swap = () => {
    updateUrl(p2Id, p1Id);
  };

  return (
    <div className="space-y-6">
      {/* ── Selector row ── */}
      <div className="bg-white/80 dark:bg-stone-800/80 border border-stone-200/60 dark:border-stone-700/60 rounded-2xl p-4 sm:p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row items-center sm:items-end gap-3 sm:gap-4">
          <PersonSelector
            label={t("personA")}
            selected={personA}
            onSelect={(p) => updateUrl(p.id, p2Id)}
            persons={persons}
            disabledId={personB?.id}
          />
          <button
            onClick={swap}
            title={t("swap")}
            className="size-10 shrink-0 sm:mb-0.5 flex items-center justify-center rounded-xl bg-stone-100 hover:bg-teal-100 hover:text-teal-600 text-stone-500 dark:text-stone-400 transition-all border border-stone-200 dark:border-stone-700 dark:bg-stone-700 dark:hover:bg-teal-900/40 dark:hover:text-teal-400"
          >
            <ArrowsLeftRight weight="duotone" className="size-4 rotate-90 sm:rotate-0" />
          </button>
          <PersonSelector
            label={t("personB")}
            selected={personB}
            onSelect={(p) => updateUrl(p1Id, p.id)}
            persons={persons}
            disabledId={personA?.id}
          />
        </div>
      </div>

      {/* ── Result ── */}
      <AnimatePresence mode="wait">
        {!personA || !personB ? (
          <motion.div
            key="empty"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="text-center py-16 text-stone-500 dark:text-stone-400"
          >
            <UsersThree weight="duotone" className="size-12 mx-auto mb-3 opacity-30" />
            <p className="font-medium">{t("selectTwo")}</p>
          </motion.div>
        ) : result === null ? (
          <motion.div key="same" className="text-center py-8 text-stone-500 dark:text-stone-400">
            {t("selectDifferent")}
          </motion.div>
        ) : (
          <motion.div
            key={`${personA.id}-${personB.id}`}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35 }}
            className="space-y-4"
          >
            {/* Description badge */}
            <div className="bg-amber-50 border border-amber-200 rounded-2xl px-5 py-4 flex items-center gap-3 dark:bg-amber-900/30 dark:border-amber-800">
              <Sparkle weight="duotone" className="size-5 text-amber-500 shrink-0" />
              <p className="text-amber-800 font-semibold dark:text-amber-300">
                {result.description}
              </p>
            </div>

            {/* Main kinship cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <motion.div
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.1 }}
                className="bg-white/90 dark:bg-stone-800/90 border border-stone-200/60 dark:border-stone-700/60 rounded-2xl p-5 shadow-sm"
              >
                <p className="text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400 mb-3">
                  {t("callsRelation", { caller: personA.full_name, callee: personB.full_name })}
                </p>
                <p className="text-4xl font-serif font-bold text-amber-600 capitalize dark:text-amber-400">
                  {result.aCallsB}
                </p>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.15 }}
                className="bg-white/90 dark:bg-stone-800/90 border border-stone-200/60 dark:border-stone-700/60 rounded-2xl p-5 shadow-sm"
              >
                <p className="text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400 mb-3">
                  {t("callsRelation", { caller: personB.full_name, callee: personA.full_name })}
                </p>
                <p className="text-4xl font-serif font-bold text-amber-600 capitalize dark:text-amber-400">
                  {result.bCallsA}
                </p>
              </motion.div>
            </div>

            {/* Path info */}
            {result.pathLabels.length > 0 && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.25 }}
                className="bg-stone-50 border border-stone-200/60 dark:border-stone-700/60 rounded-2xl px-6 py-5 dark:bg-stone-800/60"
              >
                <div className="flex items-center gap-2 mb-4">
                  <GitMerge weight="duotone" className="size-4 text-stone-500 dark:text-stone-400" />
                  <p className="text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                    {t("pathAnalysis")}
                  </p>
                </div>
                <div className="space-y-4">
                  {result.pathLabels.map((label, i) => (
                    <div key={i} className="flex items-start gap-4">
                      <div className="size-6 rounded-full bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 flex items-center justify-center shrink-0 mt-0.5 shadow-sm">
                        <span className="text-xs font-bold text-stone-500 dark:text-stone-400">
                          {i + 1}
                        </span>
                      </div>
                      <p className="text-sm text-stone-600 leading-relaxed pt-1 dark:text-stone-300">
                        {label}
                      </p>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}

            {/* Disclaimer for ambiguous terms */}
            {(result.aCallsB.includes("/") ||
              result.aCallsB.includes("họ hàng")) && (
              <p className="text-xs text-stone-500 dark:text-stone-400 italic px-1">
                {t("disclaimer")}
              </p>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Guide & reference section ── */}
      <div className="border-t border-stone-200/60 dark:border-stone-700/60 pt-6 space-y-4">
        <button
          onClick={() => setShowGuide((v) => !v)}
          className="flex items-center gap-2 text-sm font-semibold text-stone-500 dark:text-stone-400 hover:text-teal-600 transition-colors dark:hover:text-teal-400"
        >
          <BookOpenText weight="duotone" className="size-4" />
          {showGuide ? t("hideGuide") : t("showGuide")}
        </button>

        <AnimatePresence>
          {showGuide && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.25 }}
              className="overflow-hidden"
            >
              <div className="space-y-5">
                {/* How it works */}
                <div className="bg-teal-50/60 border border-teal-100 rounded-2xl p-5 dark:bg-teal-900/30 dark:border-teal-800">
                  <p className="text-sm font-bold text-teal-700 flex items-center gap-2 mb-3 dark:text-teal-300">
                    <Info weight="duotone" className="size-4" />
                    {t("guide.howItWorks")}
                  </p>
                  <ol className="space-y-2 text-sm text-teal-800 dark:text-teal-300">
                    <li className="flex gap-2">
                      <span className="font-bold shrink-0">1.</span>
                      {t("guide.steps.1")}
                    </li>
                    <li className="flex gap-2">
                      <span className="font-bold shrink-0">2.</span>
                      {t("guide.steps.2")}
                    </li>
                    <li className="flex gap-2">
                      <span className="font-bold shrink-0">3.</span>
                      {t("guide.steps.3")}
                    </li>
                    <li className="flex gap-2">
                      <span className="font-bold shrink-0">4.</span>
                      {t("guide.steps.4")}
                    </li>
                    <li className="flex gap-2">
                      <span className="font-bold shrink-0">5.</span>
                      {t("guide.steps.5")}
                    </li>
                  </ol>
                </div>

                {/* Data requirements */}
                <div className="bg-amber-50/60 border border-amber-100 rounded-2xl p-5 dark:bg-amber-900/30 dark:border-amber-800">
                  <p className="text-sm font-bold text-amber-700 flex items-center gap-2 mb-2 dark:text-amber-300">
                    <Info weight="duotone" className="size-4" />
                    {t("guide.dataRequirements")}
                  </p>
                  <ul className="space-y-1.5 text-sm text-amber-800 dark:text-amber-300">
                    <li className="flex gap-2">
                      <span className="text-amber-400 shrink-0">•</span>
                      {t("guide.requirements.parentChild")}
                    </li>
                    <li className="flex gap-2">
                      <span className="text-amber-400 shrink-0">•</span>
                      {t("guide.requirements.gender")}
                    </li>
                    <li className="flex gap-2">
                      <span className="text-amber-400 shrink-0">•</span>
                      {t("guide.requirements.birthOrder")}
                    </li>
                  </ul>
                </div>

                {/* Reference table */}
                <div className="bg-white/80 dark:bg-stone-800/80 border border-stone-200/60 dark:border-stone-700/60 rounded-2xl overflow-hidden">
                  <div className="px-5 py-3 border-b border-stone-100 bg-stone-50/50 dark:border-stone-700 dark:bg-stone-800/60">
                    <p className="text-sm font-bold text-stone-600 dark:text-stone-300">
                      {t("reference.title")}
                    </p>
                  </div>
                  <div className="divide-y divide-stone-100 dark:divide-stone-700">
                    {referenceTerms.map((term) => (
                      <div
                        key={term}
                        className="flex items-start gap-4 px-5 py-3"
                      >
                        <span className="text-sm font-bold text-amber-700 w-48 shrink-0 dark:text-amber-300">
                          {t(`reference.${term}.relation`)}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm text-stone-600 dark:text-stone-300">{t(`reference.${term}.description`)}</p>
                          <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                            {t(`reference.${term}.example`)}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
