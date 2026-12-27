/** @jest-environment node */
import { NextRequest } from "next/server";
import { LocalAuthProvider } from "@/lib/auth/local-auth";
import { hashRefreshToken } from "@/lib/auth/refresh-tokens";
import { getDb } from "@/lib/db";
import { getRedis } from "@/lib/redis/client";
import { DELETE as endDevice, GET as listDevices } from "@/app/api/v1/auth/sessions/route";
import { POST as logout } from "@/app/api/v1/auth/logout/route";

jest.setTimeout(20_000);

const USER = "test@test.com"; // from the sample data
const auth = new LocalAuthProvider();

async function signIn() {
  const { accessToken, refreshToken } = await auth.signIn(USER, "Test12345!");
  return { accessToken: accessToken!, refreshToken: refreshToken! };
}

const request = (method: string, token: string, body?: object) =>
  new NextRequest("http://localhost/api/v1/auth/sessions", {
    method,
    headers: { authorization: `Bearer ${token}` },
    body: body && JSON.stringify(body),
  });

async function devices(token: string): Promise<{ id: string }[]> {
  const body = await (await listDevices(request("GET", token))).json();
  return body.sessions ?? body.data ?? body;
}

afterAll(() => getRedis().quit());

beforeEach(async () => {
  await getDb().from("auth_sessions").delete().neq("user_id", "00000000-0000-0000-0000-00000000ffff").execute();
});

it("renews a session once per token, however many people are signed in", async () => {
  const { refreshToken } = await signIn();
  const { data: user } = await getDb().from("auth_users").select("id").eq("email", USER).single();
  const others = Array.from({ length: 300 }, (_, i) => ({
    user_id: user.id,
    token_hash: `other-${Date.now()}-${i}`,
    expires_at: new Date(Date.now() + 1e8).toISOString(),
  }));
  await getDb().from("refresh_tokens").insert(others).execute();

  const started = Date.now();
  const renewed = await auth.refreshToken(refreshToken);
  expect(Date.now() - started).toBeLessThan(1000);
  expect(renewed.refreshToken).toBeTruthy();
  expect(await auth.refreshToken(refreshToken)).toEqual({ error: "Invalid refresh token" });
  expect((await auth.refreshToken(renewed.refreshToken!)).accessToken).toBeTruthy();
  await getDb().from("refresh_tokens").delete().in("token_hash", others.map((row) => row.token_hash)).execute();
});

it("signs a device out for good, also after it renewed its session", async () => {
  const mine = await signIn();
  const [{ id: myId }] = await devices(mine.accessToken);
  const lost = await signIn();
  const renewed = await auth.refreshToken(lost.refreshToken);
  const listed = await devices(mine.accessToken);
  expect(listed).toHaveLength(2);

  const lostId = listed.find(({ id }) => id !== myId)!.id;
  expect((await endDevice(request("DELETE", mine.accessToken, { sessionId: lostId }))).status).toBe(200);
  expect(await auth.refreshToken(renewed.refreshToken!)).toEqual({ error: "Invalid refresh token" });
  expect((await auth.refreshToken(mine.refreshToken)).accessToken).toBeTruthy();
});

it("ends the session on logout and refuses an expired token", async () => {
  const { accessToken, refreshToken } = await signIn();
  await logout(request("POST", accessToken, { refresh_token: refreshToken }));
  expect(await auth.refreshToken(refreshToken)).toEqual({ error: "Invalid refresh token" });

  const late = await signIn();
  await getDb().from("refresh_tokens").update({ expires_at: new Date(Date.now() - 1000).toISOString() }).eq("token_hash", hashRefreshToken(late.refreshToken)).execute();
  expect(await auth.refreshToken(late.refreshToken)).toEqual({ error: "Invalid refresh token" });
});
