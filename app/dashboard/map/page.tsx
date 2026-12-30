import { getTranslations } from "next-intl/server";
import Link from "next/link";
import MapViewWrapper, { type BirthPlace } from "@/components/MapViewWrapper";
import PageFrame, { PageSection } from "@/components/PageFrame";
import { whereabouts } from "@/lib/places/cemeteries";
import type { Person } from "@/types";
import { getActiveFamilyDb } from "@/utils/auth/family-access";

type Shown = Pick<Person, "id" | "full_name" | "birth_year" | "place_of_birth">;

/** Where the people of the family were born, by commune: addresses are looked up here, not asked of a map service. */
export default async function MapPage() {
  const [db, t] = await Promise.all([getActiveFamilyDb(), getTranslations("map")]);
  const { data } = await db.from("persons").select("id, full_name, birth_year, place_of_birth").order("birth_year", { ascending: true }).execute();
  const places = new Map<string, BirthPlace>();
  const unknown: Shown[] = [];
  const missing: Shown[] = [];
  for (const person of (data ?? []) as Shown[]) {
    const address = person.place_of_birth?.trim();
    if (!address) {
      missing.push(person);
      continue;
    }
    const at = whereabouts(address);
    if (!at) {
      unknown.push(person);
      continue;
    }
    // Two spellings of one commune are one place.
    const key = `${at.lat},${at.lng}`;
    const place = places.get(key) ?? { place: address, at: [at.lat, at.lng], people: [] };
    place.people.push({ id: person.id, name: person.full_name, year: person.birth_year });
    places.set(key, place);
  }
  const found = [...places.values()].sort((a, b) => b.people.length - a.people.length);

  const list = (people: Shown[], detail: (person: Shown) => string | null) => (
    <ul className="max-h-96 divide-y divide-stone-200 overflow-y-auto dark:divide-stone-700">
      {people.map((person) => (
        <li key={person.id}>
          <Link href={`/dashboard/members/${person.id}`} className="flex min-h-11 flex-wrap items-center gap-x-3 py-1 text-base hover:underline">
            <span className="font-semibold text-stone-900 dark:text-stone-100">{person.full_name}</span>
            <span className="text-stone-600 dark:text-stone-300">{detail(person)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
  return (
    <PageFrame title={t("title")} description={t("description")}>
      <div className="h-[60dvh] min-h-96 overflow-hidden rounded-3xl border border-stone-200 dark:border-stone-700">
        <MapViewWrapper places={found} />
      </div>
      {unknown.length > 0 && (
        <PageSection title={t("unknownPlace", { count: unknown.length })} description={t("unknownPlaceHint")}>
          {list(unknown, (person) => person.place_of_birth)}
        </PageSection>
      )}
      {missing.length > 0 && <PageSection title={t("withoutLocation", { count: missing.length })}>{list(missing, (person) => (person.birth_year ? t("birthYear", { year: person.birth_year }) : null))}</PageSection>}
    </PageFrame>
  );
}
