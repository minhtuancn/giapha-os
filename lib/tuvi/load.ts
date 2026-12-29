import { getActiveFamilyDb } from "@/utils/auth/family-access";
import type { Birth } from "./tuoi";

export interface BirthPerson extends Birth {
  id: string;
  name: string;
  deceased: boolean;
  birthHour: number | null;
}

/** The members of the family being viewed, with what is known of their birth. */
export async function loadBirths(): Promise<BirthPerson[]> {
  const { data } = await (await getActiveFamilyDb())
    .from("persons")
    .select("id, full_name, gender, is_deceased, birth_year, birth_month, birth_day, birth_hour, lunar_birth_year")
    .order("full_name")
    .execute();
  return (data ?? []).map((row) => ({
    id: row.id,
    name: row.full_name,
    deceased: row.is_deceased,
    gender: row.gender,
    birthYear: row.birth_year,
    birthMonth: row.birth_month,
    birthDay: row.birth_day,
    birthHour: row.birth_hour,
    lunarYear: row.lunar_birth_year,
  }));
}
