import "server-only";
import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/db/prisma-client";
import { middleOf, provinceAt } from "@/lib/places/cemeteries";
import { provinceOf } from "@/lib/places/vietnam";

/** Visits at one place, without saying whose grave or family it is. */
export interface PlaceVisits {
  cemeteryAddress: string | null;
  graveAddress: string | null;
  lat: number | null;
  lng: number | null;
  total: number;
  /** In the last 30 days. */
  recent: number;
}

export interface ProvinceVisits {
  name: string;
  /** The middle of the province, never that of a cemetery. */
  lat: number;
  lng: number;
  total: number;
  recent: number;
}
export interface CountryVisits {
  total: number;
  recent: number;
  /** Visits whose province cannot be told. */
  unknown: number;
  /** The most visited first. */
  provinces: ProvinceVisits[];
}

/** Adds up visits by province; nothing finer leaves this function. */
export function byProvince(places: PlaceVisits[]): CountryVisits {
  const provinces = new Map<string, ProvinceVisits>();
  const sum = { total: 0, recent: 0, unknown: 0 };
  for (const { cemeteryAddress, graveAddress, lat, lng, total, recent } of places) {
    sum.total += total;
    sum.recent += recent;
    const name =
      provinceOf(cemeteryAddress ?? "") ?? provinceOf(graveAddress ?? "") ?? (lat != null && lng != null ? provinceAt({ lat, lng }) : null);
    const middle = name && middleOf(name);
    if (!name || !middle) {
      sum.unknown += total;
      continue;
    }
    const before = provinces.get(name) ?? { name, ...middle, total: 0, recent: 0 };
    provinces.set(name, { ...before, total: before.total + total, recent: before.recent + recent });
  }
  return { ...sum, provinces: [...provinces.values()].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, "vi")) };
}

/** For everybody signed in. Kept for some minutes, so nobody can watch a single visit arrive. */
export const loadCountryVisits = unstable_cache(
  async (): Promise<CountryVisits> =>
    byProvince(
      await prisma.$queryRaw<PlaceVisits[]>`
        SELECT c.address AS "cemeteryAddress", g.cemetery_address AS "graveAddress",
               COALESCE(g.gps_lat, c.gps_lat) AS lat, COALESCE(g.gps_lng, c.gps_lng) AS lng,
               COUNT(*)::int AS total,
               (COUNT(*) FILTER (WHERE t.created_at > now() - interval '30 days'))::int AS recent
        FROM grave_tributes t
        JOIN grave_records g ON g.id = t.grave_id
        JOIN families f ON f.id = g.family_id AND f.deleted_at IS NULL AND NOT f.is_demo AND NOT f.is_template
        LEFT JOIN cemeteries c ON c.id = g.cemetery_id
        GROUP BY 1, 2, 3, 4`,
    ),
  ["country-visits"],
  { revalidate: 300 },
);
