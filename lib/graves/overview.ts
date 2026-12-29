import { CHILD_TYPES, MARRIAGE_TYPES } from "@/lib/kinship/links";
import { computeEventsAsync } from "@/utils/eventHelpers";
import { type AreaDesign, readDesign, readTombOptions } from "./design";
import { boundaryCenter, type Corner, type Plan, type Plot, readBoundary, readPlan } from "./plan";
import { carve, type Faith, isFaith, isForTwo, isRegion, isTombStyle, type Region, automaticStyle, type TombOptions, type TombStyle } from "./tomb";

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
  saint_name?: string | null;
  religion?: string | null;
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
  tomb_faith?: string | null;
  tomb_portrait?: boolean | null;
  tomb_options?: unknown;
  partner_person_id?: string | null;
  cemetery_id?: string | null;
  plot_row?: number | null;
  plot_column?: number | null;
}

export interface OverviewCemetery {
  id: string;
  name: string;
  address: string;
  gps_lat: number | null;
  gps_lng: number | null;
  manager_name: string;
  manager_phone: string;
  description: string;
  kind: string;
  region: string;
  area_m2: number | null;
  boundary: unknown;
  plot_rows: number | null;
  plot_columns: number | null;
  taken_plots: unknown;
  design?: unknown;
  site_id?: string | null;
}

export const CEMETERY_KINDS = ["family", "village", "public", "martyrs", "temple", "mausoleum", "unclaimed"] as const;
export type CemeteryKind = (typeof CEMETERY_KINDS)[number];

export interface CemeterySummary {
  id: string;
  name: string;
  address: string;
  lat: number | null;
  lng: number | null;
  managerName: string;
  managerPhone: string;
  description: string;
  kind: CemeteryKind;
  region: Region;
  area: number | null;
  boundary: Corner[];
  plan: Plan | null;
  design: AreaDesign;
  /** The shared cemetery it lies in, where its graves are public. */
  siteId: string | null;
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
  /** As carved, with the name of the saint. */
  stoneName: string;
  gender: string | null;
  generation: number | null;
  avatarUrl: string | null;
  birthYear: number | null;
  deathYear: number | null;
  status: string;
  cemetery: string | null;
  /** The managed cemetery it lies in, by link or by the same name. */
  cemeteryId: string | null;
  /** Left end of its place in the plan. */
  plot: Plot | null;
  address: string | null;
  lat: number | null;
  lng: number | null;
  inscription: string | null;
  /** Built in advance for someone who is still alive. */
  prepared: boolean;
  style: TombStyle;
  /** Somebody picked the style; otherwise it follows from the status. */
  styleChosen: boolean;
  /** Size, colour, bench and roof; the colour of the area when the grave has none. */
  options: TombOptions;
  /** Whose sign the stone carries: the chosen one, or by the religion of the person. */
  faith: Faith | null;
  faithChosen: boolean;
  /** The photo on the stone, unless the family does not want one. */
  portrait: string | null;
  /** Who rests beside, in a tomb for two. */
  partner: {
    personId: string;
    name: string;
    stoneName: string;
    birthYear: number | null;
    deathYear: number | null;
    /** Still alive: the place is kept for them. */
    prepared: boolean;
    faith: Faith | null;
    portrait: string | null;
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
  /** When somebody last paid respects here through the app. */
  lastTribute: string | null;
  incenseBurning: boolean;
}

export interface GravesOverview {
  graves: GraveSummary[];
  /** Members who have died and whose grave is not recorded yet. */
  withoutGrave: Array<{ id: string; name: string; deathYear: number | null }>;
  /** Living members without a grave built in advance. */
  living: Array<{ id: string; name: string }>;
  cemeteries: CemeterySummary[];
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
  cemeteries?: OverviewCemetery[];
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
  const cemeteries = (input.cemeteries ?? []).map(summarizeCemetery).sort((a, b) => a.name.localeCompare(b.name, "vi"));
  const cemeteryById = new Map(cemeteries.map((cemetery) => [cemetery.id, cemetery]));
  const cemeteryByName = new Map(cemeteries.map((cemetery) => [cemeteryKey(cemetery.name), cemetery]));
  const graves = input.graves.flatMap((grave): GraveSummary[] => {
    const person = people.get(grave.person_id);
    if (!person) return [];
    const caretaker = grave.caretaker_person_id ? people.get(grave.caretaker_person_id) : undefined;
    const care = lastCare.get(grave.id) ?? null;
    const anniversary = anniversaries.get(person.id);
    const tribute = tributes.get(grave.id);
    const cemetery =
      (grave.cemetery_id && cemeteryById.get(grave.cemetery_id)) || (grave.cemetery_name && cemeteryByName.get(cemeteryKey(grave.cemetery_name))) || null;
    const style = isTombStyle(grave.tomb_style) ? grave.tomb_style : automaticStyle(grave.grave_status, cemetery?.design.tomb.style);
    const options = readTombOptions(grave.tomb_options);
    const stone = carve(person, grave.tomb_faith, grave.tomb_portrait);
    const partner = isForTwo(style) && grave.partner_person_id ? people.get(grave.partner_person_id) : undefined;
    const partnerStone = partner && carve(partner, null, grave.tomb_portrait);
    return [
      {
        id: grave.id,
        personId: person.id,
        name: person.full_name,
        stoneName: stone.name,
        gender: person.gender,
        generation: person.generation,
        avatarUrl: person.avatar_url,
        birthYear: person.birth_year,
        deathYear: person.death_year,
        status: grave.grave_status,
        cemetery: cemetery?.name ?? (grave.cemetery_name?.trim() || null),
        cemeteryId: cemetery?.id ?? null,
        plot: cemetery?.id === grave.cemetery_id && grave.plot_row && grave.plot_column ? [grave.plot_row, grave.plot_column] : null,
        address: grave.cemetery_address?.trim() || cemetery?.address || null,
        lat: grave.gps_lat,
        lng: grave.gps_lng,
        inscription: grave.headstone_text || grave.epitaph || null,
        prepared: Boolean(grave.is_prepared) && !person.is_deceased,
        style,
        styleChosen: style === grave.tomb_style,
        options: { ...options, color: options.color ?? cemetery?.design.tomb.color ?? null },
        faith: stone.faith,
        faithChosen: isFaith(grave.tomb_faith),
        portrait: stone.portrait,
        partner: partner && partnerStone
          ? {
              personId: partner.id,
              name: partner.full_name,
              stoneName: partnerStone.name,
              birthYear: partner.birth_year,
              deathYear: partner.death_year,
              prepared: !partner.is_deceased,
              faith: partnerStone.faith,
              portrait: partnerStone.portrait,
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
        lastTribute: tribute ? new Date(tribute.latest).toISOString() : null,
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

  const recorded = new Set([...input.graves.map((grave) => grave.person_id), ...graves.map(({ partner }) => partner?.personId)]);
  const withoutGrave = input.persons
    .filter((person) => person.is_deceased && !recorded.has(person.id))
    .map((person) => ({ id: person.id, name: person.full_name, deathYear: person.death_year }));

  const living = input.persons
    .filter((person) => !person.is_deceased && !recorded.has(person.id))
    .map((person) => ({ id: person.id, name: person.full_name }))
    .sort((a, b) => a.name.localeCompare(b.name, "vi"));

  return { graves, withoutGrave, living, cemeteries };
}

/** The same cemetery is often typed with other capitals or spaces. */
export const cemeteryKey = (name: string) => name.trim().replace(/\s+/g, " ").normalize("NFC").toLocaleLowerCase("vi");

export function summarizeCemetery(row: OverviewCemetery): CemeterySummary {
  const boundary = readBoundary(row.boundary);
  const center = boundaryCenter(boundary);
  return {
    id: row.id,
    name: row.name,
    address: row.address,
    lat: row.gps_lat ?? center?.[0] ?? null,
    lng: row.gps_lng ?? center?.[1] ?? null,
    managerName: row.manager_name,
    managerPhone: row.manager_phone,
    description: row.description,
    kind: CEMETERY_KINDS.find((kind) => kind === row.kind) ?? "village",
    region: isRegion(row.region) ? row.region : "north",
    area: row.area_m2,
    boundary,
    plan: readPlan(row.plot_rows, row.plot_columns, row.taken_plots),
    design: readDesign(row.design),
    siteId: row.site_id ?? null,
  };
}

/** The graves of one cemetery stand together; those without a cemetery come last. */
export function groupByCemetery(graves: GraveSummary[]): Array<{ cemetery: string | null; graves: GraveSummary[] }> {
  const groups = new Map<string | null, GraveSummary[]>();
  for (const grave of graves) groups.set(grave.cemetery, [...(groups.get(grave.cemetery) ?? []), grave]);
  return [...groups]
    .map(([cemetery, list]) => ({ cemetery, graves: list }))
    .sort((a, b) => Number(a.cemetery === null) - Number(b.cemetery === null) || b.graves.length - a.graves.length);
}

/** One tribute at a grave of the family, as told to the family. */
export interface RecentVisit {
  id: string;
  graveId: string;
  /** Empty when the visitor's account has no name. */
  visitor: string;
  kind: string;
  at: string;
}
