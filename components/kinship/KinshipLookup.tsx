"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { MagnifyingGlass } from "@phosphor-icons/react";

type Region = "bac" | "trung" | "nam";

interface KinshipEntry {
  id: string;
  /** Relation of person A to Ego (select A value). */
  a: string;
  /** Relation of person B to person A (select B value). */
  b: string;
  /** Human-readable description of the combined relationship. */
  relation: string;
  bac: string;
  trung: string;
  nam: string;
}

const REGIONS: readonly Region[] = ["bac", "trung", "nam"] as const;

const REGION_LABEL_KEY = {
  bac: "north",
  trung: "central",
  nam: "south",
} as const;

/** Curated kinship terms by region (Miền Bắc / Miền Trung / Miền Nam). */
const KINSHIP_TERMS: KinshipEntry[] = [
  // ---- Direct relatives of Ego ----
  { id: "father", a: "bản thân", b: "bố", relation: "Bố (cha)", bac: "Bố", trung: "Bọ", nam: "Ba" },
  { id: "mother", a: "bản thân", b: "mẹ", relation: "Mẹ", bac: "Mẹ", trung: "Mạ", nam: "Má" },
  { id: "paternal-grandfather", a: "bản thân", b: "ông nội", relation: "Ông nội", bac: "Ông nội", trung: "Ông nội", nam: "Ông nội" },
  { id: "paternal-grandmother", a: "bản thân", b: "bà nội", relation: "Bà nội", bac: "Bà nội", trung: "Bà nội", nam: "Bà nội" },
  { id: "maternal-grandfather", a: "bản thân", b: "ông ngoại", relation: "Ông ngoại", bac: "Ông ngoại", trung: "Ông ngoại", nam: "Ông ngoại" },
  { id: "maternal-grandmother", a: "bản thân", b: "bà ngoại", relation: "Bà ngoại", bac: "Bà ngoại", trung: "Bà ngoại", nam: "Bà ngoại" },
  { id: "great-grandfather", a: "bản thân", b: "ông cố", relation: "Ông cố (bố của ông/bà)", bac: "Ông cố", trung: "Ông cố", nam: "Ông cố" },
  { id: "great-grandparent", a: "bản thân", b: "cụ", relation: "Cụ (bậc trên ông cố)", bac: "Cụ", trung: "Cụ", nam: "Cố" },
  { id: "son", a: "bản thân", b: "con trai", relation: "Con trai", bac: "Con trai", trung: "Con trai", nam: "Con trai" },
  { id: "daughter", a: "bản thân", b: "con gái", relation: "Con gái", bac: "Con gái", trung: "Con gái", nam: "Con gái" },
  { id: "grandson", a: "bản thân", b: "cháu nội", relation: "Cháu nội (con của con trai)", bac: "Cháu nội", trung: "Cháu nội", nam: "Cháu nội" },
  { id: "granddaughter", a: "bản thân", b: "cháu ngoại", relation: "Cháu ngoại (con của con gái)", bac: "Cháu ngoại", trung: "Cháu ngoại", nam: "Cháu ngoại" },
  { id: "great-grandchild", a: "bản thân", b: "chắt", relation: "Chắt (con của cháu)", bac: "Chắt", trung: "Chắt", nam: "Chắt" },
  { id: "older-brother", a: "bản thân", b: "anh trai", relation: "Anh trai (anh cả)", bac: "Anh trai", trung: "Anh trai", nam: "Anh Hai" },
  { id: "older-sister", a: "bản thân", b: "chị gái", relation: "Chị gái (chị cả)", bac: "Chị gái", trung: "Chị gái", nam: "Chị Hai" },
  { id: "younger-brother", a: "bản thân", b: "em trai", relation: "Em trai", bac: "Em trai", trung: "Em trai", nam: "Em trai" },
  { id: "younger-sister", a: "bản thân", b: "em gái", relation: "Em gái", bac: "Em gái", trung: "Em gái", nam: "Em gái" },
  { id: "co-sisters-in-law", a: "bản thân", b: "chị em bạn dâu", relation: "Chị em bạn dâu (các chị dâu)", bac: "Chị em bạn dâu", trung: "Chị em bạn dâu", nam: "Chị em bạn dâu" },
  { id: "co-brothers-in-law", a: "bản thân", b: "anh em cọc chèo", relation: "Anh em cọc chèo (các anh rể)", bac: "Anh em cọc chèo", trung: "Anh em cọc chèo", nam: "Anh em cọc chèo" },
  { id: "child-friend", a: "bản thân", b: "bạn của con", relation: "Bạn của con (gọi là cháu)", bac: "Cháu", trung: "Cháu", nam: "Cháu" },

  // ---- Parents' siblings ----
  { id: "paternal-older-uncle", a: "bố", b: "anh trai", relation: "Anh trai của bố", bac: "Bác", trung: "Bác", nam: "Bác" },
  { id: "paternal-younger-uncle", a: "bố", b: "em trai", relation: "Em trai của bố", bac: "Chú", trung: "Chú", nam: "Chú" },
  { id: "paternal-aunt", a: "bố", b: "em gái", relation: "Em gái của bố", bac: "Cô", trung: "Cô", nam: "Cô" },
  { id: "maternal-uncle", a: "mẹ", b: "em trai", relation: "Em trai của mẹ", bac: "Cậu", trung: "Cậu", nam: "Cậu" },
  { id: "maternal-aunt", a: "mẹ", b: "em gái", relation: "Em gái của mẹ", bac: "Dì", trung: "Dì", nam: "Dì" },

  // ---- Spouses of aunts / uncles ----
  { id: "aunt-thim", a: "chú", b: "vợ", relation: "Vợ của chú", bac: "Thím", trung: "Thím", nam: "Thím" },
  { id: "aunt-bac-gai", a: "bác", b: "vợ", relation: "Vợ của bác", bac: "Bác gái", trung: "Bác gái", nam: "Bác gái" },
  { id: "aunt-mo", a: "cậu", b: "vợ", relation: "Vợ của cậu", bac: "Mợ", trung: "Mợ", nam: "Mợ" },
  { id: "uncle-duong-co", a: "cô", b: "chồng", relation: "Chồng của cô", bac: "Dượng", trung: "Dượng", nam: "Dượng" },
  { id: "uncle-duong-di", a: "dì", b: "chồng", relation: "Chồng của dì", bac: "Dượng", trung: "Dượng", nam: "Cậu" },

  // ---- Cousins ----
  { id: "cousin-paternal-male", a: "chú", b: "con trai", relation: "Con trai của chú/bác", bac: "Anh/em họ", trung: "Anh/em họ", nam: "Anh/em họ" },
  { id: "cousin-paternal-female", a: "chú", b: "con gái", relation: "Con gái của chú/bác", bac: "Chị/em họ", trung: "Chị/em họ", nam: "Chị/em họ" },
  { id: "cousin-maternal-male", a: "cậu", b: "con trai", relation: "Con trai của cậu/dì", bac: "Anh/em họ", trung: "Anh/em họ", nam: "Anh/em họ" },

  // ---- Nephews / nieces ----
  { id: "nephew", a: "anh trai", b: "con trai", relation: "Con trai của anh/chị/em", bac: "Cháu trai", trung: "Cháu trai", nam: "Cháu trai" },
  { id: "cousin-child", a: "anh/em họ", b: "con trai", relation: "Con của anh/em họ", bac: "Cháu họ", trung: "Cháu họ", nam: "Cháu họ" },

  // ---- Spouse's parents ----
  { id: "father-in-law", a: "vợ", b: "bố", relation: "Bố vợ", bac: "Bố vợ", trung: "Bố vợ", nam: "Ba vợ" },
  { id: "mother-in-law", a: "vợ", b: "mẹ", relation: "Mẹ vợ", bac: "Mẹ vợ", trung: "Mẹ vợ", nam: "Má vợ" },
  { id: "father-in-law-husband", a: "chồng", b: "bố", relation: "Bố chồng", bac: "Bố chồng", trung: "Bố chồng", nam: "Ba chồng" },
  { id: "mother-in-law-husband", a: "chồng", b: "mẹ", relation: "Mẹ chồng", bac: "Mẹ chồng", trung: "Mẹ chồng", nam: "Má chồng" },

  // ---- Siblings-in-law ----
  { id: "brother-in-law", a: "chị gái", b: "chồng", relation: "Chồng của chị gái", bac: "Anh rể", trung: "Anh rể", nam: "Anh rể" },
  { id: "brother-in-law-younger", a: "em gái", b: "chồng", relation: "Chồng của em gái", bac: "Em rể", trung: "Em rể", nam: "Em rể" },
  { id: "sister-in-law", a: "anh trai", b: "vợ", relation: "Vợ của anh trai", bac: "Chị dâu", trung: "Chị dâu", nam: "Chị dâu" },
  { id: "sister-in-law-younger", a: "em trai", b: "vợ", relation: "Vợ của em trai", bac: "Em dâu", trung: "Em dâu", nam: "Em dâu" },

  // ---- Children's spouses ----
  { id: "daughter-in-law", a: "con trai", b: "vợ", relation: "Vợ của con trai", bac: "Con dâu", trung: "Con dâu", nam: "Con dâu" },
  { id: "son-in-law", a: "con gái", b: "chồng", relation: "Chồng của con gái", bac: "Con rể", trung: "Con rể", nam: "Con rể" },
];

const VALUE_LABELS: Record<string, string> = {
  "bản thân": "Bản thân (Ego)",
  "bố": "Bố",
  "mẹ": "Mẹ",
  "chú": "Chú",
  "bác": "Bác",
  "cậu": "Cậu",
  "cô": "Cô",
  "dì": "Dì",
  "anh trai": "Anh trai",
  "chị gái": "Chị gái",
  "em trai": "Em trai",
  "em gái": "Em gái",
  "chồng": "Chồng",
  "vợ": "Vợ",
  "con trai": "Con trai",
  "con gái": "Con gái",
  "anh/em họ": "Anh/em họ",
  "ông nội": "Ông nội",
  "bà nội": "Bà nội",
  "ông ngoại": "Ông ngoại",
  "bà ngoại": "Bà ngoại",
  "ông cố": "Ông cố",
  "cụ": "Cụ",
  "cháu nội": "Cháu nội",
  "cháu ngoại": "Cháu ngoại",
  "chắt": "Chắt",
  "chị em bạn dâu": "Chị em bạn dâu",
  "anh em cọc chèo": "Anh em cọc chèo",
  "bạn của con": "Bạn của con",
};

/** Preferred display order for select A options (relation of A to Ego). */
const A_ORDER: readonly string[] = [
  "bản thân", "bố", "mẹ", "anh trai", "chị gái", "em trai", "em gái",
  "chú", "bác", "cậu", "cô", "dì", "chồng", "vợ", "con trai", "con gái", "anh/em họ",
];

/** Preferred display order for select B options (relation of B to A). */
const B_ORDER: readonly string[] = [
  "bố", "mẹ", "ông nội", "bà nội", "ông ngoại", "bà ngoại", "ông cố", "cụ",
  "anh trai", "chị gái", "em trai", "em gái", "chồng", "vợ",
  "con trai", "con gái", "cháu nội", "cháu ngoại", "chắt",
  "chị em bạn dâu", "anh em cọc chèo", "bạn của con",
];

function labelFor(value: string): string {
  return VALUE_LABELS[value] ?? value;
}

function orderedOptions(values: readonly string[], order: readonly string[]): string[] {
  const unique = Array.from(new Set(values));
  const rank = new Map(order.map((v, i) => [v, i]));
  return unique
    .filter((v) => rank.has(v))
    .sort((x, y) => (rank.get(x) ?? 0) - (rank.get(y) ?? 0));
}

/** Lowercase + strip Vietnamese diacritics for forgiving search. */
function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export default function KinshipLookup() {
  const t = useTranslations("kinship");

  const [region, setRegion] = useState<Region>("bac");
  const [relationA, setRelationA] = useState<string>("bản thân");
  const [relationB, setRelationB] = useState<string>("bố");
  const [query, setQuery] = useState("");

  const aOptions = useMemo(
    () => orderedOptions(KINSHIP_TERMS.map((e) => e.a), A_ORDER),
    [],
  );
  const bOptions = useMemo(
    () => orderedOptions(KINSHIP_TERMS.map((e) => e.b), B_ORDER),
    [],
  );

  const matched =
    KINSHIP_TERMS.find((e) => e.a === relationA && e.b === relationB) ?? null;
  const resultTerm = matched ? matched[region] : null;

  const filtered = useMemo(() => {
    const q = normalizeText(query.trim());
    if (!q) return KINSHIP_TERMS;
    return KINSHIP_TERMS.filter(
      (e) =>
        normalizeText(e.relation).includes(q) ||
        normalizeText(e.bac).includes(q) ||
        normalizeText(e.trung).includes(q) ||
        normalizeText(e.nam).includes(q),
    );
  }, [query]);

  const regionCellClass = (r: Region) =>
    r === region
      ? "bg-teal-50/80 dark:bg-teal-900/20 font-semibold text-teal-800 dark:text-teal-200"
      : "text-stone-600 dark:text-stone-400";

  return (
    <div className="space-y-6">
      {/* Region segmented control */}
      <div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
          {t("region")}
        </p>
        <div
          role="tablist"
          aria-label={t("region")}
          className="grid grid-cols-3 gap-1 rounded-xl border border-stone-200 bg-stone-100 p-1 dark:border-stone-700 dark:bg-stone-900"
        >
          {REGIONS.map((r) => {
            const active = region === r;
            return (
              <button
                key={r}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setRegion(r)}
                className={`rounded-lg px-3 py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 ${active
                  ? "bg-white text-teal-700 shadow-sm dark:bg-stone-700 dark:text-teal-300"
                  : "text-stone-500 hover:text-stone-700 dark:text-stone-400 dark:hover:text-stone-200"
                }`}
              >
                {t(REGION_LABEL_KEY[r])}
              </button>
            );
          })}
        </div>
      </div>

      {/* Lookup */}
      <div className="rounded-2xl border border-amber-200/80 bg-gradient-to-br from-amber-50/70 to-orange-50/40 p-4 dark:border-amber-800/60 dark:from-amber-900/10 dark:to-stone-800/40 sm:p-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="kinship-relation-a"
              className="mb-1.5 block text-xs font-semibold text-stone-600 dark:text-stone-300"
            >
              {t("selectA")}
            </label>
            <select
              id="kinship-relation-a"
              value={relationA}
              onChange={(e) => setRelationA(e.target.value)}
              className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm text-stone-800 shadow-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500 dark:border-stone-600 dark:bg-stone-800 dark:text-stone-100"
            >
              {aOptions.map((v) => (
                <option key={v} value={v}>
                  {labelFor(v)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              htmlFor="kinship-relation-b"
              className="mb-1.5 block text-xs font-semibold text-stone-600 dark:text-stone-300"
            >
              {t("selectB")}
            </label>
            <select
              id="kinship-relation-b"
              value={relationB}
              onChange={(e) => setRelationB(e.target.value)}
              className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm text-stone-800 shadow-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500 dark:border-stone-600 dark:bg-stone-800 dark:text-stone-100"
            >
              {bOptions.map((v) => (
                <option key={v} value={v}>
                  {labelFor(v)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Result */}
        <div className="mt-4 rounded-xl border border-amber-200 bg-white/70 p-4 dark:border-amber-800/70 dark:bg-stone-900/50 sm:p-5">
          <div className="mb-1 flex items-center gap-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
              {t("result")}
            </p>
            {matched && (
              <span className="rounded-full bg-teal-100 px-2 py-0.5 text-xs font-semibold text-teal-700 dark:bg-teal-900/40 dark:text-teal-300">
                {t(REGION_LABEL_KEY[region])}
              </span>
            )}
          </div>
          {matched && resultTerm ? (
            <>
              <p className="font-serif text-3xl font-bold text-amber-800 dark:text-amber-200">
                {resultTerm}
              </p>
              <p className="mt-1.5 text-xs text-stone-500 dark:text-stone-400">
                {labelFor(relationA)} → {labelFor(relationB)}
                <span className="mx-1.5 text-stone-300 dark:text-stone-600">•</span>
                {matched.relation}
              </p>
            </>
          ) : (
            <p className="text-sm text-stone-500 dark:text-stone-400">{t("empty")}</p>
          )}
        </div>
      </div>

      {/* Reference table */}
      <div>
        <div className="relative mb-3">
          <MagnifyingGlass
            weight="duotone"
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-stone-500 dark:text-stone-400"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("searchPlaceholder")}
            aria-label={t("searchPlaceholder")}
            className="w-full rounded-xl border border-stone-200 bg-white py-2 pl-9 pr-3 text-sm text-stone-800 shadow-sm placeholder:text-stone-400 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500 dark:border-stone-600 dark:bg-stone-800 dark:text-stone-100"
          />
        </div>

        <div className="overflow-x-auto rounded-2xl border border-stone-200 shadow-sm dark:border-stone-700">
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr className="bg-stone-50 text-left dark:bg-stone-900">
                <th className="px-4 py-3 font-semibold text-stone-600 dark:text-stone-300">
                  {t("selectA")}
                </th>
                {REGIONS.map((r) => (
                  <th
                    key={r}
                    className={`px-4 py-3 font-semibold ${regionCellClass(r)}`}
                  >
                    {t(REGION_LABEL_KEY[r])}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 && (
                <tr>
                  <td
                    colSpan={4}
                    className="px-4 py-10 text-center text-sm text-stone-500 dark:text-stone-400"
                  >
                    {t("empty")}
                  </td>
                </tr>
              )}
              {filtered.map((e) => (
                <tr
                  key={e.id}
                  className="border-t border-stone-100 transition-colors hover:bg-amber-50/50 dark:border-stone-800 dark:hover:bg-stone-800/60"
                >
                  <td className="px-4 py-2.5 text-stone-700 dark:text-stone-300">
                    {e.relation}
                  </td>
                  {REGIONS.map((r) => (
                    <td key={r} className={`px-4 py-2.5 ${regionCellClass(r)}`}>
                      {e[r]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
