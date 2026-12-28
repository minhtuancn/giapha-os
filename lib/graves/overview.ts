import { CHILD_TYPES, MARRIAGE_TYPES } from "@/lib/kinship/links";
import { computeEventsAsync } from "@/utils/eventHelpers";
import { isForTwo, tombStyle, type TombStyle } from "./tomb";

/** A grave is visited at least once a year, usually around Thanh Minh or Tết. */
export const CARE_INTERVAL_DAYS = 365;
/** Incense keeps burning in the cemetery for a day after it was lit. */
const INCENSE_HOURS = 24;

const DAY = 86_400_000;
const CARE_EVENTS = new Set(["cleaning", "grave_renovation", "grave_construction", "burial", "exhumation", "urn_placement"]);

type ComputablePerson = Parameters<typeof computeEventsAsync>[0][number];

export interface OverviewPerson extends ComputablePerson {
  gender: string | null;
  generation: number | null;
  avatar_url: string | null;
}

export interface OverviewGrave {
  id: string;
  person_id: string;
  grave_status: string;
  burial_type: string | null;
  cemetery_name: string | null;
  cemetery_address: string | null;
  gps_lat: number | null;
  gps_lng: number | null;
  epitaph: string | null;
  headstone_text: string | null;
  caretaker_person_id: string | null;
  is_prepared: boolean | null;
  public_memorial: boolean;
  tomb_style?: string | null;
  partner_person_id?: string | null;
}

interface OverviewLink {
  type: string;
  person_a: string;
  person_b: string;
}

export interface GraveSummary {
  id: string;
  personId: string;
  name: string;
  gender: string | null;
  generation: number | null;
  avatarUrl: string | null;
  birthYear: number | null;
  deathYear: number | null;
  status: string;
  cemetery: string | null;
  address: string | null;
  lat: number | null;
  lng: number | null;
  inscription: string | null;
  /** Built in advance for someone who is still alive. */
  prepared: boolean;
  style: TombStyle;
  /** Somebody picked the style; otherwise it follows from the status. */
  styleChosen: boolean;
  /** Who rests beside, in a tomb for two. */
  partner: {
    personId: string;
    name: string;
    birthYear: number | null;
    deathYear: number | null;
    /** Still alive: the place is kept for them. */
    prepared: boolean;
    anniversary: string | null;
  } | null;
  /** Place in the family from the eldest line to the youngest; a couple stands together. */
  order: number;
  /** The line below the first ancestor with several children; -1 above it or unknown. */
  line: number;
  publicMemorial: boolean;
  caretaker: { id: string; name: string } | null;
  /** ISO day of the last visit or work on the grave. */
  lastCare: string | null;
  careDue: boolean;
  anniversary: { date: string; label: string; daysUntil: number } | null;
  tributes: number;
  incenseBurning: boolean;
}

export interface GravesOverview {
  graves: GraveSummary[];
  /** Members who have died and whose grave is not recorded yet. */
  withoutGrave: Array<{ id: string; name: string; deathYear: number | null }>;
  /** Living members without a grave built in advance. */
  living: Array<{ id: string; name: string }>;
}

export function isoDay(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Whole days from one local day to another. */
export function daysBetween(from: Date, to: Date): number {
  const day = (date: Date) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  return (day(to) - day(from)) / DAY;
}

/** Walks down the family, eldest child first, and says who comes when and in which line. */
export function familyOrder(
  persons: Array<{ id: string; birth_year: number | null; gender?: string | null }>,
  links: OverviewLink[],
): Map<string, { order: number; line: number }> {
  const people = new Map(persons.map((person) => [person.id, person]));
  const children = new Map<string, string[]>();
  const spouses = new Map<string, string[]>();
  const withParents = new Set<string>();
  const add = (map: Map<string, string[]>, from: string, to: string) => map.set(from, [...(map.get(from) ?? []), to]);
  for (const { type, person_a, person_b } of links) {
    if (!people.has(person_a) || !people.has(person_b)) continue;
    if (CHILD_TYPES.includes(type)) {
      add(children, person_a, person_b);
      withParents.add(person_b);
    } else if (MARRIAGE_TYPES.includes(type)) {
      add(spouses, person_a, person_b);
      add(spouses, person_b, person_a);
    }
  }
  const byAge = (a: string, b: string) => (people.get(a)?.birth_year ?? 9999) - (people.get(b)?.birth_year ?? 9999);
  const reach = (id: string) => {
    const seen = new Set([id]);
    for (const current of seen) for (const child of children.get(current) ?? []) seen.add(child);
    return seen.size;
  };

  const places = new Map<string, { order: number; line: number }>();
  let lines = 0;
  const visit = (id: string, line: number) => {
    if (places.has(id)) return;
    const couple = [id, ...(spouses.get(id) ?? [])].filter((member) => !places.has(member));
    for (const member of couple) places.set(member, { order: places.size, line });
    const below = [...new Set(couple.flatMap((member) => children.get(member) ?? []))].sort(byAge);
    for (const child of below) visit(child, line < 0 && below.length > 1 ? lines++ : line);
  };
  const tops = persons.filter(({ id }) => !withParents.has(id)).map(({ id }) => ({ id, size: reach(id) }));
  tops.sort((a, b) => b.size - a.size || byAge(a.id, b.id));
  for (const { id } of tops) visit(id, -1);
  for (const { id } of persons) visit(id, -1);
  return places;
}

/** Joins graves with members, their care, tributes and coming death anniversaries. */
export async function buildGravesOverview(
  input: {
    persons: OverviewPerson[];
    graves: OverviewGrave[];
    events: Array<{ grave_id: string; event_type: string; event_date: string | Date | null }>;
    tributes: Array<{ grave_id: string; created_at: string | Date }>;
    /** Who is whose child and spouse, to put families together. */
    links?: OverviewLink[];
  },
  now = new Date(),
): Promise<GravesOverview> {
  const people = new Map(input.persons.map((person) => [person.id, person]));
  const anniversaries = new Map(
    (await computeEventsAsync(input.persons.filter((person) => person.is_deceased)))
      .filter((event) => event.type === "death_anniversary")
      .map((event) => [event.personId, event]),
  );

  const lastCare = new Map<string, string>();
  for (const event of input.events) {
    if (!event.event_date || !CARE_EVENTS.has(event.event_type)) continue;
    const day = event.event_date instanceof Date ? event.event_date.toISOString().slice(0, 10) : event.event_date.slice(0, 10);
    if (day > (lastCare.get(event.grave_id) ?? "")) lastCare.set(event.grave_id, day);
  }

  const tributes = new Map<string, { count: number; latest: number }>();
  for (const { grave_id, created_at } of input.tributes) {
    const known = tributes.get(grave_id) ?? { count: 0, latest: 0 };
    tributes.set(grave_id, {
      count: known.count + 1,
      latest: Math.max(known.latest, new Date(created_at).getTime()),
    });
  }

  const places = familyOrder(input.persons, input.links ?? []);
  const careLimit = isoDay(new Date(now.getTime() - CARE_INTERVAL_DAYS * DAY));
  const graves = input.graves.flatMap((grave): GraveSummary[] => {
    const person = people.get(grave.person_id);
    if (!person) return [];
    const caretaker = grave.caretaker_person_id ? people.get(grave.caretaker_person_id) : undefined;
    const care = lastCare.get(grave.id) ?? null;
    const anniversary = anniversaries.get(person.id);
    const tribute = tributes.get(grave.id);
    const style = tombStyle(grave.tomb_style, grave.grave_status);
    const partner = isForTwo(style) && grave.partner_person_id ? people.get(grave.partner_person_id) : undefined;
    return [
      {
        id: grave.id,
        personId: person.id,
        name: person.full_name,
        gender: person.gender,
        generation: person.generation,
        avatarUrl: person.avatar_url,
        birthYear: person.birth_year,
        deathYear: person.death_year,
        status: grave.grave_status,
        cemetery: grave.cemetery_name?.trim() || null,
        address: grave.cemetery_address?.trim() || null,
        lat: grave.gps_lat,
        lng: grave.gps_lng,
        inscription: grave.headstone_text || grave.epitaph || null,
        prepared: Boolean(grave.is_prepared) && !person.is_deceased,
        style,
        styleChosen: style === grave.tomb_style,
        partner: partner
          ? {
              personId: partner.id,
              name: partner.full_name,
              birthYear: partner.birth_year,
              deathYear: partner.death_year,
              prepared: !partner.is_deceased,
              anniversary: anniversaries.get(partner.id)?.eventDateLabel ?? null,
            }
          : null,
        ...(places.get(person.id) ?? { order: 0, line: -1 }),
        publicMemorial: grave.public_memorial,
        caretaker: caretaker ? { id: caretaker.id, name: caretaker.full_name } : null,
        lastCare: care,
        careDue: grave.grave_status !== "no_grave" && (!care || care < careLimit),
        anniversary: anniversary
          ? {
              date: isoDay(anniversary.nextOccurrence),
              label: anniversary.eventDateLabel,
              daysUntil: anniversary.daysUntil,
            }
          : null,
        tributes: tribute?.count ?? 0,
        incenseBurning: Boolean(tribute && now.getTime() - tribute.latest < INCENSE_HOURS * 3_600_000),
      },
    ];
  });

  graves.sort(
    (a, b) =>
      (a.generation ?? 99) - (b.generation ?? 99) ||
      (a.birthYear ?? 9999) - (b.birthYear ?? 9999) ||
      a.name.localeCompare(b.name, "vi"),
  );

  const recorded = new Set(input.graves.map((grave) => grave.person_id));
  const withoutGrave = input.persons
    .filter((person) => person.is_deceased && !recorded.has(person.id))
    .map((person) => ({ id: person.id, name: person.full_name, deathYear: person.death_year }));

  const living = input.persons
    .filter((person) => !person.is_deceased && !recorded.has(person.id))
    .map((person) => ({ id: person.id, name: person.full_name }))
    .sort((a, b) => a.name.localeCompare(b.name, "vi"));

  return { graves, withoutGrave, living };
}

/** The graves of one cemetery stand together; those without a cemetery come last. */
export function groupByCemetery(graves: GraveSummary[]): Array<{ cemetery: string | null; graves: GraveSummary[] }> {
  const groups = new Map<string | null, GraveSummary[]>();
  for (const grave of graves) groups.set(grave.cemetery, [...(groups.get(grave.cemetery) ?? []), grave]);
  return [...groups]
    .map(([cemetery, list]) => ({ cemetery, graves: list }))
    .sort((a, b) => Number(a.cemetery === null) - Number(b.cemetery === null) || b.graves.length - a.graves.length);
}
