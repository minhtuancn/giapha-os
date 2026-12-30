import "server-only";
import { prisma } from "@/lib/db/prisma-client";
import { getAccountNames } from "@/utils/accountNames";
import { dayInVietnam } from "@/lib/events/day";

export interface Used {
  name: string;
  questions: number;
  tokens: number;
}
export interface Usage {
  days: Array<{ day: string; questions: number }>;
  total: { questions: number; tokens: number; own: number };
  families: Used[];
  people: Used[];
  models: Used[];
}
export const USAGE_DAYS = 30;
const LISTED = 10;

/** A sum as Prisma gives it; the shared client is not typed. */
interface Row {
  family_id?: string | null;
  user_id?: string;
  model?: string;
  _count: { _all: number };
  _sum: { tokens_used: number | null };
}

/** Who asked how much in the last 30 days, for the super admin. What was asked is not in here. */
export async function usageOf(): Promise<Usage> {
  const today = dayInVietnam(Date.now());
  const first = new Date(`${today}T00:00:00+07:00`);
  first.setUTCDate(first.getUTCDate() - (USAGE_DAYS - 1));
  const where = { created_at: { gte: first } };
  const sums = { where, _count: { _all: true }, _sum: { tokens_used: true }, orderBy: { _count: { id: "desc" } }, take: LISTED } as const;
  const [perDay, all, own, byFamily, byPerson, byModel]: [Array<{ day: string; questions: number }>, Row, number, Row[], Row[], Row[]] = await Promise.all([
    prisma.$queryRaw`
      SELECT to_char(created_at AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD') AS day, count(*)::int AS questions
      FROM ai_usage_events WHERE created_at >= ${first} GROUP BY 1`,
    prisma.aiUsageEvent.aggregate({ where, _count: { _all: true }, _sum: { tokens_used: true } }),
    prisma.aiUsageEvent.count({ where: { ...where, request_type: "assistant_own" } }),
    prisma.aiUsageEvent.groupBy({ by: ["family_id"], ...sums }),
    prisma.aiUsageEvent.groupBy({ by: ["user_id"], ...sums }),
    prisma.aiUsageEvent.groupBy({ by: ["model"], ...sums }),
  ]);
  const [families, people]: [Array<{ id: string; name: string }>, Map<string, string>] = await Promise.all([
    prisma.family.findMany({ where: { id: { in: byFamily.flatMap(({ family_id }) => (family_id ? [family_id] : [])) } }, select: { id: true, name: true } }),
    getAccountNames(byPerson.map(({ user_id }) => user_id)),
  ]);
  const familyName = new Map(families.map(({ id, name }) => [id, name]));
  const count = new Map(perDay.map(({ day, questions }) => [day, questions]));
  const used = (name: string, row: Row): Used => ({ name, questions: row._count._all, tokens: row._sum.tokens_used ?? 0 });
  return {
    days: Array.from({ length: USAGE_DAYS }, (_, step) => {
      const day = new Date(Date.parse(`${today}T00:00:00Z`) - (USAGE_DAYS - 1 - step) * 86_400_000).toISOString().slice(0, 10);
      return { day, questions: count.get(day) ?? 0 };
    }),
    total: { questions: all._count._all, tokens: all._sum.tokens_used ?? 0, own },
    families: byFamily.map((row) => used(familyName.get(row.family_id ?? "") ?? "", row)),
    people: byPerson.map((row) => used(people.get(row.user_id ?? "") ?? "", row)),
    models: byModel.map((row) => used(row.model ?? "", row)),
  };
}
