import { CHILD_TYPES, MARRIAGE_TYPES } from "@/lib/kinship/links";
import type { Person, Relationship } from "@/types";
import { getZodiacAnimal, getZodiacSign } from "@/utils/dateHelpers";

/** The numbers of a family, or of the part of it in `scopePersons`. Generations come from `withGenerations`. */
export function familyStats(persons: Person[], scopePersons: Person[], relationships: Relationship[], branches: { id: string; name: string }[]) {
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

  // First-born of the family; the rank of those who married in belongs to another
  const firstBorn = scopePersons.filter((p) => p.birth_order === 1 && !p.is_in_law).length;

  // Married / unmarried (based on marriage relationships)
  const marriedIds = new Set<string>();
  const spouseCountMap = new Map<string, number>();
  const inScope = new Set(scopePersons.map((p) => p.id));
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
  const personNameMap = new Map(persons.map((p) => [p.id, p.full_name]));
  relationships
    .filter((r) => r.type === "marriage" || r.type === "spouse")
    .forEach((r) => {
      if (!inScope.has(r.person_a) && !inScope.has(r.person_b)) return;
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
  const polygamyCount = Array.from(spouseCountMap).filter(([id, c]) => c >= 2 && inScope.has(id)).length;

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

  const generationCount = generationBreakdown.length;

  // Everybody with an ancestor in the family counts to the line of the first of
  // them. Who married in belongs to no line here.
  const parentOf = new Map<string, string>();
  const byId = new Map(persons.map((p) => [p.id, p]));
  for (const { type, person_a, person_b } of relationships) {
    if (!CHILD_TYPES.includes(type) || !byId.has(person_a)) continue;
    // The father's line, where both parents are known.
    if (!parentOf.has(person_b) || byId.get(person_a)!.gender === "male") parentOf.set(person_b, person_a);
  }
  const spouseOf = new Map<string, string>();
  for (const { type, person_a, person_b } of relationships) {
    if (!MARRIAGE_TYPES.includes(type)) continue;
    spouseOf.set(person_a, person_b);
    spouseOf.set(person_b, person_a);
  }
  const firstOf = (id: string) => {
    const seen = new Set<string>();
    let at = id;
    while (!seen.has(at)) {
      seen.add(at);
      // Children of a son-in-law belong to the family through their mother.
      const next = parentOf.get(at) ?? (at !== id && byId.get(at)?.is_in_law ? spouseOf.get(at) : undefined);
      if (!next || !byId.has(next)) break;
      at = next;
    }
    return at;
  };
  const lineageMap = new Map<string, number>();
  scopePersons.forEach((p) => {
    const root = firstOf(p.id);
    lineageMap.set(root, (lineageMap.get(root) ?? 0) + 1);
  });
  const bloodLineGroups = Array.from(lineageMap.entries())
    .filter(([, count]) => count > 1)
    .sort(([, a], [, b]) => b - a)
    .map(([rootId, count]) => ({ rootId, rootName: byId.get(rootId)?.full_name ?? "", count }));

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

  // Without a day of death there is no anniversary to remember them on.
  const missingDeathDay = scopePersons.filter(
    (p) => p.is_deceased && !(p.death_day && p.death_month) && !(p.lunar_death_day && p.lunar_death_month),
  );

  // Age stats: oldest living, youngest, average lifespan
  const livingWithBirth = scopePersons.filter((p) => !p.is_deceased && p.birth_year);
  const oldestLiving = livingWithBirth.length > 0
    ? livingWithBirth.reduce((prev, curr) => (curr.birth_year! < prev.birth_year! ? curr : prev))
    : null;

  const youngestPerson = livingWithBirth.length > 0
    ? livingWithBirth.reduce((prev, curr) => (curr.birth_year! > prev.birth_year! ? curr : prev))
    : null;

  const deceasedWithBothYears = scopePersons.filter(
    (p) => p.is_deceased && p.birth_year && p.death_year && p.death_year >= p.birth_year,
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
    missingDeathDay,
    membersByYear,
    membersByDecade,
    bloodLineGroups,
  };
}
