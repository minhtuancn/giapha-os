import "server-only";

import { getDb } from "@/lib/db";
import type { Reader } from "@/lib/feed/reader";
import { getAccountNames } from "@/utils/accountNames";
import { dayInVietnam, replyKey, type ReplySummary } from "./day";

export interface Occasion {
  subject: string;
  occursOn: string;
}

/** Where the subject of an answer is kept; every one has to belong to the family. */
const TABLES: Record<string, string> = { event: "family_events", custom: "custom_events", person: "persons" };

/** Whether this is a day of the family that can be answered to. */
export async function isOccasion(familyId: string, { subject, occursOn }: Occasion): Promise<boolean> {
  const day = /^\d{4}-\d{2}-\d{2}$/.test(occursOn) ? new Date(`${occursOn}T00:00:00Z`) : null;
  if (!day || Number.isNaN(day.getTime()) || day.toISOString().slice(0, 10) !== occursOn) return false;
  const now = Date.now();
  if (occursOn < dayInVietnam(now - 86_400_000)) return false;
  // An event has its own date, however far away; the others come back every year.
  if (!subject.startsWith("event:") && occursOn > dayInVietnam(now + 400 * 86_400_000)) return false;
  if (subject === "founder") return true;
  const [, kind, id] = /^(event|custom|person):([0-9a-f-]{36})$/.exec(subject) ?? [];
  if (!kind) return false;
  const { data } = await getDb(familyId).from(TABLES[kind]).select(kind === "event" ? "id, event_date" : "id").eq("id", id).maybeSingle();
  return Boolean(data) && (kind !== "event" || dayInVietnam((data as { event_date: string }).event_date) === occursOn);
}

/** Who comes to these days. Those who have left the family are not counted. */
export async function repliesFor(reader: Reader, familyId: string, occasions: Occasion[]): Promise<Map<string, ReplySummary>> {
  const found = new Map<string, ReplySummary>(occasions.map(({ subject, occursOn }) => [replyKey(subject, occursOn), { coming: 0, mine: null, people: [] }]));
  if (occasions.length === 0 || !reader.families.has(familyId)) return found;
  const [{ data: replies }, { data: members }] = await Promise.all([
    getDb(familyId).from("event_replies").select("user_id, subject, occurs_on, is_coming, guests").in("subject", [...new Set(occasions.map(({ subject }) => subject))]).order("created_at", { ascending: true }).execute(),
    getDb().from("family_members").select("user_id").eq("family_id", familyId).execute(),
  ]);
  const inside = new Set(((members ?? []) as Array<{ user_id: string }>).map(({ user_id }) => user_id));
  const rows = ((replies ?? []) as Array<{ user_id: string; subject: string; occurs_on: string | Date; is_coming: boolean; guests: number }>).filter(({ user_id }) => inside.has(user_id));
  const names = await getAccountNames(rows.map(({ user_id }) => user_id));
  for (const { user_id, subject, occurs_on, is_coming: isComing, guests } of rows) {
    const summary = found.get(replyKey(subject, new Date(occurs_on).toISOString().slice(0, 10)));
    if (!summary) continue;
    if (isComing) summary.coming += guests;
    if (user_id === reader.userId) summary.mine = { isComing, guests };
    summary.people.push({ id: user_id, name: names.get(user_id) ?? null, isComing, guests });
  }
  return found;
}
