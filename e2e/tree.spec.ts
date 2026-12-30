import { expect, test, type Page } from "@playwright/test";

const TREE = "/f/gia-pha-nguyen/tree";
const canvas = (page: Page) => page.getByRole("region", { name: /^Cây của/ });
const person = (page: Page, name: string) => canvas(page).getByRole("button", { name: new RegExp(name) }).first();

/** Whether the middle of an element can be seen, not only whether it exists. */
async function onScreen(page: Page, name: string) {
  const box = await person(page, name).boundingBox();
  const frame = await canvas(page).boundingBox();
  // The tree is drawn anew once it knows the size of the screen.
  if (!box || !frame) return false;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  return x > frame.x && x < frame.x + frame.width && y > frame.y && y < frame.y + frame.height;
}

test("the menu opens the tree of the family at once", async ({ page }) => {
  await page.goto("/dashboard/tree");
  await expect(page).toHaveURL(/\/f\/gia-pha-nguyen\/tree/);
  await expect(person(page, "Nguyễn Cụ Kỵ")).toBeVisible();
});

for (const [view, name] of [["tree", "Sơ đồ cây"], ["mindmap", "Sơ đồ tư duy"], ["bubble", "Bong bóng"]]) {
  test(`${name}: the founder is on screen on a phone, and the whole tree after one tap`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(`${TREE}?view=${view}`);
    await expect(page.getByRole("button", { name, exact: true })).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("button", { name, exact: true }).getByText(name)).toBeVisible();
    await expect.poll(() => onScreen(page, "Nguyễn Cụ Kỵ")).toBe(true);

    await page.getByRole("button", { name: "Toàn cây" }).click();
    const frame = (await canvas(page).boundingBox())!;
    const drawn = (await page.locator("#export-container").boundingBox())!;
    expect(drawn.width).toBeLessThanOrEqual(frame.width);
    expect(drawn.height).toBeLessThanOrEqual(frame.height);
  });
}

test("the tree can be dragged and enlarged, without opening the person under the finger", async ({ page }) => {
  await page.goto(`${TREE}?view=mindmap`);
  const founder = person(page, "Nguyễn Cụ Kỵ");
  // The tree is drawn again once it knows its size: wait until it stands still.
  let last = "";
  await expect.poll(async () => {
    const now = JSON.stringify(await founder.boundingBox());
    const still = now !== "null" && now === last;
    last = now;
    return still;
  }).toBe(true);
  const before = (await founder.boundingBox())!;
  await page.mouse.move(before.x + 20, before.y + 10);
  await page.mouse.down();
  await page.mouse.move(before.x + 90, before.y + 50, { steps: 4 });
  await page.mouse.up();
  const after = (await founder.boundingBox())!;
  expect(Math.round(after.x - before.x)).toBe(70);
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await page.getByRole("button", { name: "Phóng to" }).click();
  expect((await founder.boundingBox())!.width).toBeGreaterThan(after.width * 1.2);
});

test("a tap on a person offers new relatives, who join the tree", async ({ page }) => {
  // Another name each time: a second try finds the first child still there.
  const name = `Nguyễn Con Mới ${Date.now().toString(36)}`;
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto(`${TREE}?view=mindmap`);
  await person(page, "Nguyễn Cụ Kỵ").click();
  const card = page.getByRole("dialog", { name: "Nguyễn Cụ Kỵ" });
  await expect(card.getByText("Đời 1")).toBeVisible();

  await card.getByRole("button", { name: "+ Con" }).click();
  await card.getByLabel("Họ và tên").fill(name);
  await card.getByLabel("Năm sinh").fill("1935");
  await card.getByText("Nam", { exact: true }).click();
  await card.getByRole("button", { name: "Thêm", exact: true }).click();
  await expect(card.getByRole("status")).toHaveText(`Đã thêm ${name}.`);
  await expect(person(page, `${name}, 1935`)).toBeAttached();

  // From the new child: a tree of their own, and back up.
  await card.getByRole("button", { name }).click();
  const child = page.getByRole("dialog", { name });
  await expect(child.getByRole("button", { name: "Nguyễn Cụ Kỵ" })).toBeVisible();
  await child.getByRole("button", { name: "Xem chi tiết" }).click();
  await expect(page.getByRole("dialog").getByRole("link", { name: /chi tiết/i })).toBeAttached();
});

test("a branch can be shown alone, with a way back up", async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 720 });
  await page.goto(`${TREE}?view=tree`);
  // He may stand outside the first picture, depending on who else is in the tree.
  await page.getByRole("button", { name: "Toàn cây" }).click();
  await expect.poll(() => onScreen(page, "Nguyễn Văn Cha")).toBe(true);
  await person(page, "Nguyễn Văn Cha").click();
  await page.getByRole("dialog").getByRole("button", { name: "Cây từ người này" }).click();
  await expect(person(page, "Nguyễn Cụ Kỵ")).toHaveCount(0);
  await page.getByRole("button", { name: /^Lên đời trên/ }).click();
  await expect(person(page, "Nguyễn Văn Cha")).toBeVisible();
  await expect(page.getByRole("region", { name: "Cây của Nguyễn Văn Cha" })).toHaveCount(0);
});

test("every view of the tree fills the screen and comes back", async ({ page }) => {
  for (const view of ["tree", "mindmap", "bubble", "list"]) {
    await page.goto(`${TREE}?view=${view}`);
    await page.getByRole("button", { name: "Xem toàn màn hình" }).click();
    const leave = page.getByRole("button", { name: "Thoát toàn màn hình" });
    await expect(leave).toBeVisible();
    const size = page.viewportSize()!;
    const box = await page.locator("main.full-view").boundingBox();
    expect(box).toEqual({ x: 0, y: 0, width: size.width, height: size.height });
    await leave.click();
    await expect(page.locator(".full-view")).toHaveCount(0);
  }
});
