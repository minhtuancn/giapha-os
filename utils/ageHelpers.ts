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

interface AgeInput {
  birth_year?: number | null;
  death_year?: number | null;
  is_deceased?: boolean;
}

export function formatAgeCard(person: AgeInput): string {
  const { birth_year, death_year, is_deceased } = person;
  if (!birth_year) return "Chưa rõ";
  if (is_deceased && death_year) {
    const tuoiMu = calcTuoiMu(birth_year, death_year);
    const soNam = calcSoNamMat(death_year);
    return `${birth_year}-${death_year} · HT ${tuoiMu} tuổi · ${soNam} năm`;
  }
  if (is_deceased && !death_year) return `${birth_year} · Đã mất`;
  const tuoi = calcTuoiHienTai(birth_year);
  return `${birth_year} · ${tuoi} tuổi`;
}

export function formatAgeDetail(person: AgeInput) {
  const { birth_year = null, death_year = null, is_deceased } = person;
  if (is_deceased && birth_year && death_year) {
    return {
      huongTho: `${calcTuoiMu(birth_year, death_year)} tuổi`,
      soNamMat: `${calcSoNamMat(death_year)} năm`,
      tuoiHienTai: undefined,
      birthYear: birth_year,
      deathYear: death_year,
    };
  }
  return {
    huongTho: undefined,
    soNamMat: undefined,
    tuoiHienTai: birth_year ? `${calcTuoiHienTai(birth_year)} tuổi` : undefined,
    birthYear: birth_year,
    deathYear: death_year,
  };
}
