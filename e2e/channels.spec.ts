import { expect, test } from "@playwright/test";
import { pageOf } from "./sign-in";

const FAMILY = "00000000-0000-0000-0000-000000000002";
const TOKEN = "123456789:not-a-real-token-abcdefgh9876";
const stamp = Date.now().toString(36);

// Nothing is switched on here, so nothing is sent anywhere.
test("a family connects its own group, and sees its new events", async ({ browser }) => {
  const page = await pageOf(browser, "admin@example.com");
  await page.context().addCookies([{ name: "current_family_id", value: FAMILY, url: "http://localhost:8765" }]);
  await page.goto("/dashboard/settings");
  const telegram = page.getByRole("form", { name: "Telegram" });
  const told = telegram.getByRole("status");
  const save = telegram.getByRole("button", { name: "Lưu" });

  await telegram.getByLabel("Khóa của bot").fill("abc");
  await save.click();
  await expect(told).toContainText("Khóa của bot chưa đúng");
  await telegram.getByLabel("Mã nhóm (Chat ID)").fill("");
  await telegram.getByLabel("Khóa của bot").fill(TOKEN);
  await telegram.getByLabel("Gửi vào nhóm này").check();
  await save.click();
  await expect(told).toContainText("Hãy điền đủ thông tin");
  await telegram.getByLabel("Mã nhóm (Chat ID)").fill("-1001234567890");
  await telegram.getByLabel("Gửi vào nhóm này").uncheck();
  await save.click();
  await expect(told).toContainText("Đã lưu.");

  await page.reload({ waitUntil: "networkidle" });
  await expect(telegram.getByText("9876")).toBeVisible();
  await expect(telegram.getByLabel("Mã nhóm (Chat ID)")).toHaveValue("-1001234567890");
  expect(await page.content()).not.toContain("not-a-real-token");

  // The other family sees neither the group nor the event.
  const other = await pageOf(browser, "b@test.com");
  await other.goto("/dashboard/settings");
  await expect(other.getByRole("form", { name: "Telegram" }).getByLabel("Mã nhóm (Chat ID)")).toHaveValue("");

  const title = `Họp họ ${stamp}`;
  await page.goto("/dashboard/family-events");
  await page.getByRole("button", { name: "Thêm sự kiện" }).first().click();
  await page.getByLabel("Tiêu đề").fill(title);
  await page.getByLabel("Ngày diễn ra").fill("2027-02-10");
  await page.getByRole("button", { name: "Tạo sự kiện" }).click();
  await expect(page.getByText(title)).toBeVisible();
  const feed = async (who: typeof page, family: string) => {
    const token = (await who.context().cookies()).find(({ name }) => name === "access_token")!.value;
    return (await who.request.get("/api/v1/activity-feed", { headers: { Authorization: `Bearer ${token}`, "x-family-id": family } })).text();
  };
  expect(await feed(page, FAMILY)).toContain(title);
  expect(await feed(other, "00000000-0000-0000-0000-0000000000b2")).not.toContain(title);

  await page.goto("/dashboard/settings");
  await telegram.getByRole("button", { name: "Xóa" }).click();
  await expect(told).toContainText("Đã xóa.");
  await expect(telegram.getByText("9876")).toBeHidden();
  await page.context().close();
  await other.context().close();
});
