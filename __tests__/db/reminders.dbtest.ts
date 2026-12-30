/** @jest-environment node */
import { todayInVietnam } from "@/lib/events/day";
import { NextRequest } from "next/server";
import { GET } from "@/app/api/cron/reminders/route";
import { getDb } from "@/lib/db";

// Two families on one server, against a real database; only fetch is faked.

const FAMILY_A = "a0000000-0000-4000-8000-0000000000a1";
const FAMILY_B = "a0000000-0000-4000-8000-0000000000b1";
const NOBODY = "00000000-0000-0000-0000-000000000000";
const USER = "a0000000-0000-4000-8000-000000000001";
const PERSON_A = "a0000000-0000-4000-8000-0000000000a2";
const PERSON_B = "a0000000-0000-4000-8000-0000000000b2";
const BRANCH_B = "a0000000-0000-4000-8000-0000000000b3";

const inDays = (days: number) => {
  const date = todayInVietnam();
  date.setDate(date.getDate() + days);
  return date;
};
const iso = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

interface Sent {
  url: string;
  body: string;
}
let sent: Sent[];
let mailWorks: boolean;

async function insert(table: string, row: object) {
  const { error } = await getDb().from(table).insert(row).execute();
  if (error) throw new Error(`${table}: ${error}`);
}

const run = async (secret = "test-cron-secret") => {
  const response = await GET(
    new NextRequest("http://localhost/api/cron/reminders", { headers: { authorization: `Bearer ${secret}` } }),
  );
  return { status: response.status, body: await response.json() };
};
const emails = () => sent.filter(({ url }) => url.includes("resend.com")).map(({ body }) => JSON.parse(body));

beforeEach(async () => {
  sent = [];
  mailWorks = true;
  process.env.RESEND_API_KEY = "re_test";
  jest.spyOn(global, "fetch").mockImplementation(async (url, init) => {
    sent.push({ url: String(url), body: String(init?.body) });
    const ok = mailWorks || !String(url).includes("resend.com");
    return new Response(JSON.stringify(ok ? { id: "1", ok: true } : { message: "down" }), { status: ok ? 200 : 500 });
  });

  const db = getDb();
  await db.from("reminder_logs").delete().neq("id", NOBODY).execute();
  await db.from("notification_settings").delete().neq("id", NOBODY).execute();
  await db.from("branch_bots").delete().eq("branch_id", BRANCH_B).execute();
  await db.from("families").delete().in("id", [FAMILY_A, FAMILY_B]).execute();

  const soon = inDays(3);
  for (const [id, name, person, recipient] of [
    [FAMILY_A, "Họ An", PERSON_A, "an@example.com"],
    [FAMILY_B, "Họ Bình", PERSON_B, "binh@example.com"],
  ]) {
    await insert("families", { id, name, slug: id, created_by: USER, status: "active" });
    await insert("persons", {
      id: person,
      family_id: id,
      full_name: `Người ${name}`,
      gender: "male",
      birth_year: 1990,
      birth_month: soon.getMonth() + 1,
      birth_day: soon.getDate(),
    });
    await insert("notification_settings", {
      family_id: id,
      enabled: true,
      days_before: [3],
      email_recipients: [recipient],
    });
  }
});

it("requires the cron secret", async () => {
  expect((await run("wrong")).status).toBe(401);
  expect(sent).toEqual([]);
});

it("tells each family about its own people only", async () => {
  expect((await run()).body).toMatchObject({ families: 2, sent: 2, errors: 0 });
  const byRecipient = Object.fromEntries(emails().map((email) => [email.to[0], email.html]));
  expect(Object.keys(byRecipient).sort()).toEqual(["an@example.com", "binh@example.com"]);
  expect(byRecipient["an@example.com"]).toContain("Người Họ An");
  expect(byRecipient["an@example.com"]).not.toContain("Họ Bình");
  expect(byRecipient["binh@example.com"]).not.toContain("Họ An");
});

it("does not repeat a reminder on the same day, but retries one that failed", async () => {
  mailWorks = false;
  expect((await run()).body).toMatchObject({ sent: 0, errors: 2 });
  mailWorks = true;
  expect((await run()).body).toMatchObject({ sent: 2 });
  expect((await run()).body).toMatchObject({ sent: 0, skipped_duplicate: 2 });

  const { data } = await getDb().from("reminder_logs").select("status").in("subject_id", [PERSON_A, PERSON_B]).execute();
  expect(new Set((data ?? []).map((row: { status: string }) => row.status))).toEqual(new Set(["failed", "sent"]));
});

it("ignores settings shared by the whole deployment", async () => {
  const db = getDb();
  await db.from("notification_settings").delete().neq("id", NOBODY).execute();
  await insert("notification_settings", { enabled: true, days_before: [3], email_recipients: ["all@example.com"] });
  expect((await run()).body).toMatchObject({ families: 0, sent: 0 });
  expect(sent).toEqual([]);
});

it("posts to the bots of the family's own branches", async () => {
  await insert("branches", { id: BRANCH_B, name: "Chi B", family_id: FAMILY_B });
  await insert("branch_bots", { branch_id: BRANCH_B, platform: "telegram", bot_token: "tok", chat_id: "1", is_active: true });
  await run();
  const messages = sent.filter(({ url }) => url.includes("telegram.org"));
  expect(messages).toHaveLength(1);
  expect(messages[0].body).toContain("Họ Bình");
  expect(messages[0].body).not.toContain("Họ An");
});

it("announces custom events once each and leaves out birthdays of the dead", async () => {
  const db = getDb();
  await db.from("persons").update({ is_deceased: true }).eq("id", PERSON_A).execute();
  for (const name of ["Họp <b>họ</b>", "Khánh thành"]) {
    await insert("custom_events", { name, event_date: iso(inDays(3)), family_id: FAMILY_A });
  }
  await run();
  const html = emails().find((email) => email.to[0] === "an@example.com").html;
  expect(html).toContain("Họp &lt;b&gt;họ&lt;/b&gt;");
  expect(html).toContain("Khánh thành");
  expect(html).not.toContain("Người Họ An");
  expect((await run()).body).toMatchObject({ sent: 0, skipped_duplicate: 3 });
});
