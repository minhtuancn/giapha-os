import "server-only";

import { familyOverview } from "@/lib/dashboard/overview";
import { getDb } from "@/lib/db";
import { tell } from "./tell";

/** How many days ahead relatives are told: time to travel, and the evening before. */
const AHEAD = [7, 1];

/** Tells the members of every family about its coming days, in the bell. Whether mail and groups are set up does not matter here. */
export async function tellComingDays(): Promise<number> {
  const db = getDb();
  const [{ data: families }, { data: members }] = await Promise.all([
    db.from("families").select("id, name, gio_to_lunar_month, gio_to_lunar_day, gio_to_name").eq("status", "active").execute(),
    db.from("family_members").select("family_id, user_id").execute(),
  ]);
  const usersOf = new Map<string, string[]>();
  for (const { family_id, user_id } of (members ?? []) as Array<{ family_id: string; user_id: string }>) usersOf.set(family_id, [...(usersOf.get(family_id) ?? []), user_id]);

  let sent = 0;
  for (const family of (families ?? []) as Array<{ id: string; name: string }>) {
    const users = usersOf.get(family.id);
    if (!users) continue;
    try {
      const { events } = await familyOverview(family, "Giỗ tổ");
      for (const { id, personId, name, type, daysUntil, subject, occursOn } of events) {
        if (!AHEAD.includes(daysUntil)) continue;
        sent += await tell(users, {
          kind: "event_day",
          params: { what: type, name, days: daysUntil, family: family.name },
          link: personId ? `/dashboard/members/${personId}` : subject?.startsWith("event:") ? `/dashboard/family-events/${subject.slice(6)}` : "/dashboard/events",
          once: `day:${family.id}:${subject ?? `${type}:${personId ?? id}`}:${occursOn}:${daysUntil}`,
        });
      }
    } catch (error) {
      // One family's bad data must not silence the others.
      console.error(`[notifications] days of family ${family.id}:`, error);
    }
  }
  return sent;
}
