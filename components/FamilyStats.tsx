"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useMemo, useState } from "react";
import SearchSelect from "@/components/SearchSelect";
import { Bars, Columns } from "@/components/stats/Chart";
import Insight from "@/components/stats/Insight";
import Notable from "@/components/stats/Notable";
import PeopleList from "@/components/stats/PeopleList";
import { lineOf } from "@/lib/branches/summary";
import { chartsOf } from "@/lib/stats/charts";
import { findingsOf } from "@/lib/stats/checks";
import { factsOf } from "@/lib/stats/insight";
import { familyStats } from "@/lib/stats/family";
import { withGenerations } from "@/lib/tree/generations";
import type { Person, Relationship } from "@/types";

interface FamilyStatsProps {
  persons: Person[];
  relationships: Relationship[];
  branches?: { id: string; name: string }[];
}

const RELIGIONS: Record<string, string> = { buddhist: "religionBuddhist", catholic: "religionCatholic", protestant: "religionProtestant", islam: "religionIslam", none: "religionNone", other: "religionOther" };
const COUPLES_SHOWN = 18;

export default function FamilyStats({ persons: members, relationships, branches = [] }: FamilyStatsProps) {
  const t = useTranslations("stats");
  const persons = useMemo(() => withGenerations(members, relationships), [members, relationships]);
  const [branch, setBranch] = useState("");
  const [root, setRoot] = useState("");
  const [allCouples, setAllCouples] = useState(false);
  const year = new Date().getFullYear();

  const roots = useMemo(
    () => [...persons]
      .sort((a, b) => (a.generation ?? 99) - (b.generation ?? 99) || (a.birth_year ?? 9999) - (b.birth_year ?? 9999) || a.full_name.localeCompare(b.full_name, "vi"))
      .map((person) => ({ value: person.id, label: person.birth_year ? `${person.full_name} (${person.birth_year})` : person.full_name, hint: person.generation ? t("generation", { gen: person.generation }) : undefined })),
    [persons, t],
  );
  const people = useMemo(() => {
    const line = root ? lineOf(root, relationships) : null;
    return persons.filter((person) => (!branch || person.branch_id === branch) && (!line || line.has(person.id)));
  }, [persons, relationships, branch, root]);
  const stats = useMemo(() => familyStats(persons, people, relationships, branches), [persons, people, relationships, branches]);
  const charts = useMemo(() => chartsOf(people, relationships, year), [people, relationships, year]);
  const facts = useMemo(() => factsOf(stats, charts, findingsOf(people, relationships, year), year), [stats, charts, people, relationships, year]);

  const share = (count: number) => (stats.total ? t("share", { percent: Math.round((count / stats.total) * 100) }) : "");
  const tiles = [
    { label: t("totalMembers"), value: stats.total, note: t("genders", { men: stats.male, women: stats.female }) },
    { label: t("totalGenerations"), value: stats.generationCount },
    { label: t("living"), value: stats.total - stats.deceased, note: share(stats.total - stats.deceased) },
    { label: t("coupleCount"), value: stats.coupleCount },
    { label: t("inLaws"), value: stats.daughtersInLaw + stats.sonsInLaw, note: t("inLawsNote", { wives: stats.daughtersInLaw, husbands: stats.sonsInLaw }) },
    ...(charts.averageAge === null ? [] : [{ label: t("averageAge"), value: charts.averageAge, note: t("averageAgeNote") }]),
    ...(stats.averageLifespan === null ? [] : [{ label: t("averageLifespan"), value: Math.round(stats.averageLifespan), note: t("averageLifespanNote") }]),
    ...(stats.oldestLiving ? [{ label: t("oldestLiving"), value: t("age", { age: year - stats.oldestLiving.birth_year! }), note: stats.oldestLiving.full_name }] : []),
  ];

  const genders = [t("male"), t("female"), t("genderUnknown")];
  const generation = (label: string) => t("generation", { gen: label });
  const ages = charts.ages.some(({ values }) => values.some(Boolean));
  const memorials = charts.memorialMonths.some(Boolean);
  const byGeneration = (rows: Array<{ generation: number; average: number; people: number }>) =>
    rows.map((row) => ({ label: t("generation", { gen: row.generation }), count: row.average, hint: t("countedFrom", { count: row.people }) }));

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <span className="mb-1 block text-base font-semibold text-stone-800 dark:text-stone-100">{t("rootScope")}</span>
          <SearchSelect label={t("rootScope")} value={root} onChange={setRoot} empty={t("allRoots")} options={roots} className="input-base min-h-11 w-full text-base" />
        </div>
        {branches.length > 0 && (
          <div>
            <span className="mb-1 block text-base font-semibold text-stone-800 dark:text-stone-100">{t("branches")}</span>
            <SearchSelect label={t("branches")} value={branch} onChange={setBranch} empty={t("allBranches")} options={branches.map(({ id, name }) => ({ value: id, label: name }))} className="input-base min-h-11 w-full text-base" />
          </div>
        )}
      </div>

      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map(({ label, value, note }) => (
          <div key={label} className="card-base p-4">
            <dt className="text-base text-stone-700 dark:text-stone-200">{label}</dt>
            <dd>
              <span className="block text-3xl font-bold text-stone-900 dark:text-stone-100">{value}</span>
              {note && <span className="block break-words text-sm text-stone-600 dark:text-stone-300">{note}</span>}
            </dd>
          </div>
        ))}
      </dl>

      <Insight facts={facts} />

      <Notable people={people} relationships={relationships} />

      <div className="grid gap-4 lg:grid-cols-2">
        {charts.generations.length > 0 && (
          <Columns title={t("generationDistribution")} note={t("generationNote")} axis={t("generations")} series={genders} stacked hint={generation} columns={charts.generations.map((one) => ({ label: String(one.generation), values: one.values }))} />
        )}
        {ages && <Columns title={t("ageDistributionLiving")} note={t("ageDistributionNote")} axis={t("ageAxis")} series={genders} stacked hint={(label) => t("age", { age: label })} columns={charts.ages} />}
        {charts.decades.length > 1 && (
          <Columns title={t("bornAndDied")} note={charts.earlierIncluded ? t("earlierIncluded", { decade: charts.decades[0].label }) : t("bornAndDiedNote")} axis={t("decade")} series={[t("born"), t("died")]} hint={(label) => t("decadeOf", { decade: label })} columns={charts.decades} />
        )}
        {memorials && <Columns title={t("memorialMonths")} note={t("memorialMonthsNote")} axis={t("lunarMonth")} series={[t("memorials")]} hint={(label) => t("lunarMonthOf", { month: label })} columns={charts.memorialMonths.map((count, index) => ({ label: String(index + 1), values: [count] }))} />}
        {charts.lifespans.length > 1 && <Bars title={t("lifespans")} note={t("averageLifespanNote")} axis={t("generations")} measure={t("years")} rows={byGeneration(charts.lifespans)} />}
        {charts.childrenPerParent.length > 1 && <Bars title={t("childrenPerParent")} note={t("childrenPerParentNote")} axis={t("generations")} measure={t("children")} rows={byGeneration(charts.childrenPerParent)} />}
        {charts.names.length > 2 && <Bars title={t("commonNames")} axis={t("name")} measure={t("person")} rows={charts.names} />}
        {stats.branchBreakdown.length > 1 && <Bars title={t("branchDistribution")} note={t("branchNote")} axis={t("branches")} measure={t("person")} rows={stats.branchBreakdown.map(({ name, count }) => ({ label: name, count }))} />}
        {stats.religionBreakdown.length > 1 && <Bars title={t("religionDistribution")} axis={t("religionDistribution")} measure={t("person")} rows={stats.religionBreakdown.map(({ key, count }) => ({ label: RELIGIONS[key] ? t(RELIGIONS[key]) : key, count }))} />}
        {stats.zodiacAnimalBreakdown.length > 1 && <Bars title={t("chineseZodiacDistribution")} axis={t("chineseZodiacDistribution")} measure={t("person")} rows={stats.zodiacAnimalBreakdown.map(({ key, count }) => ({ label: key, count }))} />}
      </div>

      <div className="space-y-4">
        <PeopleList title={t("isolatedMembers")} note={t("isolatedMembersNote")} people={stats.isolatedPersons} />
        <PeopleList title={t("missingBirthYear")} note={t("missingBirthYearNote")} people={stats.missingBirthYear} />
        <PeopleList title={t("missingDeathDay")} note={t("missingDeathDayNote")} people={stats.missingDeathDay} />
        <PeopleList title={t("unmarriedAdults")} note={t("unmarriedAdultsNote")} people={stats.unmarriedAdults} />
        <PeopleList title={t("livingAlone")} note={t("livingAloneNote")} people={stats.lonelyOver40} />
        {stats.coupleList.length > 0 && (
          <details className="card-base p-4 sm:p-5">
            <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-3 font-serif text-lg font-bold text-stone-900 dark:text-stone-100">
              {t("couplesList")}
              <span className="rounded-full bg-stone-100 px-2.5 py-1 font-sans text-sm font-semibold text-stone-800 dark:bg-stone-700 dark:text-stone-100">{stats.coupleCount}</span>
            </summary>
            <ul className="mt-2 grid gap-x-6 sm:grid-cols-2">
              {(allCouples ? stats.coupleList : stats.coupleList.slice(0, COUPLES_SHOWN)).map((couple) => (
                <li key={couple.id} className="border-t border-stone-100 dark:border-stone-700">
                  <Link href={`/dashboard/couples/${couple.personAId}_${couple.personBId}`} className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 py-2 text-base text-stone-800 hover:text-teal-700 hover:underline dark:text-stone-100 dark:hover:text-teal-300">
                    <span>{couple.personAName} &amp; {couple.personBName}</span>
                    {couple.marriageYear && <span className="text-sm text-stone-600 dark:text-stone-300">{t("weddingYear")} {couple.marriageYear}</span>}
                  </Link>
                </li>
              ))}
            </ul>
            {!allCouples && stats.coupleList.length > COUPLES_SHOWN && <button type="button" onClick={() => setAllCouples(true)} className="btn mt-3 min-h-11">{t("showAll", { count: stats.coupleList.length })}</button>}
          </details>
        )}
      </div>
    </div>
  );
}
