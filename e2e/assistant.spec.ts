import { createServer, type Server } from "node:http";
import { expect, test } from "@playwright/test";

// The app asks its model at LOCAL_AI_URL; this file plays the model.
const PORT = 8799;
const stamp = Date.now().toString(36);
const FATHER = `Phạm Văn Cả ${stamp}`;
const CHILD = `Phạm Thị Út ${stamp}`;

interface Turn {
  role: string;
  content: string | null;
}
let server: Server;
const asked: Turn[][] = [];

const call = (id: string, name: string, args: object) => ({ id, type: "function", function: { name, arguments: JSON.stringify(args) } });

function reply(turns: Turn[]) {
  const last = turns.at(-1)!;
  if (last.role === "user" && last.content?.startsWith("Thêm")) {
    return {
      role: "assistant",
      content: null,
      tool_calls: [
        call("1", "propose_person", { full_name: FATHER, gender: "male", birth_year: "1940", death_year: 2010, death_month: 3, death_day: 10, death_date_is_lunar: true }),
        call("2", "propose_person", { full_name: CHILD, gender: "female", birth_year: 1970, parents: [FATHER] }),
      ],
    };
  }
  return { role: "assistant", content: last.role === "tool" ? "Mời bạn kiểm tra hai thẻ dưới đây." : `Đã đọc ${turns.length} tin.` };
}

test.beforeAll(async () => {
  server = createServer((request, response) => {
    let body = "";
    request.on("data", (part) => (body += part));
    request.on("end", () => {
      const { messages } = JSON.parse(body) as { messages: Turn[] };
      asked.push(messages);
      response.setHeader("Content-Type", "application/json");
      const slow = messages.at(-1)?.content?.startsWith("Chậm");
      setTimeout(() => response.end(JSON.stringify({ choices: [{ message: reply(messages) }], usage: { total_tokens: 10 } })), slow ? 1500 : 0);
    });
  });
  await new Promise<void>((done) => server.listen(PORT, "127.0.0.1", done));
});
test.afterAll(() => new Promise((done) => server.close(done)));

test("the assistant fills in a family and saves only what the user agrees to", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/dashboard");
  const open = () => page.getByRole("banner").getByRole("button", { name: "Trợ lý gia phả" }).click();
  await open();
  const panel = page.getByRole("dialog", { name: "Trợ lý gia phả" });
  await panel.getByRole("textbox").fill(`Thêm ông Cả và cô Út ${stamp}`);
  await panel.getByRole("button", { name: "Gửi" }).click();

  const father = panel.getByRole("article").filter({ hasText: `Thêm ${FATHER}` });
  const child = panel.getByRole("article").filter({ hasText: `Thêm ${CHILD}` });
  await expect(father).toContainText("10/3/2010");
  await expect(child.getByRole("button", { name: "Lưu" })).toBeDisabled();

  // Nothing is written before the user agrees.
  const token = (await page.context().cookies()).find((cookie) => cookie.name === "access_token")!.value;
  const people = async (name: string) => {
    const response = await page.request.get(`/api/v1/persons/search?q=${encodeURIComponent(name)}`, { headers: { Authorization: `Bearer ${token}` } });
    return (await response.text()).includes(`"full_name":"${name}"`); // the query itself is repeated in the answer
  };
  expect(await people(FATHER)).toBe(false);

  await panel.getByRole("button", { name: "Lưu cả 2 đề nghị" }).click();
  await expect(child.getByText("Đã lưu")).toBeVisible();
  expect(await people(FATHER)).toBe(true);
  await child.getByRole("link", { name: "Mở hồ sơ" }).click();
  await expect(page.getByRole("heading", { name: CHILD }).first()).toBeVisible();
  await expect(page.getByText(FATHER).first()).toBeVisible();

  // The talk is kept with what was saved, and goes on where it stopped.
  await page.goto("/dashboard");
  await open();
  await panel.getByRole("button", { name: "Các cuộc trò chuyện" }).click();
  await panel.getByRole("button", { name: `Thêm ông Cả và cô Út ${stamp}`, exact: true }).click();
  await expect(father.getByText("Đã lưu")).toBeVisible();
  await expect(child.getByText("Đã lưu")).toBeVisible();
  await panel.getByRole("textbox").fill("Cảm ơn");
  await panel.getByRole("button", { name: "Gửi" }).click();
  await expect(panel.getByText("Đã đọc 4 tin.")).toBeVisible();
  expect(asked.at(-1)![1].content).toContain(stamp);

  await panel.getByRole("button", { name: "Các cuộc trò chuyện" }).click();
  await panel.getByRole("button", { name: `Xóa cuộc trò chuyện Thêm ông Cả và cô Út ${stamp}` }).click();
  await expect(panel.getByText(stamp)).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("an answer does not land in another talk", async ({ page }) => {
  await page.goto("/dashboard");
  await page.getByRole("banner").getByRole("button", { name: "Trợ lý gia phả" }).click();
  const panel = page.getByRole("dialog", { name: "Trợ lý gia phả" });
  await panel.getByRole("textbox").fill(`Chậm ${stamp}`);
  const answered = page.waitForResponse((response) => response.url().endsWith("/ai/chat"));
  await panel.getByRole("button", { name: "Gửi" }).click();
  await panel.getByRole("button", { name: "Cuộc trò chuyện mới" }).click();
  await answered;
  await panel.getByRole("button", { name: "Các cuộc trò chuyện" }).click();
  await expect(panel.getByRole("button", { name: `Chậm ${stamp}`, exact: true })).toBeVisible();
  await panel.getByRole("button", { name: "Quay lại" }).click();
  await expect(panel.getByText("Đã đọc")).toHaveCount(0);
  await panel.getByRole("button", { name: "Các cuộc trò chuyện" }).click();
  await panel.getByRole("button", { name: `Xóa cuộc trò chuyện Chậm ${stamp}` }).click();
});

test("a talk belongs to the person who had it", async ({ request }) => {
  const login = async (email: string) => {
    const response = await request.post("/api/v1/auth/login", { data: { email, password: "Test12345!" } });
    return { Authorization: `Bearer ${((await response.json()) as { access_token: string }).access_token}` };
  };
  const mine = await login("test@test.com");
  const asking = await request.post("/api/v1/ai/chat", { headers: mine, data: { message: "Chào" } });
  expect(asking.status()).toBe(200);
  const { conversation_id } = (await asking.json()) as { conversation_id: string };
  const other = await login("admin@example.com");
  expect((await request.get(`/api/v1/ai/conversations/${conversation_id}`, { headers: other })).status()).toBeGreaterThanOrEqual(403);
  expect((await request.delete(`/api/v1/ai/conversations/${conversation_id}`, { headers: mine })).status()).toBe(200);
});
