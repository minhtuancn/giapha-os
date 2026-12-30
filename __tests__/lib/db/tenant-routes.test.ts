/**
 * @jest-environment node
 *
 * Every family's data sits in the same tables, so one route that forgets the
 * family shows everyone's. These two checks fail for a new route until it is
 * scoped, or its author writes down here why it does not need to be.
 */
import { execFileSync } from "child_process";
import fs from "fs";

const files = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard", "app"], { encoding: "utf8" })
  .split("\n")
  .filter((file) => /\.tsx?$/.test(file) && fs.existsSync(file));

/** Folders or files that may use getDb() without a family, and why. */
const UNSCOPED: Record<string, string> = {
  "app/admin/": "platform administration, super_admin only",
  "app/api/admin/": "platform administration, super_admin only",
  "app/api/v1/admin/": "platform administration, super_admin only",
  "app/api/v1/auth/": "accounts, which belong to no family",
  "app/api/cron/": "works through every family in turn",
  "app/api/health/": "connection check",
  "app/api/v1/notifications/": "filtered by the signed-in user",
  "app/api/v1/favorites/": "filtered by the signed-in user",
  "app/api/v1/families/route.ts": "lists the families of the signed-in user",
  "app/api/v1/federation/": "links two families; checks access to each side",
  "app/api/v1/groups/[slug]/route.ts": "public group page; members checked in the route",
  "app/api/v1/graves/[graveId]/tributes/": "public memorial; privacy checked in the route",
  "app/api/zalo/": "webhook; finds the family from the bot",
  "app/api/telegram/": "webhook; finds the family from the bot",
  "app/actions/user.ts": "account administration",
  "app/actions/notices.ts": "the preferences of the signed-in user",
  "app/actions/account.ts": "the profile of the signed-in user",
  "app/community/": "public or followed families only",
  "app/families/": "public families, and creating a new one",
  "app/gia-pha-cong-khai/": "families that chose to be public",
  "app/actions/sites.ts": "shared cemeteries belong to no family; rights are checked in lib/sites",
  "app/groups/": "public group page",
  "app/join/": "finds the invitation by its token",
  "app/memorial/": "public memorial; privacy checked in the page",
  "app/p/": "public profile of a family that chose to have one",
  "app/f/[slug]/settings/delete/": "owner checked before anything else",
  "app/dashboard/page.tsx": "filtered by the user's memberships",
  "app/dashboard/tree/page.tsx": "filtered by the user's memberships",
  "app/dashboard/families/page.tsx": "filtered by the user's memberships",
  "app/dashboard/feed/page.tsx": "filtered by the user's memberships",
  "app/dashboard/groups/page.tsx": "filtered by the user's memberships",
  "app/dashboard/announcements/": "platform announcements, written by platform admins for everyone",
  "app/dashboard/plan/": "looks up a family by its address, then checks the membership",
  "app/dashboard/preferences/": "filtered by the signed-in user",
  "app/dashboard/settings/": "each action checks the family role and filters by it",
  "app/dashboard/users/": "account administration",
};

/** GET routes outside e2e/tenant-isolation.spec.ts, and why nothing can leak. */
const NOT_PROBED: Record<string, string> = {
  "/auth/": "accounts and sign-in, no family data",
  "/calendar/": "calculated from the query",
  "/fengshui/": "calculated from the query",
  "/docs": "API documentation",
  "/payment/": "called back by the payment provider",
  "/provinces": "public data",
  "/wards": "public data",
  "/places": "public data",
  "/notifications/tokens": "the user's own devices",
  "/settings/social": "platform sign-in settings",
};

it("has no unexplained getDb() without a family", () => {
  const found = files
    .filter((file) => /\bgetDb\(\s*\)/.test(fs.readFileSync(file, "utf8")))
    .filter((file) => !Object.keys(UNSCOPED).some((allowed) => file.startsWith(allowed)));
  expect(found).toEqual([]);
});

it("probes every GET route for another family's data", () => {
  const spec = fs.readFileSync("e2e/tenant-isolation.spec.ts", "utf8");
  const reads = spec.slice(spec.indexOf("const API_READS"), spec.indexOf("const PAGES"));
  const probed = [...reads.matchAll(/["`](\/[^"`?]*)/g)].map(([, path]) => path.replace(/\$\{\w+\}/g, "x"));

  const missing = files
    .filter((file) => file.startsWith("app/api/v1/") && file.endsWith("/route.ts"))
    .filter((file) => /export (async function|const) GET\b/.test(fs.readFileSync(file, "utf8")))
    .map((file) => file.slice("app/api/v1".length, -"/route.ts".length))
    .filter((route) => !Object.keys(NOT_PROBED).some((allowed) => route.startsWith(allowed)))
    .filter((route) => {
      const pattern = new RegExp(`^${route.replace(/\[[^\]]+\]/g, "[^/]+")}$`);
      return !probed.some((path) => pattern.test(path));
    });
  expect(missing).toEqual([]);
});
