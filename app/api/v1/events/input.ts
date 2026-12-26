interface EventInput {
  name: string;
  event_date: string | null;
  location: string | null;
  content: string | null;
  lunar_month: number | null;
  lunar_day: number | null;
}

function text(value: unknown): string | null {
  return typeof value === "string" ? value.trim().slice(0, 5000) || null : null;
}

function day(value: unknown): string | null {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  // Rejects dates such as 2026-02-30, which Date would roll over or refuse.
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value) ? value : null;
}

function integer(value: unknown, max: number): number | null {
  return Number.isInteger(value) && Number(value) >= 1 && Number(value) <= max ? Number(value) : null;
}

/** The columns a user may set on a custom event, or null when the body is not a valid event. */
export function parseEventInput(body: unknown): EventInput | null {
  if (!body || typeof body !== "object") return null;
  const input = body as Record<string, unknown>;
  const event = {
    name: text(input.name)?.slice(0, 255) ?? "",
    event_date: day(input.event_date),
    location: text(input.location),
    content: text(input.content),
    lunar_month: integer(input.lunar_month, 12),
    lunar_day: integer(input.lunar_day, 30),
  };
  const dated = event.event_date || (event.lunar_month && event.lunar_day);
  return event.name && dated ? event : null;
}
