export function calcTuoiMu(birthYear: number | null | undefined, deathYear: number | null | undefined): number | null {
  if (birthYear == null || deathYear == null) return null;
  return deathYear - birthYear + 1;
}

export function calcTuoiHienTai(birthYear: number | null | undefined): number | null {
  if (birthYear == null) return null;
  return new Date().getFullYear() - birthYear + 1;
}

export function calcSoNamMat(deathYear: number | null | undefined): number | null {
  if (deathYear == null) return null;
  return new Date().getFullYear() - deathYear;
}

/** Nobody is said to be older: more likely the death was never recorded. */
const OLDEST = 105;

interface AgeInput {
  birth_year?: number | null;
  death_year?: number | null;
  is_deceased?: boolean;
}

/** Translator for the `age` messages. */
type AgeText = (key: string, values?: Record<string, number>) => string;

export function formatAgeCard(person: AgeInput, t: AgeText): string {
  const { birth_year, death_year, is_deceased } = person;
  if (!birth_year) return t("unknown");
  if (is_deceased && death_year) {
    const age = t("livedTo", { age: calcTuoiMu(birth_year, death_year) ?? 0 });
    return `${birth_year}-${death_year} · ${age} · ${t("years", { count: calcSoNamMat(death_year) ?? 0 })}`;
  }
  if (is_deceased) return `${birth_year} · ${t("deceased")}`;
  const age = calcTuoiHienTai(birth_year) ?? 0;
  return `${birth_year} · ${age > OLDEST ? t("noDeathYear") : t("age", { age })}`;
}

export function formatAgeDetail(person: AgeInput, t: AgeText) {
  const { birth_year = null, death_year = null, is_deceased } = person;
  const dead = is_deceased && birth_year && death_year;
  return {
    huongTho: dead ? t("age", { age: calcTuoiMu(birth_year, death_year) ?? 0 }) : undefined,
    soNamMat: dead ? t("years", { count: calcSoNamMat(death_year) ?? 0 }) : undefined,
    tuoiHienTai: !is_deceased && birth_year && (calcTuoiHienTai(birth_year) ?? 0) <= OLDEST ? t("age", { age: calcTuoiHienTai(birth_year) ?? 0 }) : undefined,
    birthYear: birth_year,
    deathYear: death_year,
  };
}
