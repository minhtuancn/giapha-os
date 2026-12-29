"use client";

import { Person, Relationship } from "@/types";
import { motion } from "framer-motion";
import { Crown, FlowerTulip, Heart, User, GenderMale, FlowerLotus, UsersThree, GenderFemale, HandHeart, ChartBar, GitBranch, Clock, Baby, Timer, Warning, HandsPraying, StarFour, YinYang } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { getZodiacSign, getZodiacAnimal } from "@/utils/dateHelpers";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

interface BranchInfo {
  id: string;
  name: string;
}

interface FamilyStatsProps {
  persons: Person[];
  relationships: Relationship[];
  branches?: BranchInfo[];
}

interface StatCardProps {
  label: string;
  value: number;
  total: number;
  icon: React.ReactNode;
  color: string;
  delay?: number;
}

function StatCard({
  label,
  value,
  total,
  icon,
  color,
  delay = 0,
}: StatCardProps) {
  const pct = total > 0 ? Math.round((value / total) * 100) : 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay }}
      className="bg-white/80 dark:bg-stone-800/80 border border-stone-200/60 dark:border-stone-700/60 rounded-2xl p-5 shadow-sm hover:shadow-md transition-all group relative overflow-hidden"
    >
      {/* Background glow */}
      <div
        className={`absolute -top-6 -right-6 size-24 rounded-full blur-2xl opacity-20 group-hover:opacity-30 transition-opacity ${color}`}
      />

      <div className="flex items-start justify-between mb-3 relative z-10">
        <div className="relative overflow-hidden rounded-xl p-2.5">
          <span className={`absolute inset-0 opacity-15 ${color}`} />
          <span className="relative block">{icon}</span>
        </div>
        <span className="text-xs font-semibold text-stone-500 dark:text-stone-400 bg-stone-100 dark:bg-stone-700 px-2 py-1 rounded-full">
          {pct}%
        </span>
      </div>

      <p className="text-3xl font-bold text-stone-800 dark:text-stone-100 relative z-10">{value}</p>
      <p className="text-sm font-medium text-stone-500 mt-0.5 relative z-10 dark:text-stone-400">
        {label}
      </p>

      {/* Progress bar */}
      <div className="mt-3 h-1.5 bg-stone-100 dark:bg-stone-700 rounded-full overflow-hidden relative z-10">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.7, delay: delay + 0.2, ease: "easeOut" }}
          className={`h-full rounded-full ${color}`}
        />
      </div>
    </motion.div>
  );
}

// Generation breakdown row
function GenerationRow({
  genLabel,
  count,
  max,
  delay,
}: {
  genLabel: string;
  count: number;
  max: number;
  delay: number;
}) {
  const pct = max > 0 ? (count / max) * 100 : 0;
  return (
    <div className="flex items-center gap-3">
      <span className="text-xs font-bold text-stone-500 w-14 shrink-0 dark:text-stone-400">
        {genLabel}
      </span>
      <div className="flex-1 h-2 bg-stone-100 dark:bg-stone-700 rounded-full overflow-hidden">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.6, delay, ease: "easeOut" }}
          className="h-full bg-amber-400 rounded-full"
        />
      </div>
      <span className="text-sm font-bold text-stone-700 dark:text-stone-200 w-8 text-right shrink-0">
        {count}
      </span>
    </div>
  );
}

export default function FamilyStats({
  persons,
  relationships,
  branches = [],
}: FamilyStatsProps) {
  const ts = useTranslations("stats");
  const [yearMode, setYearMode] = useState<"year" | "decade">("year");
  const [selectedBranch, setSelectedBranch] = useState<string>("all");
  const [selectedRoot, setSelectedRoot] = useState<string>("all");
  const [activeTab, setActiveTab] = useState<"overview" | "analysis">("overview");

  // Parent → children edges (biological/adopted/parent_child) used to scope
  // stats to a selected root ancestor and to order people by generation.
  const parentChildren = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const rel of relationships) {
      if (
        (rel.type === "biological_child" || rel.type === "adopted_child" || rel.type === "parent_child") &&
        rel.person_a &&
        rel.person_b
      ) {
        const arr = map.get(rel.person_a) ?? [];
        arr.push(rel.person_b);
        map.set(rel.person_a, arr);
      }
    }
    return map;
  }, [relationships]);

  // Generation depth per person (BFS from the roots) — used to sort the
  // root-person picker by đời and to present members in generation order.
  const personGenDepth = useMemo(() => {
    const depth = new Map<string, number>();
    const personIds = new Set(persons.map((p) => p.id));
    const hasParent = new Set(
      relationships
        .filter(
          (r) =>
            r.type === "biological_child" || r.type === "adopted_child" || r.type === "parent_child",
        )
        .map((r) => r.person_b),
    );
    const roots = persons.filter((p) => !hasParent.has(p.id)).map((p) => p.id);
    const stack: Array<[string, number]> = roots.map((id) => [id, 1]);
    while (stack.length > 0) {
      const [id, d] = stack.pop()!;
      if (!personIds.has(id)) continue;
      if ((depth.get(id) ?? 0) >= d) continue;
      depth.set(id, d);
      for (const child of parentChildren.get(id) ?? []) {
        if (personIds.has(child)) stack.push([child, d + 1]);
      }
    }
    return depth;
  }, [persons, relationships, parentChildren]);

  // Persons sorted by generation (đời) then birth year for the picker.
  const rootOptions = useMemo(() => {
    return [...persons]
      .map((p) => ({ ...p, depth: personGenDepth.get(p.id) ?? 0 }))
      .sort(
        (a, b) =>
          a.depth - b.depth ||
          (a.birth_year ?? 9999) - (b.birth_year ?? 9999) ||
          a.full_name.localeCompare(b.full_name),
      );
  }, [persons, personGenDepth]);

  // Descendant ids of the selected root (BFS) — null when "all".
  const rootSubtreeIds = useMemo(() => {
    if (selectedRoot === "all") return null;
    const ids = new Set<string>();
    const stack = [selectedRoot];
    while (stack.length > 0) {
      const id = stack.pop()!;
      if (ids.has(id)) continue;
      ids.add(id);
      for (const child of parentChildren.get(id) ?? []) stack.push(child);
    }
    return ids;
  }, [selectedRoot, parentChildren]);

  const scopePersons = useMemo(() => {
    let list = selectedBranch === "all" ? persons : persons.filter((p) => p.branch_id === selectedBranch);
    if (rootSubtreeIds) list = list.filter((p) => rootSubtreeIds.has(p.id));
    return list;
  }, [persons, selectedBranch, rootSubtreeIds]);

  const stats = useMemo(() => {
    const total = scopePersons.length;
    const now = new Date().getFullYear();

    // Gender
    const male = scopePersons.filter((p) => p.gender === "male").length;
    const female = scopePersons.filter((p) => p.gender === "female").length;

    // In-laws
    const daughtersInLaw = scopePersons.filter(
      (p) => p.is_in_law && p.gender === "female",
    ).length;
    const sonsInLaw = scopePersons.filter(
      (p) => p.is_in_law && p.gender === "male",
    ).length;

    // Deceased
    const deceased = scopePersons.filter((p) => p.is_deceased).length;

    // First-born (con trưởng)
    const firstBorn = scopePersons.filter((p) => p.birth_order === 1).length;

    // Married / unmarried (based on marriage relationships)
    const marriedIds = new Set<string>();
    const spouseCountMap = new Map<string, number>();
    relationships
      .filter((r) => r.type === "marriage" || r.type === "spouse")
      .forEach((r) => {
        marriedIds.add(r.person_a);
        marriedIds.add(r.person_b);
        spouseCountMap.set(r.person_a, (spouseCountMap.get(r.person_a) ?? 0) + 1);
        spouseCountMap.set(r.person_b, (spouseCountMap.get(r.person_b) ?? 0) + 1);
      });
    const married = scopePersons.filter((p) => marriedIds.has(p.id)).length;
    const unmarried = total - married;

    // Couples: distinct marriage pairs with full info (names, wedding year,
    // marriage order). Each pair counted once; tái giá counts separately.
    const coupleSet = new Set<string>();
    const coupleList: Array<{
      id: string;
      personAId: string;
      personBId: string;
      personAName: string;
      personBName: string;
      marriageYear: number | null;
      marriageOrder: number | null;
    }> = [];
    const personNameMap = new Map(scopePersons.map((p) => [p.id, p.full_name]));
    relationships
      .filter((r) => r.type === "marriage" || r.type === "spouse")
      .forEach((r) => {
        const key = [r.person_a, r.person_b].sort().join("|");
        if (coupleSet.has(key)) return;
        coupleSet.add(key);
        coupleList.push({
          id: r.id || key,
          personAId: r.person_a,
          personBId: r.person_b,
          personAName: personNameMap.get(r.person_a) ?? "?",
          personBName: personNameMap.get(r.person_b) ?? "?",
          marriageYear: r.marriage_start_year ?? null,
          marriageOrder: r.marriage_order ?? null,
        });
      });
    const coupleCount = coupleSet.size;

    // Unmarried adults — living people in family-building age (18–49) who
    // never had a spouse relationship (chưa xây dựng gia đình).
    const nowYear = new Date().getFullYear();
    const ageOf = (p: { birth_year?: number | null }) =>
      p.birth_year ? nowYear - p.birth_year : null;
    const unmarriedAdults = scopePersons.filter((p) => {
      const a = ageOf(p);
      return (
        !marriedIds.has(p.id) &&
        !p.is_deceased &&
        a !== null &&
        a >= 18 &&
        a <= 49
      );
    });

    // Lonely people (cô đơn): living, over 40, never married and childless.
    const parentPersonIds = new Set(
      relationships
        .filter(
          (r) =>
            r.type === "biological_child" || r.type === "adopted_child" || r.type === "parent_child",
        )
        .map((r) => r.person_a),
    );
    const lonelyOver40 = scopePersons.filter((p) => {
      const a = ageOf(p);
      return (
        !p.is_deceased &&
        a !== null &&
        a > 40 &&
        !marriedIds.has(p.id) &&
        !parentPersonIds.has(p.id)
      );
    });

    // Chi tiết độ tuổi (chỉ tính người còn sống): trẻ em, thiếu niên, thanh
    // niên, người trong độ tuổi xây dựng gia đình chưa lập gia đình, người cao tuổi.
    const children0_10 = scopePersons.filter((p) => { const a = ageOf(p); return !p.is_deceased && a !== null && a >= 0 && a <= 10; }).length;
    const teens11_17 = scopePersons.filter((p) => { const a = ageOf(p); return !p.is_deceased && a !== null && a >= 11 && a <= 17; }).length;
    const youth18_30 = scopePersons.filter((p) => { const a = ageOf(p); return !p.is_deceased && a !== null && a >= 18 && a <= 30; }).length;
    // 18–49 chưa lập gia đình (độ tuổi xây dựng gia đình nhưng chưa cưới)
    const unmarried18_30 = scopePersons.filter(
      (p) => { const a = ageOf(p); return !p.is_deceased && a !== null && a >= 18 && a <= 30 && !marriedIds.has(p.id); },
    ).length;
    const unmarried31_40 = scopePersons.filter(
      (p) => { const a = ageOf(p); return !p.is_deceased && a !== null && a >= 31 && a <= 40 && !marriedIds.has(p.id); },
    ).length;
    const elderlyOver70 = scopePersons.filter((p) => { const a = ageOf(p); return !p.is_deceased && a !== null && a > 70; }).length;

    // Polygamy: people with 2+ spouses
    const polygamyCount = Array.from(spouseCountMap.values()).filter((c) => c >= 2).length;

    // Generation breakdown (from the explicit generation field when present)
    const genMap = new Map<number, number>();
    scopePersons.forEach((p) => {
      if (p.generation != null) {
        genMap.set(p.generation, (genMap.get(p.generation) ?? 0) + 1);
      }
    });
    const generationBreakdown = Array.from(genMap.entries())
      .sort(([a], [b]) => a - b)
      .map(([gen, count]) => ({ gen, count }));

    // Accurate generation count derived from the actual tree (BFS from the
    // roots down the parent-child edges), so "bao nhiêu đời" is correct even
    // when members lack an explicit generation field.
    const personIds = new Set(scopePersons.map((p) => p.id));
    const childrenOf = new Map<string, string[]>();
    for (const rel of relationships) {
      if (
        (rel.type === "biological_child" || rel.type === "adopted_child" || rel.type === "parent_child") &&
        rel.person_a &&
        rel.person_b
      ) {
        const arr = childrenOf.get(rel.person_a) ?? [];
        arr.push(rel.person_b);
        childrenOf.set(rel.person_a, arr);
      }
    }
    const hasParentId = new Set(
      relationships
        .filter(
          (r) =>
            r.type === "biological_child" || r.type === "adopted_child" || r.type === "parent_child",
        )
        .map((r) => r.person_b),
    );
    const rootIds = scopePersons.filter((p) => !hasParentId.has(p.id)).map((p) => p.id);
    let generationCount = 0;
    if (rootIds.length > 0) {
      const depth = new Map<string, number>();
      const stack: Array<[string, number]> = rootIds.map((id) => [id, 1]);
      while (stack.length > 0) {
        const [id, d] = stack.pop()!;
        if (!personIds.has(id)) continue;
        if ((depth.get(id) ?? 0) >= d) continue;
        depth.set(id, d);
        generationCount = Math.max(generationCount, d);
        for (const child of childrenOf.get(id) ?? []) {
          if (personIds.has(child)) stack.push([child, d + 1]);
        }
      }
    }
    // Fallback: if no relationships exist, use distinct explicit generations.
    if (generationCount === 0 && generationBreakdown.length > 0) {
      generationCount = generationBreakdown.length;
    }

    // Blood-line groups: assign every person to their root ancestor (the
    // ancestor chain's topmost person), so we can report how many members
    // share the same lineage (cùng huyết thống).
    const ancestorsOf = new Map<string, string>();
    for (const rId of rootIds) ancestorsOf.set(rId, rId);
    const lineageQueue: Array<[string, string]> = rootIds.map((id) => [id, id]);
    while (lineageQueue.length > 0) {
      const [current, rootAncestor] = lineageQueue.shift()!;
      for (const child of childrenOf.get(current) ?? []) {
        if (!personIds.has(child)) continue;
        if (!ancestorsOf.has(child)) {
          ancestorsOf.set(child, rootAncestor);
          lineageQueue.push([child, rootAncestor]);
        }
      }
    }
    const lineageMap = new Map<string, number>();
    scopePersons.forEach((p) => {
      const root = ancestorsOf.get(p.id);
      if (root) lineageMap.set(root, (lineageMap.get(root) ?? 0) + 1);
    });
    const bloodLineGroups = Array.from(lineageMap.entries())
      .sort(([, a], [, b]) => b - a)
      .map(([rootId, count]) => {
        const rootPerson = scopePersons.find((p) => p.id === rootId);
        return {
          rootId,
          rootName: rootPerson?.full_name ?? "Không rõ",
          count,
        };
      });

    // Age bracket distribution (living scopePersons with birth_year)
    const ageBrackets = [
      { label: "< 18", min: 0, max: 17, count: 0, color: "bg-emerald-400" },
      { label: "18–30", min: 18, max: 30, count: 0, color: "bg-sky-400" },
      { label: "31–50", min: 31, max: 50, count: 0, color: "bg-violet-400" },
      { label: "51–70", min: 51, max: 70, count: 0, color: "bg-amber-400" },
      { label: "71–90", min: 71, max: 90, count: 0, color: "bg-rose-400" },
      { label: "> 90", min: 91, max: 999, count: 0, color: "bg-red-500" },
    ];
    scopePersons
      .filter((p) => !p.is_deceased && p.birth_year)
      .forEach((p) => {
        const age = now - p.birth_year!;
        const bracket = ageBrackets.find((b) => age >= b.min && age <= b.max);
        if (bracket) bracket.count++;
      });
    const maxAgeBracket = Math.max(...ageBrackets.map((b) => b.count), 1);

    // Religion breakdown
    const religionMap = new Map<string, number>();
    scopePersons.forEach((p) => {
      if (p.religion) {
        religionMap.set(p.religion, (religionMap.get(p.religion) ?? 0) + 1);
      }
    });
    const religionBreakdown = Array.from(religionMap.entries())
      .sort(([, a], [, b]) => b - a)
      .map(([key, count]) => ({ key, count }));

    // Branch breakdown
    const branchCountMap = new Map<string, number>();
    scopePersons.forEach((p) => {
      if (p.branch_id) {
        branchCountMap.set(p.branch_id, (branchCountMap.get(p.branch_id) ?? 0) + 1);
      }
    });
    const branchNameMap = new Map(branches.map((b) => [b.id, b.name]));
    const branchBreakdown = Array.from(branchCountMap.entries())
      .map(([id, count]) => ({ id, name: branchNameMap.get(id) ?? id, count }))
      .sort((a, b) => b.count - a.count);

    // Zodiac signs
    const zodiacCountMap = new Map<string, number>();
    scopePersons.forEach((p) => {
      const sign = getZodiacSign(p.birth_day, p.birth_month);
      if (sign) {
        zodiacCountMap.set(sign, (zodiacCountMap.get(sign) ?? 0) + 1);
      }
    });
    const zodiacBreakdown = Array.from(zodiacCountMap.entries())
      .sort(([, a], [, b]) => b - a)
      .map(([key, count]) => ({ key, count }));

    // Chinese zodiac animals
    const animalCountMap = new Map<string, number>();
    scopePersons.forEach((p) => {
      const animal = getZodiacAnimal(p.birth_year, p.birth_month, p.birth_day);
      if (animal) {
        animalCountMap.set(animal, (animalCountMap.get(animal) ?? 0) + 1);
      }
    });
    const zodiacAnimalBreakdown = Array.from(animalCountMap.entries())
      .sort(([, a], [, b]) => b - a)
      .map(([key, count]) => ({ key, count }));

    // Isolated scopePersons: no relationships at all (parent, child, spouse,
    // sibling...) — likely data-entry gaps the admin should fix. This answers
    // "ai đang nằm ngoài cây gia phả".
    const relatedIds = new Set<string>();
    relationships.forEach((r) => {
      relatedIds.add(r.person_a);
      relatedIds.add(r.person_b);
    });
    const isolatedPersons = scopePersons.filter((p) => !relatedIds.has(p.id));
    // Data-quality: members missing birth year (không có năm sinh)
    const missingBirthYear = scopePersons.filter(
      (p) => p.birth_year == null || p.birth_year === 0,
    );

    // Age stats: oldest living, youngest, average lifespan
    const livingWithBirth = scopePersons.filter((p) => !p.is_deceased && p.birth_year);
    const oldestLiving = livingWithBirth.length > 0
      ? livingWithBirth.reduce((prev, curr) => (curr.birth_year! < prev.birth_year! ? curr : prev))
      : null;

    const allWithBirth = scopePersons.filter((p) => p.birth_year);
    const youngestPerson = allWithBirth.length > 0
      ? allWithBirth.reduce((prev, curr) => (curr.birth_year! > prev.birth_year! ? curr : prev))
      : null;

    const deceasedWithBothYears = scopePersons.filter(
      (p) => p.is_deceased && p.birth_year && p.death_year,
    );
    let averageLifespan: number | null = null;
    if (deceasedWithBothYears.length > 0) {
      const totalLifespan = deceasedWithBothYears.reduce(
        (sum, p) => sum + (p.death_year! - p.birth_year!),
        0,
      );
      averageLifespan = Math.round((totalLifespan / deceasedWithBothYears.length) * 10) / 10;
    }

    // Member count by exact birth year (thống kê số thành viên qua từng năm)
    const yearMap = new Map<number, number>();
    scopePersons.forEach((p) => {
      if (p.birth_year != null && p.birth_year >= 1000) {
        yearMap.set(p.birth_year, (yearMap.get(p.birth_year) ?? 0) + 1);
      }
    });
    const membersByYear = Array.from(yearMap.entries())
      .sort(([a], [b]) => a - b)
      .map(([year, count]) => ({ year, count }));

    // Member count by birth decade (tổng hợp theo thập kỷ)
    const decadeMap = new Map<number, number>();
    scopePersons.forEach((p) => {
      if (p.birth_year != null && p.birth_year >= 1000) {
        const decade = Math.floor(p.birth_year / 10) * 10;
        decadeMap.set(decade, (decadeMap.get(decade) ?? 0) + 1);
      }
    });
    const membersByDecade = Array.from(decadeMap.entries())
      .sort(([a], [b]) => a - b)
      .map(([decade, count]) => ({ decade, count }));

    return {
      total,
      male,
      female,
      daughtersInLaw,
      sonsInLaw,
      deceased,
      firstBorn,
      married,
      unmarried,
      coupleCount,
      coupleList,
      unmarriedAdults,
      lonelyOver40,
      children0_10,
      teens11_17,
      youth18_30,
      unmarried18_30,
      unmarried31_40,
      elderlyOver70,
      polygamyCount,
      generationBreakdown,
      generationCount,
      ageBrackets,
      maxAgeBracket,
      religionBreakdown,
      branchBreakdown,
      zodiacBreakdown,
      zodiacAnimalBreakdown,
      oldestLiving,
      youngestPerson,
      averageLifespan,
      isolatedPersons,
      missingBirthYear,
      membersByYear,
      membersByDecade,
      bloodLineGroups,
    };
  }, [scopePersons, relationships, branches]);

  const religionLabelMap: Record<string, string> = {
    buddhist: ts("religionBuddhist"),
    catholic: ts("religionCatholic"),
    protestant: ts("religionProtestant"),
    islam: ts("religionIslam"),
    none: ts("religionNone"),
    other: ts("religionOther"),
  };

  const zodiacSigns: Record<string, string> = {
    "Bạch Dương": "♈\uFE0E",
    "Kim Ngưu": "♉\uFE0E",
    "Song Tử": "♊\uFE0E",
    "Cự Giải": "♋\uFE0E",
    "Sư Tử": "♌\uFE0E",
    "Xử Nữ": "♍\uFE0E",
    "Thiên Bình": "♎\uFE0E",
    "Thiên Yết": "♏\uFE0E",
    "Nhân Mã": "♐\uFE0E",
    "Ma Kết": "♑\uFE0E",
    "Bảo Bình": "♒\uFE0E",
    "Song Ngư": "♓\uFE0E",
  };

  const zodiacColors: Record<string, string> = {
    "Bạch Dương": "bg-red-400",
    "Kim Ngưu": "bg-emerald-400",
    "Song Tử": "bg-yellow-400",
    "Cự Giải": "bg-stone-400",
    "Sư Tử": "bg-amber-400",
    "Xử Nữ": "bg-brown-400",
    "Thiên Bình": "bg-pink-400",
    "Thiên Yết": "bg-rose-700",
    "Nhân Mã": "bg-violet-400",
    "Ma Kết": "bg-stone-600",
    "Bảo Bình": "bg-sky-400",
    "Song Ngư": "bg-indigo-300",
  };

  /** The earthly branches the animals stand for. */
  const animalSigns: Record<string, string> = {
    Tý: "子",
    Sửu: "丑",
    Dần: "寅",
    Mão: "卯",
    Thìn: "辰",
    Tỵ: "巳",
    Ngọ: "午",
    Mùi: "未",
    Thân: "申",
    Dậu: "酉",
    Tuất: "戌",
    Hợi: "亥",
  };

  const animalColors: Record<string, string> = {
    Tý: "bg-stone-400",
    Sửu: "bg-amber-700",
    Dần: "bg-orange-500",
    Mão: "bg-green-300",
    Thìn: "bg-yellow-500",
    Tỵ: "bg-emerald-600",
    Ngọ: "bg-red-500",
    Mùi: "bg-stone-300",
    Thân: "bg-amber-500",
    Dậu: "bg-rose-400",
    Tuất: "bg-teal-500",
    Hợi: "bg-pink-300",
  };

  const cards = [
    {
      label: ts("totalMembers"),
      value: stats.total,
      icon: <UsersThree weight="duotone" className="size-5 text-stone-600 dark:text-stone-300" />,
      color: "bg-stone-400",
    },
    {
      label: ts("male"),
      value: stats.male,
      icon: <GenderMale weight="duotone" className="size-5 text-teal-600 dark:text-teal-400" />,
      color: "bg-teal-400",
    },
    {
      label: ts("female"),
      value: stats.female,
      icon: <GenderFemale weight="duotone" className="size-5 text-pink-500" />,
      color: "bg-pink-400",
    },
    {
      label: ts("daughterInLaw"),
      value: stats.daughtersInLaw,
      icon: <FlowerTulip weight="duotone" className="size-5 text-rose-500" />,
      color: "bg-rose-400",
    },
    {
      label: ts("sonInLaw"),
      value: stats.sonsInLaw,
      icon: <UsersThree weight="duotone" className="size-5 text-teal-500" />,
      color: "bg-teal-400",
    },
    {
      label: ts("married"),
      value: stats.married,
      icon: <Heart weight="duotone" className="size-5 text-red-500" />,
      color: "bg-red-400",
    },
    {
      label: ts("unmarried"),
      value: stats.unmarried,
      icon: <User weight="duotone" className="size-5 text-stone-500 dark:text-stone-400" />,
      color: "bg-stone-300",
    },
    {
      label: ts("totalGenerations"),
      value: stats.generationCount,
      icon: <GitBranch weight="duotone" className="size-5 text-violet-500" />,
      color: "bg-violet-400",
    },
    {
      label: ts("deceased"),
      value: stats.deceased,
      icon: <FlowerLotus weight="duotone" className="size-5 text-stone-500 dark:text-stone-400" />,
      color: "bg-stone-400",
    },
    {
      label: ts("firstborn"),
      value: stats.firstBorn,
      icon: <Crown weight="duotone" className="size-5 text-amber-500" />,
      color: "bg-amber-400",
    },
    ...(stats.polygamyCount > 0 ? [{
      label: ts("polygamy"),
      value: stats.polygamyCount,
      icon: <HandHeart weight="duotone" className="size-5 text-teal-500" />,
      color: "bg-teal-400",
    }] : []),
  ];

  return (
    <div className="space-y-6">
      {/* Branch filter + view tabs */}
      <div className="rounded-2xl border border-stone-200/60 dark:border-stone-700/60 bg-white/80 dark:bg-stone-800/80 p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-widest text-stone-500 dark:text-stone-400">{ts("scope")}</span>
          <div className="flex flex-wrap gap-1.5">
            <button type="button" onClick={() => setSelectedBranch("all")} className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${selectedBranch === "all" ? "bg-teal-600 text-white" : "bg-stone-100 dark:bg-stone-700 text-stone-600 dark:text-stone-300 hover:bg-teal-50 dark:hover:bg-teal-900/30"}`}>{ts("allBranches")}</button>
            {branches.map((b) => (<button key={b.id} type="button" onClick={() => setSelectedBranch(b.id)} className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${selectedBranch === b.id ? "bg-teal-600 text-white" : "bg-stone-100 dark:bg-stone-700 text-stone-600 dark:text-stone-300 hover:bg-teal-50 dark:hover:bg-teal-900/30"}`}>{b.name}</button>))}
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-stone-100 dark:border-stone-700 pt-3">
          <span className="text-xs font-bold uppercase tracking-widest text-stone-500 dark:text-stone-400">{ts("rootScope")}</span>
          <select
            value={selectedRoot}
            onChange={(e) => setSelectedRoot(e.target.value)}
            className="max-w-full rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 text-sm font-medium text-stone-700 dark:text-stone-200 px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-teal-500/40"
          >
            <option value="all">{ts("allRoots")}</option>
            {rootOptions.map((p) => (
              <option key={p.id} value={p.id}>
                {ts("generation", { gen: p.depth || 1 })} · {p.full_name}
                {p.birth_year ? ` (${p.birth_year})` : ""}
              </option>
            ))}
          </select>
        </div>
        <div className="mt-3 flex gap-1 border-t border-stone-100 dark:border-stone-700 pt-3">
          <button type="button" onClick={() => setActiveTab("overview")} className={`px-4 py-1.5 rounded-lg text-sm font-semibold transition-colors ${activeTab === "overview" ? "bg-teal-50 text-teal-700 dark:bg-teal-900/30 dark:text-teal-300" : "text-stone-500 dark:text-stone-400 hover:text-teal-700 dark:hover:text-teal-300"}`}>{ts("tabOverview")}</button>
          <button type="button" onClick={() => setActiveTab("analysis")} className={`px-4 py-1.5 rounded-lg text-sm font-semibold transition-colors ${activeTab === "analysis" ? "bg-teal-50 text-teal-700 dark:bg-teal-900/30 dark:text-teal-300" : "text-stone-500 dark:text-stone-400 hover:text-teal-700 dark:hover:text-teal-300"}`}>{ts("tabAnalysis")}</button>
        </div>
      </div>

      {/* Overview tab */}
      <div className={activeTab === "overview" ? "space-y-6" : "hidden"}>

      {/* Stat Cards Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        {cards.map((card, i) => (
          <StatCard
            key={card.label}
            label={card.label}
            value={card.value}
            total={stats.total}
            icon={card.icon}
            color={card.color}
            delay={i * 0.06}
          />
        ))}
      </div>

      {/* Age Bracket Distribution */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.4 }}
        className="bg-white/80 dark:bg-stone-800/80 border border-stone-200/60 dark:border-stone-700/60 rounded-2xl p-6 shadow-sm"
      >
        <h2 className="text-base font-bold text-stone-700 dark:text-stone-200 mb-5 flex items-center gap-2">
          <ChartBar weight="duotone" className="size-4 text-sky-500" />
          {ts("ageDistributionLiving")}
        </h2>
        <div className="space-y-3">
          {stats.ageBrackets.map((bracket, i) => (
            <div key={bracket.label} className="flex items-center gap-3">
              <span className="text-xs text-stone-500 w-14 shrink-0 dark:text-stone-400">{bracket.label}</span>
              <div className="flex-1 bg-stone-100 dark:bg-stone-700 rounded-full h-5 overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${stats.maxAgeBracket > 0 ? (bracket.count / stats.maxAgeBracket) * 100 : 0}%` }}
                  transition={{ duration: 0.6, delay: 0.45 + i * 0.07 }}
                  className={`h-full ${bracket.color} rounded-full`}
                />
              </div>
              <span className="text-sm font-bold text-stone-700 dark:text-stone-200 w-8 text-right">{bracket.count}</span>
            </div>
          ))}
        </div>
        <p className="text-xs text-stone-500 dark:text-stone-400 mt-4 italic">* {ts("ageDistributionNote")}</p>
      </motion.div>

      {/* Generation Breakdown */}
      {stats.generationBreakdown.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.5 }}
          className="bg-white/80 dark:bg-stone-800/80 border border-stone-200/60 dark:border-stone-700/60 rounded-2xl p-6 shadow-sm"
        >
          <h2 className="text-base font-bold text-stone-700 dark:text-stone-200 mb-5 flex items-center gap-2">
            <Crown weight="duotone" className="size-4 text-amber-500" />
            {ts("generationDistribution")}
          </h2>
          <div className="space-y-3">
            {stats.generationBreakdown.map(({ gen, count }, i) => (
              <GenerationRow
                key={gen}
                genLabel={ts("generation", { gen })}
                count={count}
                max={stats.total}
                delay={0.55 + i * 0.07}
              />
            ))}
          </div>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-4 italic">
            * {ts("generationNote")}
          </p>
        </motion.div>
      )}

      {/* Gender ratio visual */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.65 }}
        className="bg-white/80 dark:bg-stone-800/80 border border-stone-200/60 dark:border-stone-700/60 rounded-2xl p-6 shadow-sm"
      >
        <h2 className="text-base font-bold text-stone-700 dark:text-stone-200 mb-5 flex items-center gap-2">
          <UsersThree weight="duotone" className="size-4 text-stone-500 dark:text-stone-400" />
          {ts("genderDistribution")}
        </h2>
        <div className="flex h-5 rounded-full overflow-hidden gap-px">
          {stats.total > 0 && (
            <>
              <motion.div
                initial={{ flex: 0 }}
                animate={{ flex: stats.male }}
                transition={{ duration: 0.7, delay: 0.7 }}
                className="bg-teal-400 flex items-center justify-center"
                title={`${ts("male")}: ${stats.male}`}
              />
              <motion.div
                initial={{ flex: 0 }}
                animate={{ flex: stats.female }}
                transition={{ duration: 0.7, delay: 0.7 }}
                className="bg-pink-400 flex items-center justify-center"
                title={`${ts("female")}: ${stats.female}`}
              />
            </>
          )}
        </div>
        <div className="flex gap-6 mt-3 text-sm">
          <span className="flex items-center gap-2 text-stone-600 dark:text-stone-300">
            <span className="size-3 rounded-full bg-teal-400 inline-block" />
            {ts("male")} — {stats.male} {ts("person")} (
            {stats.total > 0 ? Math.round((stats.male / stats.total) * 100) : 0}
            %)
          </span>
          <span className="flex items-center gap-2 text-stone-600 dark:text-stone-300">
            <span className="size-3 rounded-full bg-pink-400 inline-block" />
            {ts("female")} — {stats.female} {ts("person")} (
            {stats.total > 0
              ? Math.round((stats.female / stats.total) * 100)
              : 0}
            %)
          </span>
        </div>
      </motion.div>

      {/* Marital status breakdown */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.75 }}
        className="bg-white/80 dark:bg-stone-800/80 border border-stone-200/60 dark:border-stone-700/60 rounded-2xl p-6 shadow-sm"
      >
        <h2 className="text-base font-bold text-stone-700 dark:text-stone-200 mb-5 flex items-center gap-2">
          <Heart weight="duotone" className="size-4 text-red-400" />
          {ts("maritalDistribution")}
        </h2>
        <div className="flex h-5 rounded-full overflow-hidden gap-px mb-3">
          {stats.total > 0 && (
            <>
              <motion.div initial={{ flex: 0 }} animate={{ flex: stats.married }}
                transition={{ duration: 0.7, delay: 0.8 }}
                className="bg-red-400" title={`${ts("married")}: ${stats.married}`} />
              <motion.div initial={{ flex: 0 }} animate={{ flex: stats.unmarried }}
                transition={{ duration: 0.7, delay: 0.8 }}
                className="bg-stone-300" title={`${ts("unmarried")}: ${stats.unmarried}`} />
            </>
          )}
        </div>
        <div className="flex flex-wrap gap-4 text-sm">
          <span className="flex items-center gap-2 text-stone-600 dark:text-stone-300">
            <span className="size-3 rounded-full bg-red-400 inline-block" />
            {ts("married")} — {stats.married} ({stats.total > 0 ? Math.round(stats.married / stats.total * 100) : 0}%)
          </span>
          <span className="flex items-center gap-2 text-stone-600 dark:text-stone-300">
            <span className="size-3 rounded-full bg-stone-300 inline-block" />
            {ts("unmarried")} — {stats.unmarried} ({stats.total > 0 ? Math.round(stats.unmarried / stats.total * 100) : 0}%)
          </span>
          {stats.polygamyCount > 0 && (
            <span className="flex items-center gap-2 text-violet-600 font-medium dark:text-violet-400">
              <HandHeart weight="duotone" className="size-3.5" />
              {ts("polygamy")} — {stats.polygamyCount} {ts("person")}
            </span>
          )}
        </div>
      </motion.div>

      </div>

      {/* Analysis tab */}
      <div className={activeTab === "analysis" ? "space-y-6" : "hidden"}>

      {/* Religion breakdown */}
      {stats.religionBreakdown.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.85 }}
          className="bg-white/80 dark:bg-stone-800/80 border border-stone-200/60 dark:border-stone-700/60 rounded-2xl p-6 shadow-sm"
        >
          <h2 className="text-base font-bold text-stone-700 dark:text-stone-200 mb-5 flex items-center gap-2">
            <HandsPraying weight="duotone" className="size-5 text-teal-600 dark:text-teal-400" />
            {ts("religionDistribution")}
          </h2>
          <div className="space-y-3">
            {stats.religionBreakdown.map(({ key, count }, i) => (
              <div key={key} className="flex items-center gap-3">
                <span className="text-xs text-stone-500 w-32 shrink-0 truncate dark:text-stone-400">{religionLabelMap[key] ?? key}</span>
                <div className="flex-1 bg-stone-100 dark:bg-stone-700 rounded-full h-4 overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${(count / stats.total) * 100}%` }}
                    transition={{ duration: 0.6, delay: 0.9 + i * 0.06 }}
                    className="h-full bg-amber-400 rounded-full"
                  />
                </div>
                <span className="text-sm font-bold text-stone-700 dark:text-stone-200 w-8 text-right">{count}</span>
              </div>
            ))}
          </div>
        </motion.div>
      )}

      {/* Branch breakdown */}
      {stats.branchBreakdown.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.9 }}
          className="bg-white/80 dark:bg-stone-800/80 border border-stone-200/60 dark:border-stone-700/60 rounded-2xl p-6 shadow-sm"
        >
          <h2 className="text-base font-bold text-stone-700 dark:text-stone-200 mb-5 flex items-center gap-2">
            <GitBranch weight="duotone" className="size-4 text-teal-500" />
            {ts("branchDistribution")}
          </h2>
          <div className="space-y-3">
            {stats.branchBreakdown.map(({ id, name, count }, i) => (
              <div key={id} className="flex items-center gap-3">
                <span className="text-xs text-stone-500 w-32 shrink-0 truncate dark:text-stone-400" title={name}>{name}</span>
                <div className="flex-1 bg-stone-100 dark:bg-stone-700 rounded-full h-4 overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${stats.total > 0 ? (count / stats.total) * 100 : 0}%` }}
                    transition={{ duration: 0.6, delay: 0.95 + i * 0.06 }}
                    className="h-full bg-teal-400 rounded-full"
                  />
                </div>
                <span className="text-sm font-bold text-stone-700 dark:text-stone-200 w-8 text-right">{count}</span>
              </div>
            ))}
          </div>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-4 italic">
            * {ts("branchNote")}
          </p>
        </motion.div>
      )}

      {/* Zodiac signs */}
      {stats.zodiacBreakdown.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.95 }}
          className="bg-white/80 dark:bg-stone-800/80 border border-stone-200/60 dark:border-stone-700/60 rounded-2xl p-6 shadow-sm"
        >
          <h2 className="text-base font-bold text-stone-700 dark:text-stone-200 mb-5 flex items-center gap-2">
            <StarFour weight="duotone" className="size-5 text-teal-600 dark:text-teal-400" />
            {ts("zodiacDistribution")}
          </h2>
          <div className="space-y-3">
            {stats.zodiacBreakdown.map(({ key, count }, i) => (
              <div key={key} className="flex items-center gap-3">
                <span className="text-xs text-stone-500 w-36 shrink-0 truncate dark:text-stone-400">
                  <span className="mr-1 inline-flex size-5 items-center justify-center rounded-full bg-teal-50 font-bold text-teal-700 dark:bg-teal-900/40 dark:text-teal-300">{zodiacSigns[key] ?? ""}</span> {key}
                </span>
                <div className="flex-1 bg-stone-100 dark:bg-stone-700 rounded-full h-4 overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${(count / stats.total) * 100}%` }}
                    transition={{ duration: 0.6, delay: 1 + i * 0.06 }}
                    className={`h-full rounded-full ${zodiacColors[key] ?? "bg-stone-400"}`}
                  />
                </div>
                <span className="text-sm font-bold text-stone-700 dark:text-stone-200 w-8 text-right">{count}</span>
              </div>
            ))}
          </div>
        </motion.div>
      )}

      {/* Chinese zodiac */}
      {stats.zodiacAnimalBreakdown.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 1 }}
          className="bg-white/80 dark:bg-stone-800/80 border border-stone-200/60 dark:border-stone-700/60 rounded-2xl p-6 shadow-sm"
        >
          <h2 className="text-base font-bold text-stone-700 dark:text-stone-200 mb-5 flex items-center gap-2">
            <YinYang weight="duotone" className="size-5 text-teal-600 dark:text-teal-400" />
            {ts("chineseZodiacDistribution")}
          </h2>
          <div className="space-y-3">
            {stats.zodiacAnimalBreakdown.map(({ key, count }, i) => (
              <div key={key} className="flex items-center gap-3">
                <span className="text-xs text-stone-500 w-36 shrink-0 truncate dark:text-stone-400">
                  <span className="mr-1 inline-flex size-5 items-center justify-center rounded-full bg-teal-50 font-bold text-teal-700 dark:bg-teal-900/40 dark:text-teal-300">{animalSigns[key] ?? ""}</span> {key}
                </span>
                <div className="flex-1 bg-stone-100 dark:bg-stone-700 rounded-full h-4 overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${(count / stats.total) * 100}%` }}
                    transition={{ duration: 0.6, delay: 1.05 + i * 0.06 }}
                    className={`h-full rounded-full ${animalColors[key] ?? "bg-stone-400"}`}
                  />
                </div>
                <span className="text-sm font-bold text-stone-700 dark:text-stone-200 w-8 text-right">{count}</span>
              </div>
            ))}
          </div>
        </motion.div>
      )}

      {/* Age stats: oldest living, youngest, average lifespan */}
      {(stats.oldestLiving || stats.youngestPerson || stats.averageLifespan != null) && (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.95 }}
          className="bg-white/80 dark:bg-stone-800/80 border border-stone-200/60 dark:border-stone-700/60 rounded-2xl p-6 shadow-sm"
        >
          <h2 className="text-base font-bold text-stone-700 dark:text-stone-200 mb-5 flex items-center gap-2">
            <Clock weight="duotone" className="size-4 text-orange-500" />
            {ts("ageStats")}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {stats.oldestLiving && (
              <div className="bg-stone-50 dark:bg-stone-700/50 rounded-xl p-4">
                <div className="flex items-center gap-2 mb-2">
                  <Crown weight="duotone" className="size-4 text-amber-500" />
                  <span className="text-xs font-semibold text-stone-500 dark:text-stone-400 uppercase tracking-wide">
                    {ts("oldestLiving")}
                  </span>
                </div>
                <p className="text-lg font-bold text-stone-800 dark:text-stone-100 truncate" title={stats.oldestLiving.full_name}>
                  {stats.oldestLiving.full_name}
                </p>
                <p className="text-sm text-stone-500 dark:text-stone-400">
                  {ts("bornYear", { year: stats.oldestLiving.birth_year! })} — {new Date().getFullYear() - stats.oldestLiving.birth_year!} {ts("yearsOld")}
                </p>
              </div>
            )}
            {stats.youngestPerson && (
              <div className="bg-stone-50 dark:bg-stone-700/50 rounded-xl p-4">
                <div className="flex items-center gap-2 mb-2">
                  <Baby weight="duotone" className="size-4 text-emerald-500" />
                  <span className="text-xs font-semibold text-stone-500 dark:text-stone-400 uppercase tracking-wide">
                    {ts("youngestMember")}
                  </span>
                </div>
                <p className="text-lg font-bold text-stone-800 dark:text-stone-100 truncate" title={stats.youngestPerson.full_name}>
                  {stats.youngestPerson.full_name}
                </p>
                <p className="text-sm text-stone-500 dark:text-stone-400">
                  {ts("bornYear", { year: stats.youngestPerson.birth_year! })}
                </p>
              </div>
            )}
            {stats.averageLifespan != null && (
              <div className="bg-stone-50 dark:bg-stone-700/50 rounded-xl p-4">
                <div className="flex items-center gap-2 mb-2">
                  <Timer weight="duotone" className="size-4 text-violet-500" />
                  <span className="text-xs font-semibold text-stone-500 dark:text-stone-400 uppercase tracking-wide">
                    {ts("averageLifespan")}
                  </span>
                </div>
                <p className="text-2xl font-bold text-stone-800 dark:text-stone-100">
                  {stats.averageLifespan} <span className="text-sm font-medium text-stone-500 dark:text-stone-400">{ts("years")}</span>
                </p>
                <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
                  {ts("averageLifespanNote")}
                </p>
              </div>
            )}
          </div>
        </motion.div>
      )}

      {/* Isolated members — chưa có bất kỳ quan hệ nào (người ngoài cây) */}
      {stats.isolatedPersons.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 1.0 }}
          className="bg-white/80 dark:bg-stone-800/80 border border-amber-200/60 dark:border-amber-800/40 rounded-2xl p-6 shadow-sm"
        >
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-stone-700 dark:text-stone-200 flex items-center gap-2">
              <Warning weight="duotone" className="size-4 text-amber-500" />
              {ts("isolatedMembers")}
            </h2>
            <span className="text-xs font-bold text-amber-700 bg-amber-50 dark:bg-amber-900/40 border border-amber-200/60 dark:border-amber-700/50 rounded-full px-2.5 py-1 dark:text-amber-300">
              {stats.isolatedPersons.length}
            </span>
          </div>
          <p className="text-sm text-stone-500 dark:text-stone-400 mb-4">
            {ts("isolatedMembersNote")}
          </p>
          <div className="flex flex-wrap gap-2">
            {stats.isolatedPersons.map((p) => (
              <span
                key={p.id}
                title={p.full_name}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-stone-100/80 dark:bg-stone-700/50 border border-stone-200/60 dark:border-stone-600/50 text-sm font-medium text-stone-700 dark:text-stone-200"
              >
                <span
                  className={`size-2 rounded-full ${
                    p.gender === "male" ? "bg-emerald-400" : p.gender === "female" ? "bg-rose-400" : "bg-stone-400"
                  }`}
                />
                <span className="max-w-[140px] truncate">{p.full_name}</span>
                {p.birth_year && (
                  <span className="text-xs text-stone-500 dark:text-stone-400">{p.birth_year}</span>
                )}
              </span>
            ))}
          </div>
        </motion.div>
      )}

      {/* Data quality — members missing birth year (năm sinh chưa có) */}
      {stats.missingBirthYear.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 1.02 }}
          className="bg-white/80 dark:bg-stone-800/80 border border-amber-200/60 dark:border-amber-800/40 rounded-2xl p-6 shadow-sm"
        >
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-stone-700 dark:text-stone-200 flex items-center gap-2">
              <Warning weight="duotone" className="size-4 text-amber-500" />
              {ts("missingBirthYear")}
            </h2>
            <span className="text-xs font-bold text-amber-700 bg-amber-50 dark:bg-amber-900/40 border border-amber-200/60 dark:border-amber-700/50 rounded-full px-2.5 py-1 dark:text-amber-300">
              {stats.missingBirthYear.length}
            </span>
          </div>
          <p className="text-sm text-stone-500 dark:text-stone-400 mb-4">
            {ts("missingBirthYearNote")}
          </p>
          <div className="flex flex-wrap gap-2">
            {stats.missingBirthYear.slice(0, 30).map((p) => (
              <span
                key={p.id}
                title={p.full_name}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-stone-100/80 dark:bg-stone-700/50 border border-stone-200/60 dark:border-stone-600/50 text-sm font-medium text-stone-700 dark:text-stone-200"
              >
                <span
                  className={`size-2 rounded-full ${
                    p.gender === "male" ? "bg-emerald-400" : p.gender === "female" ? "bg-rose-400" : "bg-stone-400"
                  }`}
                />
                <span className="max-w-[140px] truncate">{p.full_name}</span>
              </span>
            ))}
            {stats.missingBirthYear.length > 30 && (
              <span className="text-xs text-stone-500 dark:text-stone-400 self-center">
                +{stats.missingBirthYear.length - 30}...
              </span>
            )}
          </div>
        </motion.div>
      )}

      {/* Couples + unmarried adults */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 1.05 }}
        className="bg-white/80 dark:bg-stone-800/80 border border-stone-200/60 dark:border-stone-700/60 rounded-2xl p-6 shadow-sm"
      >
        <h2 className="text-base font-bold text-stone-700 dark:text-stone-200 mb-4 flex items-center gap-2">
          <Heart weight="duotone" className="size-4 text-red-500" />
          {ts("familyStats")}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-red-50/60 dark:bg-red-900/20 rounded-xl p-4 border border-red-100 dark:border-red-800/40">
            <p className="text-xs font-semibold text-red-600 dark:text-red-400 uppercase tracking-wide mb-1">
              {ts("coupleCount")}
            </p>
            <p className="text-3xl font-bold text-red-700 dark:text-red-300">
              {stats.coupleCount}
            </p>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
              {ts("coupleCountNote")}
            </p>
          </div>
          <div className="bg-stone-50 dark:bg-stone-700/40 rounded-xl p-4 border border-stone-100 dark:border-stone-700">
            <p className="text-xs font-semibold text-stone-500 dark:text-stone-400 uppercase tracking-wide mb-1">
              {ts("unmarriedAdults")}
            </p>
            <p className="text-3xl font-bold text-stone-700 dark:text-stone-200">
              {stats.unmarriedAdults.length}
            </p>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
              {ts("unmarriedAdultsNote")}
            </p>
          </div>
          <div className="bg-violet-50/60 dark:bg-violet-900/20 rounded-xl p-4 border border-violet-100 dark:border-violet-800/40">
            <p className="text-xs font-semibold text-violet-600 dark:text-violet-400 uppercase tracking-wide mb-1">
              {ts("lonelyPeople")}
            </p>
            <p className="text-3xl font-bold text-violet-700 dark:text-violet-300">
              {stats.lonelyOver40.length}
            </p>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
              {ts("lonelyPeopleNote")}
            </p>
          </div>
        </div>
        {stats.unmarriedAdults.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {[...stats.unmarriedAdults].sort((a, b) => (personGenDepth.get(a.id) ?? 99) - (personGenDepth.get(b.id) ?? 99) || (a.birth_year ?? 9999) - (b.birth_year ?? 9999)).slice(0, 24).map((p) => (
              <span
                key={p.id}
                title={p.full_name}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-stone-100/80 dark:bg-stone-700/50 border border-stone-200/60 dark:border-stone-600/50 text-xs font-medium text-stone-600 dark:text-stone-300"
              >
                <span
                  className={`size-2 rounded-full ${
                    p.gender === "male" ? "bg-emerald-400" : p.gender === "female" ? "bg-rose-400" : "bg-stone-400"
                  }`}
                />
                <span className="max-w-[120px] truncate">{p.full_name}</span>
                {p.birth_year && <span className="text-stone-500 dark:text-stone-400">({p.birth_year})</span>}
              </span>
            ))}
            {stats.unmarriedAdults.length > 24 && (
              <span className="text-xs text-stone-500 dark:text-stone-400 self-center">
                +{stats.unmarriedAdults.length - 24}...
              </span>
            )}
          </div>
        )}
        {stats.lonelyOver40.length > 0 && (
          <div className="mt-4">
            <p className="text-xs font-semibold text-violet-600 dark:text-violet-400 uppercase tracking-wide mb-2">
              {ts("lonelyPeopleList")}
            </p>
            <div className="flex flex-wrap gap-2">
              {[...stats.lonelyOver40].sort((a, b) => (personGenDepth.get(a.id) ?? 99) - (personGenDepth.get(b.id) ?? 99) || (a.birth_year ?? 9999) - (b.birth_year ?? 9999)).slice(0, 24).map((p) => (
                <span
                  key={p.id}
                  title={p.full_name}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-violet-50/80 dark:bg-violet-900/30 border border-violet-200/60 dark:border-violet-700/50 text-xs font-medium text-violet-700 dark:text-violet-300"
                >
                  <span
                    className={`size-2 rounded-full ${
                      p.gender === "male" ? "bg-emerald-400" : p.gender === "female" ? "bg-rose-400" : "bg-stone-400"
                    }`}
                  />
                  <span className="max-w-[120px] truncate">{p.full_name}</span>
                  {p.birth_year && <span className="text-stone-500 dark:text-stone-400">({p.birth_year})</span>}
                </span>
              ))}
              {stats.lonelyOver40.length > 24 && (
                <span className="text-xs text-stone-500 dark:text-stone-400 self-center">
                  +{stats.lonelyOver40.length - 24}...
                </span>
              )}
            </div>
          </div>
        )}
      </motion.div>

      {/* Detailed age brackets + couples list */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 1.08 }}
        className="bg-white/80 dark:bg-stone-800/80 border border-stone-200/60 dark:border-stone-700/60 rounded-2xl p-6 shadow-sm"
      >
        <h2 className="text-base font-bold text-stone-700 dark:text-stone-200 mb-4 flex items-center gap-2">
          <ChartBar weight="duotone" className="size-4 text-violet-500" />
          {ts("ageDetail")}
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { label: ts("age0to10"), value: stats.children0_10, color: "bg-sky-400" },
            { label: ts("age11to17"), value: stats.teens11_17, color: "bg-emerald-400" },
            { label: ts("age18to30"), value: stats.youth18_30, color: "bg-teal-400" },
            { label: ts("single18to30"), value: stats.unmarried18_30, color: "bg-amber-400" },
            { label: ts("single31to40"), value: stats.unmarried31_40, color: "bg-orange-400" },
            { label: ts("elderly70"), value: stats.elderlyOver70, color: "bg-rose-400" },
          ].map((item, i) => (
            <div key={i} className="bg-stone-50 dark:bg-stone-700/40 rounded-xl p-3 text-center border border-stone-100 dark:border-stone-700">
              <span className={`inline-block w-8 h-1.5 rounded-full mb-2 ${item.color}`} />
              <p className="text-2xl font-bold text-stone-800 dark:text-stone-100">{item.value}</p>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-1 leading-tight">{item.label}</p>
            </div>
          ))}
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-3 italic">* {ts("ageDetailNote")}</p>
        </div>
      </motion.div>

      {/* Couples list — click mở trang thống kê nhánh của cặp đôi */}
      {stats.coupleList.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 1.12 }}
          className="bg-white/80 dark:bg-stone-800/80 border border-stone-200/60 dark:border-stone-700/60 rounded-2xl p-6 shadow-sm"
        >
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-stone-700 dark:text-stone-200 flex items-center gap-2">
              <Heart weight="duotone" className="size-4 text-red-500" />
              {ts("couplesList")}
            </h2>
            <span className="text-xs font-bold text-red-600 bg-red-50 dark:bg-red-900/40 border border-red-200/60 rounded-full px-2.5 py-1 dark:text-red-400 dark:border-red-800/60">
              {stats.coupleCount}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {stats.coupleList.slice(0, 18).map((c) => (
              <a
                key={c.id}
                href={`/dashboard/couples/${encodeURIComponent(c.personAId)}_${encodeURIComponent(c.personBId)}`}
                className="bg-stone-50 dark:bg-stone-700/40 rounded-xl p-4 border border-stone-100 dark:border-stone-700 hover:border-red-300 hover:shadow-md transition-all group dark:hover:border-red-800"
              >
                <div className="flex items-center gap-2">
                  <Heart weight="duotone" className="size-5 shrink-0 text-rose-500" />
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-stone-800 dark:text-stone-100 truncate">
                      {c.personAName} &amp; {c.personBName}
                    </p>
                    <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                      {c.marriageYear ? `${ts("weddingYear")}: ${c.marriageYear}` : ts("weddingUnknown")}
                    </p>
                  </div>
                </div>
                <p className="text-xs text-teal-600 dark:text-teal-400 mt-2 font-medium group-hover:translate-x-0.5 transition-transform">
                  {ts("viewCoupleTree")} →
                </p>
              </a>
            ))}
          </div>
          {stats.coupleList.length > 18 && (
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-3">+{stats.coupleList.length - 18} {ts("moreCouples")}</p>
          )}
        </motion.div>
      )}

      {/* Members by birth year/decade — thống kê số lượng thành viên qua các năm */}
      {(stats.membersByYear.length > 0 || stats.membersByDecade.length > 0) && (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 1.1 }}
          className="bg-white/80 dark:bg-stone-800/80 border border-stone-200/60 dark:border-stone-700/60 rounded-2xl p-6 shadow-sm"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h2 className="text-base font-bold text-stone-700 dark:text-stone-200 flex items-center gap-2">
              <ChartBar weight="duotone" className="size-4 text-teal-500" />
              {ts("membersByYear")}
            </h2>
            <div className="flex bg-stone-100 dark:bg-stone-700 rounded-full p-0.5 text-xs font-medium">
              <button
                onClick={() => setYearMode("year")}
                className={`px-3 py-1 rounded-full transition-colors ${yearMode === "year" ? "bg-white dark:bg-stone-800 text-teal-700 shadow-sm dark:text-teal-300" : "text-stone-500 dark:text-stone-400"}`}
              >
                {ts("byYear")}
              </button>
              <button
                onClick={() => setYearMode("decade")}
                className={`px-3 py-1 rounded-full transition-colors ${yearMode === "decade" ? "bg-white dark:bg-stone-800 text-teal-700 shadow-sm dark:text-teal-300" : "text-stone-500 dark:text-stone-400"}`}
              >
                {ts("byDecade")}
              </button>
            </div>
          </div>
          <div className="w-full h-56">
            <ResponsiveContainer width="100%" height="100%">
              {yearMode === "year" && stats.membersByYear.length > 0 ? (
                <BarChart data={stats.membersByYear} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" />
                  <XAxis dataKey="year" tick={{ fontSize: 10, fill: "#78716c" }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#78716c" }} />
                  <Tooltip formatter={(value) => [value, ts("memberCount")]} contentStyle={{ fontSize: 12 }} />
                  <Bar dataKey="count" fill="#0d9488" radius={[4, 4, 0, 0]} maxBarSize={24} />
                </BarChart>
              ) : stats.membersByDecade.length > 0 ? (
                <BarChart data={stats.membersByDecade} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" />
                  <XAxis
                    dataKey="decade"
                    tickFormatter={(v: number) => `${v}s`}
                    tick={{ fontSize: 11, fill: "#78716c" }}
                  />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#78716c" }} />
                  <Tooltip
                    formatter={(value) => [value, ts("memberCount")]}
                    labelFormatter={(label) => `${label}s`}
                    contentStyle={{ fontSize: 12 }}
                  />
                  <Bar dataKey="count" fill="#0d9488" radius={[4, 4, 0, 0]} maxBarSize={36} />
                </BarChart>
              ) : null}
            </ResponsiveContainer>
          </div>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-2">{ts("membersByYearNote")}</p>
        </motion.div>
      )}

      {/* Blood-line groups — số người cùng huyết thống (cùng tổ tiên) */}
      {stats.bloodLineGroups.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 1.15 }}
          className="bg-white/80 dark:bg-stone-800/80 border border-stone-200/60 dark:border-stone-700/60 rounded-2xl p-6 shadow-sm"
        >
          <h2 className="text-base font-bold text-stone-700 dark:text-stone-200 mb-4 flex items-center gap-2">
            <UsersThree weight="duotone" className="size-4 text-emerald-600 dark:text-emerald-400" />
            {ts("bloodLineGroups")}
          </h2>
          <div className="space-y-3">
            {stats.bloodLineGroups.map((g) => {
              const pct = stats.total > 0 ? Math.round((g.count / stats.total) * 100) : 0;
              return (
                <div key={g.rootId}>
                  <div className="flex items-center justify-between text-sm mb-1">
                    <span className="font-medium text-stone-700 dark:text-stone-200 truncate">
                      {g.rootName}
                    </span>
                    <span className="text-xs text-stone-500 dark:text-stone-400 shrink-0 ml-2">
                      {g.count} {ts("person")} · {pct}%
                    </span>
                  </div>
                  <div className="w-full bg-stone-100 dark:bg-stone-700 rounded-full h-2 overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${pct}%` }}
                      transition={{ duration: 0.6, delay: 1.2 }}
                      className="h-full rounded-full bg-emerald-500"
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-3">{ts("bloodLineGroupsNote")}</p>
        </motion.div>
      )}
      </div>
    </div>
  );
}
