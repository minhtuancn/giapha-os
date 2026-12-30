import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { expect, test } from "@playwright/test";
import { pageOf } from "./sign-in";

// The second family of seed-isolation.sql.
const FAMILY_B = "00000000-0000-0000-0000-0000000000b2";
const FAMILY = "00000000-0000-0000-0000-000000000002";
const stamp = Date.now().toString(36);

const connect = async (address: string, key: string) => {
  const client = new Client({ name: "test", version: "1" });
  await client.connect(new StreamableHTTPClientTransport(new URL(address), { requestInit: { headers: { Authorization: `Bearer ${key}` } } }));
  return client;
};
const ask = async (client: Client, name: string, args: Record<string, unknown>) => ((await client.callTool({ name, arguments: args })).content as Array<{ text: string }>)[0].text;

test("an AI app reads the family with a key until the key is taken back", async ({ browser }) => {
  const page = await pageOf(browser, "admin@example.com");
  const token = (await page.context().cookies()).find(({ name }) => name === "access_token")!.value;
  const headers = { Authorization: `Bearer ${token}`, "x-family-id": FAMILY };
  await page.addInitScript((id) => localStorage.setItem("current_family_id", id), FAMILY_B); // a leftover of another family
  await page.context().addCookies([{ name: "current_family_id", value: FAMILY, url: "http://localhost:8765" }]);
  const [dead, alive] = [`Hoàng Văn Mất ${stamp}`, `Hoàng Văn Còn ${stamp}`];
  for (const [full_name, is_deceased] of [[dead, true], [alive, false]] as const) {
    const made = await page.request.post("/api/v1/persons", { headers, data: { full_name, gender: "male", is_deceased } });
    expect(made.ok(), await made.text()).toBe(true);
  }

  await page.goto("/dashboard/settings");
  await page.getByRole("link", { name: /Kết nối ứng dụng AI/ }).click();
  const make = async (name: string, living: boolean) => {
    await page.getByLabel("Tên để bạn nhớ").fill(name);
    if (living) await page.getByLabel(/Cho đọc cả người còn sống/).check();
    await page.getByRole("button", { name: "Tạo khóa" }).click();
    await expect(page.getByRole("listitem").filter({ hasText: name })).toBeVisible();
    const [address, key] = await page.getByRole("region", { name: /chỉ hiện một lần/ }).locator("pre").allTextContents();
    return { address, key };
  };
  const first = await make(`Kín ${stamp}`, false);
  const client = await connect(first.address, first.key);
  const { tools } = await client.listTools();
  expect(tools.map(({ name }) => name)).toContain("find_person");
  expect(tools.filter(({ name }) => name.startsWith("propose"))).toEqual([]);
  const told = await ask(client, "find_person", { name: stamp });
  expect(told).toContain(dead);
  expect(told).not.toContain(alive);
  expect((await client.callTool({ name: "propose_person", arguments: { full_name: "X", gender: "male" } })).isError).toBe(true);

  const second = await make(`Mở ${stamp}`, true);
  expect(second.key).not.toBe(first.key);
  expect(await ask(await connect(second.address, second.key), "find_person", { name: stamp })).toContain(alive);

  // The key is shown once, and closes when it is taken back.
  await page.reload({ waitUntil: "networkidle" });
  await expect(page.getByText(second.key)).toHaveCount(0);
  for (const name of [`Kín ${stamp}`, `Mở ${stamp}`]) {
    await page.getByRole("button", { name: `Thu hồi ${name}` }).click();
    await expect(page.getByRole("listitem").filter({ hasText: name })).toHaveCount(0);
  }
  await expect(client.listTools()).rejects.toThrow();
  expect((await page.request.post("/api/mcp", { data: {} })).status()).toBe(401);
  await page.context().close();
});

test("only those who run the family may make keys", async ({ page }) => {
  const token = (await page.context().cookies()).find(({ name }) => name === "access_token")!.value;
  expect((await page.request.post("/api/v1/api-keys", { headers: { Authorization: `Bearer ${token}` }, data: { name: "x" } })).status()).toBe(403);
  await page.goto("/dashboard/settings/connections");
  await expect(page).toHaveURL(/\/dashboard$/);
});

test("a key opens its own family only, and only while it may be used", async ({ browser }) => {
  const page = await pageOf(browser, "admin@example.com");
  const token = (await page.context().cookies()).find(({ name }) => name === "access_token")!.value;
  const headers = { Authorization: `Bearer ${token}` };
  const made = await page.request.post("/api/v1/admin/api-keys", { headers, data: { family_id: FAMILY_B, name: `Họ khác ${stamp}`, quota_limit: 5 } });
  const { plainKey } = (await made.json()) as { plainKey: string };
  // Of the five uses, connecting takes two.
  const client = await connect("http://localhost:8765/api/mcp", plainKey);
  expect(await ask(client, "find_person", { name: "Father" })).toContain('"count":1');
  expect(await ask(client, "find_person", { name: "Nguyễn" })).toContain('"count":0');
  await client.listTools();
  await expect(client.listTools()).rejects.toThrow(/limit/);
  await page.context().close();
});
