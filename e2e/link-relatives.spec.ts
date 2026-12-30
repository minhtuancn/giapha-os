import { expect, test, type Page } from "@playwright/test";

// Signed in through auth.setup.ts as an editor of the sample family.

const stamp = Date.now().toString(36);
const NAMES = { father: `Cha ${stamp}`, mother: `Mẹ ${stamp}`, first: `Con Đầu ${stamp}`, second: `Con Út ${stamp}` };

/** Adds a member through the form, as a user does when someone is missing. */
async function add(page: Page, name: string, gender: string, birthYear: number) {
  const token = (await page.context().cookies()).find((c) => c.name === "access_token")?.value;
  const family = (await page.context().cookies()).find((c) => c.name === "current_family_id")?.value;
  const res = await page.request.post("/api/v1/persons", {
    headers: { Authorization: `Bearer ${token}`, ...(family ? { "x-family-id": family } : {}) },
    data: { full_name: name, gender, birth_year: birthYear },
  });
  expect(res.status()).toBe(201);
}

test("puts a family together on a phone", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/dashboard/link-relatives");
  await add(page, NAMES.father, "male", 1950);
  await add(page, NAMES.mother, "female", 1955);
  await add(page, NAMES.first, "male", 1980);
  await add(page, NAMES.second, "female", 1985);

  await page.reload({ waitUntil: "networkidle" });
  const role = (name: string) => page.getByRole("group", { name, exact: true });
  await page.getByRole("searchbox").fill(`cha ${stamp}`); // no accents needed
  await page.getByRole("button", { name: NAMES.father }).click();

  await page.getByRole("button", { name: "+ Chọn vợ hoặc chồng" }).click();
  await page.getByRole("searchbox").fill(`me ${stamp}`);
  await role("Vợ, chồng").getByRole("button", { name: NAMES.mother }).click();
  await expect(role("Vợ, chồng").getByText(NAMES.mother)).toBeVisible();

  await page.getByRole("button", { name: "+ Chọn các con" }).click();
  await page.getByRole("searchbox").fill(stamp);
  await page.getByRole("checkbox", { name: NAMES.first }).check();
  await page.getByRole("checkbox", { name: NAMES.second }).check();
  await page.getByRole("button", { name: "Nối 2 người con" }).click();
  await expect(role("Các con").getByRole("listitem")).toHaveCount(2);
  await expect(page.getByRole("status")).toContainText("Đã lưu.");

  // Both parents were saved for each child, and the choice survives a reload.
  await page.reload({ waitUntil: "networkidle" });
  await page.getByRole("button", { name: /^Tất cả/ }).click();
  await page.getByRole("searchbox").fill(stamp);
  await page.getByRole("button", { name: NAMES.second }).click();
  await expect(role("Cha").getByText(NAMES.father)).toBeVisible();
  await expect(role("Mẹ").getByText(NAMES.mother)).toBeVisible();

  // Taking a link away asks first.
  await page.getByRole("button", { name: `Bỏ nối ${NAMES.mother}` }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Bỏ nối", exact: true }).click();
  await expect(role("Mẹ").getByText(NAMES.mother)).toHaveCount(0);
  await page.getByRole("button", { name: "+ Chọn mẹ" }).click();
  await expect(role("Mẹ").getByRole("button", { name: NAMES.mother })).toContainText("vợ của cha");
  expect(errors).toEqual([]);
});
