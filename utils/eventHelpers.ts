import * as lunarNamespace from "lunar-javascript";
import { nextThanhMinh } from "@/lib/calendar/thanhMinh";

// Normalize ESM/CJS interop: named exports may land on .default in some builds.
const Lunar = ((lunarNamespace as any).Lunar ?? (lunarNamespace as any).default?.Lunar) as typeof import("lunar-javascript").Lunar;
const Solar = ((lunarNamespace as any).Solar ?? (lunarNamespace as any).default?.Solar) as typeof import("lunar-javascript").Solar;

export type EventType = "birthday" | "death_anniversary" | "custom_event" | "grave_maintenance";

export interface FamilyEvent {
  personId: string | null;
  /** The custom event this comes from, when it has no person */
  eventId?: string;
  personName: string;
  type: EventType;
  /** Solar date of the next occurrence */
  nextOccurrence: Date;
  /** Days until the next occurrence (negative = already passed this year, shown for context) */
  daysUntil: number;
  /** Display label for the date of the event (e.g., "12/03" solar or "05/02 ÂL") */
  eventDateLabel: string;
  /** The actual year of original event (birth year or death year) */
  originYear?: number | null;
  originMonth?: number | null;
  originDay?: number | null;
  /** Whether the person is deceased */
  isDeceased: boolean;
  /** Tuổi lúc mất (death_year - birth_year) — chỉ cho giỗ */
  ageAtDeath?: number | null;
  /** Nhãn hiển thị năm sinh–năm mất, ví dụ "1930–2010" */
  lifespanLabel?: string | null;
  /** Optional location for the event */
  location?: string | null;
  /** Optional content/description for the event */
  content?: string | null;
}

export interface CustomEventRecord {
  id: string;
  name: string;
  content: string | null;
  event_date: string;
  location: string | null;
  created_by: string | null;
  /** Lunar month (1–12) when this is a recurring annual lunar event */
  lunar_month?: number | null;
  /** Lunar day (1–30) when this is a recurring annual lunar event */
  lunar_day?: number | null;
}

export interface GraveMaintenanceSettings {
  enabled: boolean;
  daysBefore: number[];
  customLunarDays: number[];
}

export interface GraveRecordForEvents {
  id: string;
  personId: string;
  personName: string;
  deathYear: number | null;
  deathMonth: number | null;
  deathDay: number | null;
  lunarDeathYear: number | null;
  lunarDeathMonth: number | null;
  lunarDeathDay: number | null;
  lunarDeathIsLeapMonth: boolean;
}

/**
 * Finds the next solar Date on which a given lunar (month, day) falls,
 * starting from `fromDate`.
 */
function nextSolarForLunar(
  lunarMonth: number,
  lunarDay: number,
  fromDate: Date,
  isLeapMonth: boolean = false,
): Date | null {
  const todaySolar = Solar.fromYmd(
    fromDate.getFullYear(),
    fromDate.getMonth() + 1,
    fromDate.getDate(),
  );
  const currentLunarYear = todaySolar.getLunar().getYear();

  const monthValue = isLeapMonth ? -lunarMonth : lunarMonth;
  const LunarClass = Lunar as any;
  for (let offset = 0; offset <= 2; offset++) {
    try {
      const l = LunarClass.fromYmd(
        currentLunarYear + offset,
        monthValue,
        lunarDay,
      );
      const s = l.getSolar();
      const candidate = new Date(s.getYear(), s.getMonth() - 1, s.getDay());
      if (candidate >= fromDate) return candidate;
    } catch {
      // lunar date may not exist in this year; try next
    }
  }
  console.error("[LUNAR-DEBUG] nextSolarForLunar null", { lunarMonth, lunarDay, SolarType: typeof Solar, LunarType: typeof Lunar });
  return null;
}

/**
 * Computes upcoming FamilyEvents from a list of persons.
 * - Birthdays use the solar birth_month / birth_day.
 * - Death anniversaries (ngày giỗ) are observed on the *lunar* date of death.
 * - Grave maintenance reminders: X days before death anniversary + recurring lunar days.
 */
export function computeEvents(
  persons: {
    id: string;
    full_name: string;
    birth_year: number | null;
    birth_month: number | null;
    birth_day: number | null;
    death_year: number | null;
    death_month: number | null;
    death_day: number | null;
    lunar_death_year: number | null;
    lunar_death_month: number | null;
    lunar_death_day: number | null;
    lunar_death_is_leap_month: boolean;
    is_deceased: boolean;
  }[],
  customEvents: CustomEventRecord[] = [],
  _graveRecords: GraveRecordForEvents[] = [],
  _graveSettings?: GraveMaintenanceSettings
): FamilyEvent[] {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const events: FamilyEvent[] = [];

  for (const p of persons) {
    // ── Birthday (solar) ────────────────────────────────────────────
    if (p.birth_month && p.birth_day) {
      const thisYear = today.getFullYear();
      let next = new Date(thisYear, p.birth_month - 1, p.birth_day);
      if (next < today)
        next = new Date(thisYear + 1, p.birth_month - 1, p.birth_day);

      const daysUntil = Math.round(
        (next.getTime() - today.getTime()) / (1000 * 60 * 60 * 24),
      );

      events.push({
        personId: p.id,
        personName: p.full_name,
        type: "birthday",
        nextOccurrence: next,
        daysUntil,
        eventDateLabel: `${p.birth_day.toString().padStart(2, "0")}/${p.birth_month.toString().padStart(2, "0")}`,
        originYear: p.birth_year || null,
        originMonth: p.birth_month,
        originDay: p.birth_day,
        isDeceased: p.is_deceased,
      });
    }

    // ── Death anniversary (lunar) ────────────────────────────────────
    if (p.is_deceased && p.death_month && p.death_day) {
      try {
        let lunarMonth: number;
        let lunarDay: number;
        let next: Date | null = null;

        if (p.lunar_death_month && p.lunar_death_day) {
          // Prefer stored lunar death fields with leap-month support
          lunarMonth = p.lunar_death_month;
          lunarDay = p.lunar_death_day;
          next = nextSolarForLunar(lunarMonth, lunarDay, today, p.lunar_death_is_leap_month);
        } else {
          // Fall back: convert solar death date to lunar
          const deathYear = p.death_year ?? new Date().getFullYear();
          const solar = Solar.fromYmd(deathYear, p.death_month, p.death_day);
          const lunar = solar.getLunar();
          lunarMonth = Math.abs(lunar.getMonth());
          lunarDay = lunar.getDay();
          next = nextSolarForLunar(lunarMonth, lunarDay, today);
        }

        if (!next) continue;

        const daysUntil = Math.round(
          (next.getTime() - today.getTime()) / (1000 * 60 * 60 * 24),
        );

        events.push({
          personId: p.id,
          personName: p.full_name,
          type: "death_anniversary",
          nextOccurrence: next,
          daysUntil,
          eventDateLabel: `${lunarDay.toString().padStart(2, "0")}/${lunarMonth.toString().padStart(2, "0")} ÂL`,
          originYear: p.death_year,
          isDeceased: p.is_deceased,
          ageAtDeath:
            p.birth_year && p.death_year ? Math.max(0, p.death_year - p.birth_year) : null,
          lifespanLabel:
            p.birth_year || p.death_year
              ? `${p.birth_year ?? "?"} – ${p.death_year ?? "?"}`
              : null,
        });
      } catch {
        // Skip if lunar conversion fails
      }
    }
  }

  // ── Custom Events (solar or recurring lunar) ───────────────────────────────────────
  for (const ce of customEvents) {
    // If this is a recurring lunar event, compute next solar occurrence
    if (ce.lunar_month && ce.lunar_day) {
      try {
        const next = nextSolarForLunar(ce.lunar_month, ce.lunar_day, today);
        if (!next) continue;
        const daysUntil = Math.round(
          (next.getTime() - today.getTime()) / (1000 * 60 * 60 * 24),
        );
        events.push({
          personId: ce.id,
          personName: ce.name,
          type: "custom_event",
          nextOccurrence: next,
          daysUntil,
          eventDateLabel: `${ce.lunar_day.toString().padStart(2, "0")}/${ce.lunar_month.toString().padStart(2, "0")} ÂL`,
          isDeceased: false,
          location: ce.location,
          content: ce.content,
        });
      } catch {
        // Skip if conversion fails
      }
      continue;
    }

    if (!ce.event_date) continue;
    const [y, m, d] = ce.event_date.split("-").map(Number);
    if (!y || !m || !d) continue;

    const next = new Date(y, m - 1, d);
    const daysUntil = Math.round(
      (next.getTime() - today.getTime()) / (1000 * 60 * 60 * 24),
    );

    events.push({
      personId: ce.id, // using event id here
      personName: ce.name, // mapping custom event name to personName
      type: "custom_event",
      nextOccurrence: next,
      daysUntil,
      eventDateLabel: `${d.toString().padStart(2, "0")}/${m.toString().padStart(2, "0")}/${y}`,
      originYear: y,
      isDeceased: false,
      location: ce.location,
      content: ce.content,
    });
  }

  // ── Recurring family occasions (tảo mộ, rằm, lễ đầu/cuối năm) ──────────
  // Các ngày lễ chung của dòng họ, không gắn với một cá nhân cụ thể.
  const recurring: Array<{ month: number; day: number; type: EventType; label: string }> = [
    { month: 1, day: 15, type: "custom_event", label: "Rằm tháng Giêng" },
    { month: 7, day: 15, type: "custom_event", label: "Rằm tháng Bảy (Vu Lan)" },
    { month: 10, day: 15, type: "custom_event", label: "Rằm tháng Mười" },
  ];
  for (const rc of recurring) {
    try {
      const next = nextSolarForLunar(rc.month, rc.day, today);
      if (!next) continue;
      const daysUntil = Math.round((next.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
      events.push({
        personId: null,
        personName: rc.label,
        type: rc.type,
        nextOccurrence: next,
        daysUntil,
        eventDateLabel: `${rc.day.toString().padStart(2, "0")}/${rc.month.toString().padStart(2, "0")} ÂL`,
        originYear: null,
        isDeceased: false,
      });
    } catch { /* skip invalid */ }
  }

  const tombSweeping = nextThanhMinh(today);
  events.push({
    personId: null,
    personName: "Tảo mộ (Thanh Minh)",
    type: "custom_event",
    nextOccurrence: tombSweeping,
    daysUntil: Math.round((tombSweeping.getTime() - today.getTime()) / 86_400_000),
    eventDateLabel: `${String(tombSweeping.getDate()).padStart(2, "0")}/${String(tombSweeping.getMonth() + 1).padStart(2, "0")}`,
    originYear: null,
    isDeceased: false,
  });

  // Sort: soonest first
  events.sort((a, b) => a.daysUntil - b.daysUntil);
  return events;
}

/**
 * Async variant that resolves lunar-javascript via dynamic import.
 * The static import is unreliable in some server bundle configs (ESM/CJS
 * interop), while dynamic import resolves correctly — see the family
 * dashboard giỗ events fix.
 */
export async function computeEventsAsync(
  persons: Parameters<typeof computeEvents>[0],
  customEvents: CustomEventRecord[] = [],
  graveRecords: GraveRecordForEvents[] = [],
  graveSettings?: GraveMaintenanceSettings,
): Promise<FamilyEvent[]> {
  const mod = (await import("lunar-javascript")) as unknown as {
    Solar?: typeof Solar;
    Lunar?: typeof Lunar;
    default?: { Solar?: typeof Solar; Lunar?: typeof Lunar };
  };
  const solar = mod.Solar ?? mod.default?.Solar;
  const lunar = mod.Lunar ?? mod.default?.Lunar;
  return computeEventsWithLunar(persons, customEvents, graveRecords, graveSettings, {
    solar: solar as typeof Solar,
    lunar: lunar as typeof Lunar,
  });
}

/** Core implementation with explicitly injected lunar module (avoids static-import interop issues). */
export function computeEventsWithLunar(
  persons: Parameters<typeof computeEvents>[0],
  customEvents: CustomEventRecord[] = [],
  _graveRecords: GraveRecordForEvents[] = [],
  graveSettings?: GraveMaintenanceSettings,
  lunarOpts?: { solar?: typeof Solar; lunar?: typeof Lunar },
): FamilyEvent[] {
  const solar = lunarOpts?.solar ?? Solar;
  const lunar = lunarOpts?.lunar ?? Lunar;
  if (!solar || !lunar) return [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const events: FamilyEvent[] = [];
  for (const p of persons) {
    if (p.birth_month && p.birth_day) {
      const thisYear = today.getFullYear();
      let next = new Date(thisYear, p.birth_month - 1, p.birth_day);
      if (next < today) next = new Date(thisYear + 1, p.birth_month - 1, p.birth_day);
      const daysUntil = Math.round((next.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
      events.push({
        personId: p.id,
        personName: p.full_name,
        type: "birthday",
        nextOccurrence: next,
        daysUntil,
        eventDateLabel: p.birth_day.toString().padStart(2, "0") + "/" + p.birth_month.toString().padStart(2, "0"),
        originYear: p.birth_year || null,
        originMonth: p.birth_month,
        originDay: p.birth_day,
        isDeceased: p.is_deceased,
      });
    }
    if (p.is_deceased && p.death_month && p.death_day) {
      try {
        let lunarMonth: number;
        let lunarDay: number;
        let next: Date | null = null;
        if (p.lunar_death_month && p.lunar_death_day) {
          lunarMonth = p.lunar_death_month;
          lunarDay = p.lunar_death_day;
          next = nextSolarForLunarWith(lunarMonth, lunarDay, today, p.lunar_death_is_leap_month, solar, lunar);
        } else {
          const deathYear = p.death_year ?? new Date().getFullYear();
          const solarDate = solar.fromYmd(deathYear, p.death_month, p.death_day);
          const lunarDate = solarDate.getLunar();
          lunarMonth = Math.abs(lunarDate.getMonth());
          lunarDay = lunarDate.getDay();
          next = nextSolarForLunarWith(lunarMonth, lunarDay, today, false, solar, lunar);
        }
        if (!next) continue;
        const daysUntil = Math.round((next.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
        events.push({
          personId: p.id,
          personName: p.full_name,
          type: "death_anniversary",
          nextOccurrence: next,
          daysUntil,
          eventDateLabel: lunarDay.toString().padStart(2, "0") + "/" + lunarMonth.toString().padStart(2, "0") + " ÂL",
          originYear: p.death_year || null,
          isDeceased: true,
          ageAtDeath:
            p.birth_year && p.death_year ? Math.max(0, p.death_year - p.birth_year) : null,
          lifespanLabel:
            p.birth_year || p.death_year
              ? (p.birth_year ?? "?") + " – " + (p.death_year ?? "?")
              : null,
        });
      } catch { /* skip members with invalid dates */ }
    }
  }
  for (const c of customEvents) {
    if (c.lunar_month && c.lunar_day) {
      try {
        const next = nextSolarForLunarWith(c.lunar_month, c.lunar_day, today, false, solar, lunar);
        if (!next) continue;
        const daysUntil = Math.round((next.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
        events.push({
          personId: null,
          eventId: c.id,
          personName: c.name || "Sự kiện",
          type: "custom_event",
          nextOccurrence: next,
          daysUntil,
          eventDateLabel: c.lunar_day.toString().padStart(2, "0") + "/" + c.lunar_month.toString().padStart(2, "0") + " ÂL",
          isDeceased: false,
        });
      } catch { /* skip */ }
      continue;
    }
    const [year, month, day] = (c.event_date ?? "").split("-").map(Number);
    if (!year || !month || !day) continue;
    const next = new Date(year, month - 1, day);
    events.push({
      personId: null,
      eventId: c.id,
      personName: c.name || "Sự kiện",
      type: "custom_event",
      nextOccurrence: next,
      daysUntil: Math.round((next.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)),
      eventDateLabel: `${String(day).padStart(2, "0")}/${String(month).padStart(2, "0")}/${year}`,
      isDeceased: false,
    });
  }
  return events;
}

function nextSolarForLunarWith(
  lunarMonth: number,
  lunarDay: number,
  fromDate: Date,
  isLeapMonth: boolean,
  solar: any,
  lunar: any,
): Date | null {
  const todaySolar = solar.fromYmd(fromDate.getFullYear(), fromDate.getMonth() + 1, fromDate.getDate());
  const currentLunarYear = todaySolar.getLunar().getYear();
  const monthValue = isLeapMonth ? -lunarMonth : lunarMonth;
  for (let offset = 0; offset <= 2; offset++) {
    try {
      const l = lunar.fromYmd(currentLunarYear + offset, monthValue, lunarDay);
      const s = l.getSolar();
      const candidate = new Date(s.getYear(), s.getMonth() - 1, s.getDay());
      if (candidate >= fromDate) return candidate;
    } catch { /* try next year */ }
  }
  return null;
}
