/** Guards that keep hand-written lists in lib/db in step with the Prisma schema. */
import fs from "fs";
import path from "path";
import { Prisma } from "@prisma/client";
import { DATE_COLUMNS, getModelMeta, toDbRow, toPrismaData } from "@/lib/db/model-metadata";
import { TABLE_TO_MODEL } from "@/lib/db/prisma-adapter";
import { buildTenantWhere } from "@/lib/db/tenant-scope";

/** Tables with a family column that callers filter themselves, because access is not by membership. */
const FILTERED_BY_CALLER = [
  "ai_configs",
  "ai_usage_events",
  "families",
  "family_follows",
  "family_members",
  "family_public_profiles",
  "notification_log",
  "ocr_configs",
  "site_proposals", // about shared cemeteries; the family only says who may approve
  "subscriptions",
  "tuvi_charts", // the route looks the person up in scope first
];

it("scopes every table that belongs to a family", () => {
  const unscoped = Object.entries(TABLE_TO_MODEL)
    .filter(([table, model]) => {
      const fields = getModelMeta(model)?.fields.map((field) => field.name) ?? [];
      const owned = fields.includes("family_id") || fields.includes("familyId");
      return owned && !buildTenantWhere(table, ["f1"]) && !FILTERED_BY_CALLER.includes(table);
    })
    .map(([table]) => table);
  expect(unscoped).toEqual([]);
});

it("lists every date-only column", () => {
  const schema = fs.readFileSync(path.resolve(__dirname, "../../../apps/api/prisma/schema.prisma"), "utf8");
  const expected: Record<string, string[]> = {};
  let model = "";
  for (const line of schema.split("\n")) {
    model = line.match(/^model (\w+)/)?.[1] ?? model;
    if (/@db\.Date\b/.test(line)) (expected[model] ??= []).push(line.trim().split(/\s+/)[0]);
  }
  expect(DATE_COLUMNS).toEqual(expected);
});

it("returns dates as the strings declared in types/", () => {
  const day = new Date("2026-03-04T00:00:00Z");
  expect(toDbRow(getModelMeta("customEvent"), { event_date: day, created_at: day })).toEqual({
    event_date: "2026-03-04",
    created_at: "2026-03-04T00:00:00.000Z",
  });
});

it("writes null to a JSON column as a database null, which Prisma requires", () => {
  expect(toPrismaData(getModelMeta("person"), { social_links: null, note: null })).toEqual({
    social_links: Prisma.DbNull,
    note: null,
  });
});
