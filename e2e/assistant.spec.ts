import { createServer, type Server } from "node:http";
import { expect, test } from "@playwright/test";
import { pageOf, pick } from "./sign-in";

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

function reply(turns: Turn[]): { role: string; content: string | null; tool_calls?: Array<ReturnType<typeof call>> } {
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
  const group = last.role === "user" && /^Con cháu ông (.+) theo Công giáo$/.exec(last.content ?? "");
  if (group) return { role: "assistant", content: null, tool_calls: [call("3", "propose_group_change", { group: { descendants_of: group[1] }, set: { religion: "Công giáo" } })] };
  return { role: "assistant", content: last.role === "tool" ? "Mời bạn kiểm tra hai thẻ dưới đây." : `Đã đọc ${turns.length} tin.` };
}

test.beforeAll(async () => {
  server = createServer((request, response) => {
    let body = "";
    request.on("data", (part) => (body += part));
    request.on("end", () => {
      if (request.url?.endsWith("/models")) return void response.end(JSON.stringify({ data: [{ id: "cx/one" }, { id: "cx/two" }] }));
      const { messages, stream } = JSON.parse(body) as { messages: Turn[]; stream?: boolean };
      asked.push(messages);
      const slow = messages.at(-1)?.content?.startsWith("Chậm");
      const message = reply(messages);
      setTimeout(() => {
        if (!stream) {
          response.setHeader("Content-Type", "application/json");
          return void response.end(JSON.stringify({ choices: [{ message }], usage: { total_tokens: 10 } }));
        }
        // As the services that answer in pieces do: the words a few at a time, the tool calls in one piece.
        response.setHeader("Content-Type", "text/event-stream");
        const send = (chunk: object) => response.write(`data: ${JSON.stringify(chunk)}\n\n`);
        for (const piece of Array.from({ length: Math.ceil((message.content ?? "").length / 6) }, (_, index) => (message.content ?? "").slice(index * 6, index * 6 + 6))) send({ choices: [{ delta: { content: piece } }] });
        if (message.tool_calls) send({ choices: [{ delta: { tool_calls: message.tool_calls.map((call, index) => ({ index, ...call })) } }] });
        send({ choices: [{ delta: {}, finish_reason: message.tool_calls ? "tool_calls" : "stop" }], usage: { total_tokens: 10 } });
        response.end("data: [DONE]\n\n");
      }, slow ? 1500 : 0);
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

test("one fact is written for all descendants, without those left out, and can be undone", async ({ page }) => {
  const [root, son, grandson] = ["Tổ", "Hai", "Ba"].map((name) => `Lương Văn ${name} ${stamp}`);
  await page.goto("/dashboard");
  const token = (await page.context().cookies()).find((cookie) => cookie.name === "access_token")!.value;
  const headers = { Authorization: `Bearer ${token}` };
  const ids: string[] = [];
  for (const full_name of [root, son, grandson]) {
    const response = await page.request.post("/api/v1/persons", { headers, data: { full_name, gender: "male", is_deceased: true, ...(ids.length > 0 && { parent_ids: [ids.at(-1)] }) } });
    expect(response.ok()).toBe(true);
    ids.push(((await response.json()) as { person: { id: string } }).person.id);
  }
  const faiths = () => Promise.all(ids.map(async (id) => ((await (await page.request.get(`/api/v1/persons/${id}`, { headers })).json()) as { person: { religion: string | null } }).person.religion));
  try {
    await page.getByRole("banner").getByRole("button", { name: "Trợ lý gia phả" }).click();
    const panel = page.getByRole("dialog", { name: "Trợ lý gia phả" });
    await panel.getByRole("textbox").fill(`Con cháu ông ${root} theo Công giáo`);
    await panel.getByRole("button", { name: "Gửi" }).click();
    const card = panel.getByRole("article").filter({ hasText: "Sửa 3 người" });
    await expect(card.getByRole("checkbox")).toHaveCount(3);
    await card.getByRole("checkbox", { name: new RegExp(`^${son}`) }).uncheck();
    expect(await faiths()).toEqual([null, null, null]);
    await card.getByRole("button", { name: "Lưu (2)" }).click();
    await expect(card.getByText("Đã lưu 2 người")).toBeVisible();
    expect(await faiths()).toEqual(["catholic", null, "catholic"]);
    await card.getByRole("button", { name: "Hoàn tác" }).click();
    await expect(card.getByText("Đã hoàn tác 2 người")).toBeVisible();
    expect(await faiths()).toEqual([null, null, null]);

    const member = await page.request.post("/api/v1/auth/login", { data: { email: "b@test.com", password: "Test12345!" } });
    const stranger = { Authorization: `Bearer ${((await member.json()) as { access_token: string }).access_token}` };
    const tried = await page.request.post("/api/v1/persons/corrections", { headers: stranger, data: { rows: [{ id: ids[0], fields: { religion: "buddhist" }, before: { religion: null } }] } });
    if (tried.ok()) expect(((await tried.json()) as { saved: string[] }).saved).toEqual([]);
    expect((await faiths())[0]).toBeNull();
  } finally {
    for (const id of ids.reverse()) await page.request.delete(`/api/v1/persons/${id}`, { headers });
  }
});

test("an answer does not land in another talk", async ({ page }) => {
  await page.goto("/dashboard");
  await page.getByRole("banner").getByRole("button", { name: "Trợ lý gia phả" }).click();
  const panel = page.getByRole("dialog", { name: "Trợ lý gia phả" });
  await panel.getByRole("textbox").fill(`Chậm ${stamp}`);
  const answered = page.waitForResponse((response) => response.url().endsWith("/ai/chat"));
  await panel.getByRole("button", { name: "Gửi" }).click();
  await panel.getByRole("button", { name: "Cuộc trò chuyện mới" }).click();
  // The answer comes in pieces: the talk is stored once the last has come.
  await (await answered).finished();
  await panel.getByRole("button", { name: "Các cuộc trò chuyện" }).click();
  await expect(panel.getByRole("button", { name: `Chậm ${stamp}`, exact: true })).toBeVisible();
  await panel.getByRole("button", { name: "Quay lại" }).click();
  await expect(panel.getByText("Đã đọc")).toHaveCount(0);
  await panel.getByRole("button", { name: "Các cuộc trò chuyện" }).click();
  await panel.getByRole("button", { name: `Xóa cuộc trò chuyện Chậm ${stamp}` }).click();
});

test("the talk goes on from page to page, and commands are answered without a model", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/dashboard");
  await page.getByRole("banner").getByRole("button", { name: "Trợ lý gia phả" }).click();
  const panel = page.getByRole("dialog", { name: "Trợ lý gia phả" });
  const field = panel.getByRole("textbox");
  const before = asked.length;
  await field.fill("/s");
  await panel.getByRole("button", { name: /\/so/ }).click();
  await panel.getByRole("button", { name: "Gửi" }).click();
  await expect(panel.getByText(/\d+ người: \d+ nam/)).toBeVisible();
  await field.fill(`/nho Nhà thờ họ ở đầu làng ${stamp}`);
  await panel.getByRole("button", { name: "Gửi" }).click();
  await expect(panel.getByText(/^Đã nhớ/)).toBeVisible();
  expect(asked).toHaveLength(before);

  // Another page, with the panel beside it.
  await page.getByRole("complementary").getByRole("link", { name: "Thành viên" }).first().click();
  await expect(page).toHaveURL(/\/dashboard\/members/);
  await expect(panel.getByText(/\d+ người: \d+ nam/)).toBeVisible();
  await panel.getByRole("button", { name: "Thu nhỏ trợ lý" }).click();
  await expect(panel).toBeHidden();
  // Folded into the bubble, which opens the same talk again.
  await page.getByTestId("assistant-bubble").click();
  await expect(panel.getByText(/\d+ người: \d+ nam/)).toBeVisible();
  // After a reload, and on a page of another layout, the talk comes back.
  await page.goto("/community");
  await page.getByTestId("assistant-bubble").click();
  await expect(panel.getByText(/\d+ người: \d+ nam/)).toBeVisible();
  await page.goto("/dashboard");
  await page.getByTestId("assistant-bubble").click();

  // What was remembered is told to our own model, and can be deleted.
  await field.fill("Chào");
  await panel.getByRole("button", { name: "Gửi" }).click();
  await expect(panel.getByText("Đã đọc")).toBeVisible();
  expect(asked.at(-1)![0].content).toContain(`Nhà thờ họ ở đầu làng ${stamp}`);
  await panel.getByRole("button", { name: "Các cuộc trò chuyện" }).click();
  await panel.getByRole("button", { name: `Xóa điều đã nhớ: Nhà thờ họ ở đầu làng ${stamp}` }).click();
  await expect(panel.getByText(`Nhà thờ họ ở đầu làng ${stamp}`)).toHaveCount(0);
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

// Here, not in a file of its own: it changes the model the tests above ask.
test("the super admin sets the model and its key in the app", async ({ browser, page: member }) => {
  await member.goto("/admin/ai-settings");
  await expect(member).toHaveURL(/\/dashboard$/);
  const refused = await member.request.post("/api/admin/platform-ai", { data: { local: { baseUrl: "http://localhost:1", model: "" } } });
  expect(refused.status()).toBe(403);

  const other = createServer((request, response) => {
    request.resume();
    response.statusCode = request.headers.authorization === "Bearer right-key-9876" ? 200 : 401;
    response.end(JSON.stringify(request.url === "/v1/models" ? { data: [{ id: "cx/small" }, { id: "cx/big" }] } : { choices: [{ message: { role: "assistant", content: "được" } }] }));
  });
  await new Promise<void>((done) => other.listen(8798, "127.0.0.1", done));
  const page = await pageOf(browser, "super@test.com");
  try {
    await page.goto("/admin/ai-settings");
    const card = page.getByRole("form", { name: "Mô hình trên máy riêng" });
    const key = card.getByLabel("Khóa truy cập (API key)");
    await card.getByLabel("Địa chỉ").fill("http://127.0.0.1:8798/v1");
    await key.fill("wrong");
    await card.getByRole("button", { name: "Lưu cài đặt" }).click();
    await expect(card.getByRole("status")).toContainText("Đã lưu");
    await card.getByRole("button", { name: "Thử kết nối" }).click();
    await expect(card.getByRole("status")).toContainText("Khóa chưa đúng");
    await key.fill("right-key-9876");
    await card.getByRole("button", { name: "Lưu cài đặt" }).click();
    await expect(card.getByRole("status")).toContainText("Đã lưu");
    await card.getByRole("button", { name: "Thử kết nối" }).click();
    await expect(card.getByRole("status")).toContainText("Kết nối tốt");

    await pick(card.getByLabel("Mô hình có ở địa chỉ này (2)"), "cx/big");
    await expect(card.getByLabel("Tên mô hình")).toHaveValue("cx/big");

    await page.reload({ waitUntil: "networkidle" });
    expect(await page.content()).not.toContain("right-key");
    await expect(card.getByText("9876")).toBeVisible();
  } finally {
    // The other tests' model, with the key of the server's settings.
    const token = (await page.context().cookies()).find(({ name }) => name === "access_token")!.value;
    const reset = await page.request.post("/api/admin/platform-ai", { headers: { Authorization: `Bearer ${token}` }, data: { local: { baseUrl: "http://127.0.0.1:8799/v1", model: "", apiKey: null } } });
    expect(reset.ok()).toBe(true);
    await page.context().close();
    other.close();
  }
});

test("a family uses its own model, on a private address only when the operator entered it too", async ({ browser }) => {
  const page = await pageOf(browser, "admin@example.com");
  await page.goto("/dashboard/settings/ai-chat");
  const form = page.getByRole("form", { name: "Mô hình riêng của dòng họ" });
  await form.getByLabel("Nhà cung cấp").selectOption("custom");
  await form.getByLabel("Tên mô hình").fill("cx/one");
  const save = async (address: string) => {
    await form.getByLabel("Địa chỉ").fill(address);
    await form.getByLabel(/Khóa truy cập/).fill("sk-test-9876");
    await form.getByRole("button", { name: "Lưu cài đặt" }).click();
    await expect(form.getByText("Đã lưu cài đặt.")).toBeVisible();
    await form.getByRole("button", { name: "Thử kết nối" }).click();
  };
  try {
    await save("http://127.0.0.1:6379/v1");
    await expect(form.getByText("Địa chỉ này nằm trong mạng nội bộ")).toBeVisible();
    await save(`http://127.0.0.1:${PORT}/v1`);
    await expect(form.getByText("Kết nối tốt")).toBeVisible();
    await pick(form.getByLabel("Mô hình có ở địa chỉ này (2)"), "cx/two");
    await page.reload({ waitUntil: "networkidle" });
    await expect(form.getByText("kết thúc bằng ....9876")).toBeVisible();
  } finally {
    await form.getByRole("button", { name: "Xóa khóa" }).click();
    await expect(form.getByText("Đã xóa khóa đã lưu.")).toBeVisible();
  }
});

test("the bubble is moved, and the window is made larger and smaller", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/dashboard");
  const bubble = page.getByTestId("assistant-bubble");
  const box = (await bubble.boundingBox())!;
  expect(box.x).toBeGreaterThan(640);
  // Dragged to the left half, it rests against the left side, there after a reload too.
  await page.mouse.move(box.x + 28, box.y + 28);
  await page.mouse.down();
  await page.mouse.move(300, 400, { steps: 8 });
  await page.mouse.up();
  await expect.poll(async () => (await bubble.boundingBox())!.x).toBeLessThan(100);
  await page.reload();
  await expect.poll(async () => (await bubble.boundingBox())!.x).toBeLessThan(100);
  await bubble.focus();
  await page.keyboard.press("ArrowRight");
  await expect.poll(async () => (await bubble.boundingBox())!.x).toBeGreaterThan(640);

  await bubble.click();
  const panel = page.getByRole("dialog", { name: "Trợ lý gia phả" });
  const small = (await panel.boundingBox())!;
  expect(small.height).toBeLessThan(900);
  await panel.getByRole("button", { name: "Phóng to trợ lý" }).click();
  await expect.poll(async () => (await panel.boundingBox())!.height).toBeGreaterThanOrEqual(890);
  await panel.getByRole("button", { name: "Thu về cửa sổ nhỏ" }).click();
  await expect.poll(async () => (await panel.boundingBox())!.height).toBeLessThan(900);
  // Moved by its title.
  const header = panel.locator("header");
  const at = (await header.boundingBox())!;
  await page.mouse.move(at.x + 120, at.y + 20);
  await page.mouse.down();
  await page.mouse.move(at.x - 280, at.y - 60, { steps: 8 });
  await page.mouse.up();
  await expect.poll(async () => (await panel.boundingBox())!.x).toBeLessThan(small.x - 200);
  await panel.getByRole("button", { name: "Thu nhỏ trợ lý" }).click();
  await expect(bubble).toBeVisible();
});

test("on a phone the talk is kept in the bubble while another page is open", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/dashboard");
  const bubble = page.getByTestId("assistant-bubble");
  const box = (await bubble.boundingBox())!;
  // Above the menu at the bottom, and wide enough for a thumb.
  expect(box.y + box.height).toBeLessThan(844 - 60);
  expect(box.width).toBeGreaterThanOrEqual(44);
  await bubble.click();
  const panel = page.getByRole("dialog", { name: "Trợ lý gia phả" });
  await panel.getByRole("textbox").fill("/s");
  await panel.getByRole("button", { name: /\/so/ }).click();
  await panel.getByRole("button", { name: "Gửi" }).click();
  await expect(panel.getByText(/\d+ người: \d+ nam/)).toBeVisible();
  await panel.getByRole("button", { name: "Phóng to trợ lý" }).click();
  await expect.poll(async () => (await panel.boundingBox())!.height).toBeGreaterThanOrEqual(840);
  await panel.getByRole("button", { name: "Thu về cửa sổ nhỏ" }).click();
  await page.goto("/dashboard/members");
  await page.getByTestId("assistant-bubble").click();
  await expect(panel.getByText(/\d+ người: \d+ nam/)).toBeVisible();
});

test("a photo of a family book is read, and what it says goes with the question", async ({ page }) => {
  const sharp = (await import("sharp")).default;
  const photo = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="640" height="160"><rect width="100%" height="100%" fill="#fff"/><text x="20" y="100" font-size="56" font-family="sans-serif">NGUYEN VAN TO</text></svg>`)).png().toBuffer();
  await page.goto("/dashboard");
  await page.getByRole("banner").getByRole("button", { name: "Trợ lý gia phả" }).click();
  const panel = page.getByRole("dialog", { name: "Trợ lý gia phả" });
  await panel.getByTestId("assistant-picture").setInputFiles({ name: "trang.png", mimeType: "image/png", buffer: photo });
  await expect(panel.getByRole("img", { name: "Ảnh sẽ gửi kèm" })).toBeVisible();
  await panel.getByRole("textbox").fill("Đây là trang gia phả");
  await panel.getByRole("button", { name: "Gửi" }).click();
  // The server reads it with the program it brings along; where that is missing, the question and the photo stay to be sent again.
  const read = panel.getByText("Chữ đọc được từ ảnh");
  const none = panel.getByRole("alert").filter({ hasText: "Chưa có cách đọc ảnh ở đây" });
  await expect(read.or(none)).toBeVisible({ timeout: 45_000 });
  if (await read.isVisible()) {
    await expect(panel.getByRole("img", { name: "Ảnh đã gửi" })).toBeVisible();
    await expect(panel.getByText(/^Đã đọc/)).toBeVisible();
    expect(asked.at(-1)!.at(-1)!.content).toContain("[Chữ đọc từ ảnh]");
  } else {
    await expect(panel.getByRole("img", { name: "Ảnh sẽ gửi kèm" })).toBeVisible();
    await expect(panel.getByRole("textbox")).toHaveValue("Đây là trang gia phả");
  }
});

test("the assistant offers to listen, in the browser or on the device", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "Chromium has both ways of listening");
  const response = await page.goto("/dashboard");
  expect(response?.headers()["permissions-policy"]).toContain("microphone=(self)");
  await page.getByRole("banner").getByRole("button", { name: "Trợ lý gia phả" }).click();
  const panel = page.getByRole("dialog", { name: "Trợ lý gia phả" });
  await panel.getByRole("button", { name: "Nói thay gõ" }).click();
  await expect(panel.getByRole("button", { name: /Nghe bằng trình duyệt/ })).toBeVisible();
  await expect(panel.getByRole("button", { name: /Nghe ngay trên máy/ })).toBeVisible();
  expect((await page.request.get("/tinyasr/worker.js")).ok()).toBe(true);
  expect((await page.request.get("/tinyasr/mic.js")).ok()).toBe(true);
});
