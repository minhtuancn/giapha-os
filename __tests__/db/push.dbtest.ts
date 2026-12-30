/** @jest-environment node */
import { getDb } from "@/lib/db";
import { sendPushToUsers } from "@/lib/notifications/push";
import { generateKeyPairSync } from "crypto";

// Making a key pair takes seconds on a busy machine.
jest.setTimeout(20_000);

const USER = "00000000-0000-0000-0000-000000000001"; // from the sample data

it("sends to the user's active devices and drops the ones Firebase no longer knows", async () => {
  const { privateKey } = generateKeyPairSync("rsa", {
    modulusLength: 2048,
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
    publicKeyEncoding: { type: "spki", format: "pem" },
  });
  const db = getDb();
  await db.from("notification_tokens").delete().eq("user_id", USER).execute();
  for (const token of ["good", "gone"]) {
    const { error } = await db
      .from("notification_tokens")
      .insert({ user_id: USER, token, platform: "web", is_active: true })
      .execute();
    if (error) throw new Error(error);
  }

  const calls: { url: string; init?: RequestInit }[] = [];
  jest.spyOn(global, "fetch").mockImplementation(async (input, init) => {
    const url = String(input);
    calls.push({ url, init });
    if (url.includes("oauth2")) return Response.json({ access_token: "ya29", expires_in: 3600 });
    return String(init?.body).includes('"gone"')
      ? Response.json({ error: { status: "NOT_FOUND" } }, { status: 404 })
      : Response.json({ name: "projects/p/messages/1" });
  });

  delete process.env.FIREBASE_SERVICE_ACCOUNT;
  expect(await sendPushToUsers([USER], { title: "T", body: "B" })).toMatchObject({ configured: false, sent: 0 });
  expect(calls).toEqual([]);

  process.env.FIREBASE_SERVICE_ACCOUNT = JSON.stringify({
    project_id: "p",
    client_email: "a@p.iam.gserviceaccount.com",
    private_key: privateKey,
  });
  expect(await sendPushToUsers([USER], { title: "T", body: "B" })).toMatchObject({ configured: true, sent: 1, failed: 1 });
  const push = calls.find(({ url }) => url === "https://fcm.googleapis.com/v1/projects/p/messages:send");
  expect(new Headers(push?.init?.headers).get("authorization")).toBe("Bearer ya29");

  const { data } = await db.from("notification_tokens").select("token, is_active").eq("user_id", USER).execute();
  expect(Object.fromEntries((data ?? []).map((row: { token: string; is_active: boolean }) => [row.token, row.is_active])))
    .toEqual({ good: true, gone: false });
});
