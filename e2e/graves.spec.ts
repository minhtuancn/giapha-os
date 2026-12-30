import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { pageOf, pick } from "./sign-in";

// From scripts/seed_sample_data.sql.
const ANCESTOR = "Nguyễn Cụ Kỵ";
const GRAVE = "40000000-0000-0000-0000-000000000001";

function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error" && !/Failed to load resource|tile\.openstreetmap/.test(message.text())) errors.push(message.text());
  });
  return errors;
}

/** The grave starts without a cemetery, whatever an earlier run left on it. */
async function clearCemetery(page: Page) {
  const main = page.getByRole("main");
  await page.goto(`/dashboard/graves/${GRAVE}`);
  await main.getByRole("button", { name: "Sửa", exact: true }).click();
  await main.locator('input[list="cemetery-names"]').fill("");
  await main.getByRole("button", { name: "Lưu thông tin" }).click();
  await expect(main.getByRole("button", { name: "Sửa", exact: true })).toBeVisible();
}

async function deleteCemetery(page: Page) {
  await page.getByRole("main").getByRole("button", { name: "Xóa nghĩa trang" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Xóa nghĩa trang" }).click();
  await expect(page).toHaveURL(/\/dashboard\/cemeteries$/);
}

test("a visit and incense are recorded on the grave and shown in the 3D cemetery", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/dashboard/graves");
  await page.getByRole("main").getByRole("link", { name: ANCESTOR }).first().click();
  await expect(page).toHaveURL(`/dashboard/graves/${GRAVE}`);
  await expect(page.getByRole("heading", { level: 1, name: ANCESTOR })).toBeVisible();
  await page.getByRole("button", { name: "Thắp hương" }).click();
  await expect(page.getByText(/^Đã thắp hương cho /)).toBeVisible();
  await page.getByRole("button", { name: "Đã chăm sóc" }).click();
  await expect(page.getByText("Đã ghi nhận chăm sóc hôm nay.")).toBeVisible();

  await page.getByRole("main").getByRole("link", { name: "Khu mộ 3D" }).last().click();
  await expect(page.locator("canvas")).toBeVisible();
  const list = page.getByRole("complementary").getByRole("button", { name: new RegExp(ANCESTOR) });
  await expect(list.getByLabel("Đang có hương")).toBeVisible();
  await expect(page.getByRole("link", { name: "Hồ sơ mộ" })).toHaveAttribute("href", `/dashboard/graves/${GRAVE}`);

  await page.goto("/dashboard/cemetery-map");
  await expect(page.locator(".leaflet-marker-icon").first()).toBeVisible();
  expect(errors).toEqual([]);
});

test("flowers and words are brought to a grave", async ({ page }) => {
  const errors = watchErrors(page);
  const words = `Con cháu luôn nhớ ${Date.now().toString(36)}`;
  await page.goto(`/dashboard/graves/${GRAVE}`);
  await page.getByRole("button", { name: "Dâng hoa" }).click();
  await page.getByRole("button", { name: "Hoa sen" }).click();
  await expect(page.getByText(/^Đã dâng hoa lên /)).toBeVisible();
  await page.getByRole("button", { name: "Gửi lời", exact: true }).click();
  await page.getByLabel("Dịp").selectOption({ label: "Ngày giỗ" });
  await page.getByRole("list", { name: "Lời gợi ý" }).getByRole("button").first().click();
  await expect(page.getByLabel("Lời của bạn")).not.toHaveValue("");
  await page.getByLabel("Lời của bạn").fill(words);
  await page.getByRole("button", { name: "Gửi lời viếng" }).click();
  const visit = page.getByRole("list", { name: "Lượt viếng" }).getByRole("listitem").filter({ hasText: words });
  await expect(visit).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept());
  await visit.getByRole("button", { name: /^Gỡ lượt viếng/ }).click();
  await expect(visit).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("a letter to the dead is read by its writer alone until it is shared", async ({ page, browser }) => {
  const words = `Thư thử ${Date.now().toString(36)}`;
  await page.goto(`/dashboard/graves/${GRAVE}`);
  await page.getByRole("link", { name: "Viết thư, trò chuyện" }).click();
  await page.getByRole("button", { name: "Lời cảm ơn" }).click();
  await expect(page.getByLabel("Thư của bạn")).not.toHaveValue("");
  await page.getByLabel("Thư của bạn").fill(words);
  await page.getByRole("button", { name: "Lưu thư" }).click();
  const letter = page.getByRole("listitem").filter({ hasText: words });
  await expect(letter).toContainText("Chỉ mình bạn đọc được");
  const address = page.url();

  const relative = await pageOf(browser, "admin@example.com");
  await relative.goto(address);
  await expect(relative.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(relative.getByText(words)).toHaveCount(0);
  await letter.getByRole("button", { name: "Chia sẻ với cả họ" }).click();
  await expect(letter).toContainText("Bạn đã chia sẻ với cả họ");
  await relative.reload({ waitUntil: "networkidle" });
  await expect(relative.getByText(words)).toBeVisible();
  await expect(relative.getByRole("listitem").filter({ hasText: words }).getByRole("button")).toHaveCount(0);
  await relative.context().close();
  page.once("dialog", (dialog) => dialog.accept());
  await letter.getByRole("button", { name: "Xóa thư" }).click();
  await expect(letter).toHaveCount(0);
});

test("a ready-made tomb is chosen from pictures, for one or for a couple", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto(`/dashboard/graves/${GRAVE}`);
  await page.getByRole("button", { name: "Chọn mẫu mộ" }).click();
  const designer = page.getByRole("region", { name: "Chọn mẫu mộ" });
  // His wife is offered first.
  await designer.getByText("Mộ đôi, một bia chung").click();
  const beside = designer.getByLabel("Người nằm bên cạnh");
  await expect(beside).toHaveText(/^Trần Thị Cụ .*vợ, chồng$/);
  await designer.getByRole("button", { name: "Lưu mẫu này" }).click();
  await expect(page.getByText("Đã lưu mẫu mộ.")).toBeVisible();

  await page.reload({ waitUntil: "networkidle" });
  await expect(page.getByRole("main").getByText("Mộ đôi, một bia chung")).toBeVisible();
  await page.goto("/dashboard/graves/3d");
  await expect(page.locator("canvas")).toBeVisible();

  // Back to the look that follows from the status.
  await page.goto(`/dashboard/graves/${GRAVE}`);
  await page.getByRole("button", { name: "Chọn mẫu mộ" }).click();
  await expect(designer.getByRole("radio", { name: "Mộ đôi, một bia chung" })).toBeChecked();
  await designer.getByRole("button", { name: "Để tự động" }).click();
  await expect(page.getByText("Đã lưu mẫu mộ.")).toBeVisible();
  await page.reload({ waitUntil: "networkidle" });
  await expect(page.getByRole("main").getByText("Mộ đá", { exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test("a cemetery gets a plan, the grave a plot on it, and the visitor walks there", async ({ page }) => {
  const errors = watchErrors(page);
  // Another name on every try: a failed one may leave its cemetery behind.
  const name = `Nghĩa trang thử ${Date.now()}`;
  const main = page.getByRole("main");
  await clearCemetery(page);

  await page.goto("/dashboard/cemeteries");
  await main.getByRole("button", { name: "Thêm nghĩa trang" }).click();
  await main.getByRole("textbox", { name: "Tên nghĩa trang", exact: true }).fill(name);
  await main.getByLabel("Kiểu cổng và tường").selectOption({ label: "Miền Trung" });
  await main.getByRole("button", { name: "Tạo nghĩa trang" }).click();
  await expect(main.getByRole("heading", { level: 1, name })).toBeVisible();

  await pick(main.getByLabel("Mộ chưa ghi nghĩa trang"), ANCESTOR);
  await main.getByRole("button", { name: "Thêm vào nghĩa trang này" }).click();
  await expect(main.getByText("1 mộ của gia đình")).toBeVisible();
  await main.getByLabel("Số hàng").fill("3");
  await main.getByLabel("Số ô mỗi hàng").fill("4");
  await main.getByRole("button", { name: "Lưu", exact: true }).click();

  await main.getByRole("button", { name: "Hàng 1, ô 1: Ô trống" }).click();
  await main.getByRole("button", { name: "Đánh dấu mộ của gia đình khác" }).click();
  await expect(main.getByRole("button", { name: "Hàng 1, ô 1: Mộ của gia đình khác" })).toBeVisible();
  await main.getByRole("button", { name: "Hàng 2, ô 3: Ô trống" }).click();
  await main.getByRole("button", { name: "Đặt mộ vào ô này" }).click();
  await expect(main.getByRole("button", { name: `Hàng 2, ô 3: ${ANCESTOR}` })).toBeVisible();

  await main.getByRole("link", { name: "Ghé thăm 3D" }).click();
  await expect(main.locator("canvas")).toBeVisible();
  await expect(main.getByText("Các mộ đứng đúng theo sơ đồ nghĩa trang")).toBeVisible();
  await main.getByRole("button", { name: "Đi bộ thăm mộ" }).click();
  await expect(main.getByRole("button", { name: "Đi tới" })).toBeVisible();
  await main.getByRole("button", { name: "Mộ tiếp theo" }).click();
  await expect(main.getByRole("heading", { name: ANCESTOR })).toBeVisible();

  await main.getByRole("link", { name: "Xem sơ đồ" }).click();
  await deleteCemetery(page);
  await expect(main.getByRole("link", { name })).toBeHidden();
  expect(errors).toEqual([]);
});

test("the family designs its tomb area, and the choices stay", async ({ page }) => {
  // Every choice redraws the scene, slowly where there is no graphics card.
  test.slow();
  const errors = watchErrors(page);
  const main = page.getByRole("main");
  await page.goto("/dashboard/cemeteries");
  await main.getByRole("button", { name: "Thêm nghĩa trang" }).click();
  await main.getByRole("textbox", { name: "Tên nghĩa trang", exact: true }).fill(`Lăng thử ${Date.now()}`);
  await main.getByRole("button", { name: "Tạo nghĩa trang" }).click();
  await main.getByLabel("Số hàng").fill("3");
  await main.getByLabel("Số ô mỗi hàng").fill("4");
  await main.getByRole("button", { name: "Lưu", exact: true }).click();

  await main.getByRole("button", { name: "Hàng 3, ô 1: Ô trống" }).click();
  await main.getByRole("button", { name: "Mộ xây sẵn, chưa có người" }).click();
  await expect(main.getByRole("button", { name: "Hàng 3, ô 1: Mộ xây sẵn, chưa có người" })).toBeVisible();

  await main.getByRole("button", { name: "Thiết kế", exact: true }).click();
  await main.getByRole("button", { name: "Bia đá" }).click();
  await main.getByLabel("Chữ chính giữa").fill("Lăng họ thử");
  await main.getByRole("button", { name: "45 cm" }).click();
  await main.getByRole("button", { name: "Gạch vuông" }).click();
  await main.getByLabel("Hướng cổng (°)").fill("165");
  await main.getByRole("button", { name: "Lưu thiết kế" }).click();
  await expect(main.getByText("Đã lưu thiết kế khu lăng.")).toBeVisible();
  await page.reload({ waitUntil: "networkidle" });
  await main.getByRole("button", { name: "Thiết kế", exact: true }).click();
  await expect(main.getByLabel("Chữ chính giữa")).toHaveValue("Lăng họ thử");
  await expect(main.getByLabel("Hướng cổng (°)")).toHaveValue("165");
  await expect(main.getByRole("button", { name: "45 cm" })).toHaveAttribute("aria-pressed", "true");
  await main.getByRole("button", { name: "Hủy" }).click();

  await deleteCemetery(page);
  expect(errors).toEqual([]);
});

test("the family tree stands in 3D", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/f/gia-pha-nguyen/tree?view=3d");
  await expect(page.locator("canvas")).toBeVisible();
  await expect(page.getByRole("button", { name: "Xem toàn cây" })).toBeVisible();
  // Going back in time makes the tree smaller; letting it grow brings everyone back.
  const timeline = page.getByRole("slider", { name: "Năm trên dòng thời gian của cây" });
  const people = async () => Number(/· (\d+) người/.exec((await timeline.getAttribute("aria-valuetext")) ?? "")?.[1]);
  const all = await people();
  await timeline.fill("1950");
  await expect(timeline).toHaveAttribute("aria-valuetext", /^1950 /);
  const then = await people();
  expect(then).toBeLessThan(all);
  await page.getByRole("button", { name: "Xem cây lớn lên" }).click();
  await expect(page.getByRole("button", { name: "Tạm dừng", exact: true })).toBeVisible();
  await expect.poll(people).toBeGreaterThan(then);
  expect(errors).toEqual([]);
});

test("the 3D tree shows the generations asked for and is saved as a picture", async ({ page }) => {
  // The picture is larger than the screen and drawn without a graphics card here.
  test.slow();
  const errors = watchErrors(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  // The way through /dashboard/tree keeps the view.
  await page.goto("/dashboard/tree?view=3d");
  await expect(page.locator("canvas")).toBeVisible();
  const timeline = page.getByRole("slider", { name: "Năm trên dòng thời gian của cây" });
  const people = async () => Number(/· (\d+) người/.exec((await timeline.getAttribute("aria-valuetext")) ?? "")?.[1]);
  const all = await people();
  await page.getByRole("button", { name: "Hiển thị", exact: true }).click();
  await page.getByRole("button", { name: "2 đời" }).click();
  await expect.poll(people).toBeLessThan(all);
  const two = await people();
  await page.getByRole("checkbox", { name: "Ẩn dâu" }).check();
  await expect.poll(people).toBeLessThan(two);
  await page.keyboard.press("Escape");
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Lưu ảnh cây 3D" }).click()]);
  expect(download.suggestedFilename()).toMatch(/^giapha-3d-.*\.png$/);
  const png = readFileSync(await download.path());
  expect(png.subarray(1, 4).toString()).toBe("PNG");
  expect(png.readUInt32BE(16)).toBeGreaterThan(1500);
  expect(errors).toEqual([]);
});

test("a branch of the 3D tree opens its own tree after a question, a name shows the person", async ({ page }) => {
  // Every point costs a picture, drawn without a graphics card here.
  test.slow();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/f/gia-pha-nguyen/tree?view=3d");
  const canvas = page.locator("canvas");
  await expect(canvas).toBeVisible();
  await canvas.scrollIntoViewIfNeeded();
  const box = (await canvas.boundingBox())!;
  /** Points at the picture, from the trunk up, until something answers. */
  const find = async (xs: number[], ys: number[], found: () => Promise<boolean>) => {
    for (const y of ys) for (const x of xs) {
      // Whole pixels: a click is rounded to them, a move is not.
      const point = { x: Math.round(box.x + box.width * x), y: Math.round(box.y + box.height * y) };
      await page.mouse.move(point.x, point.y);
      // The browser hands over a move with the next picture, however long that takes to draw.
      await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(done)))));
      if (await found()) return point;
    }
    return null;
  };
  const range = (from: number, to: number, step: number) => Array.from({ length: Math.floor(Math.abs(to - from) / step) + 1 }, (_, i) => from + Math.sign(to - from) * i * step);
  const branchHint = page.getByText(/^Nhánh của .+ con cháu/);
  const onBranch = async () => (await branchHint.count()) > 0;
  // The scene draws its first picture a moment after the canvas is there.
  let branch: { x: number; y: number } | null = null;
  await expect(async () => {
    // Straight down beside the trunk: that line crosses a branch, with few pictures to wait for.
    for (const x of [0.55, 0.57, 0.53, 0.59]) if ((branch = await find([x], range(0.4, 0.62, 0.012), onBranch))) break;
    expect(branch).not.toBeNull();
  }).toPass({ timeout: 45_000 });

  const dialog = page.getByRole("dialog", { name: /^Chuyển sang cây của/ });
  await page.mouse.click(branch!.x, branch!.y);
  await dialog.getByRole("button", { name: "Ở lại" }).click();
  await expect(dialog).toBeHidden();
  expect(page.url()).not.toContain("rootId");

  await page.mouse.click(branch!.x, branch!.y);
  await dialog.getByRole("button", { name: "Chuyển cây" }).click();
  await expect(page).toHaveURL(/rootId=/);
  await page.getByRole("button", { name: `Về cây của ${ANCESTOR}` }).click();
  await expect(page.getByRole("button", { name: /^Về cây của/ })).toBeHidden();
  await expect(dialog).toBeHidden();

  const onName = async () => (await page.evaluate(() => document.body.style.cursor)) === "pointer" && !(await onBranch());
  let plate: { x: number; y: number } | null = null;
  await expect(async () => {
    plate = await find([0.5], range(0.85, 0.55, 0.01), onName);
    expect(plate).not.toBeNull();
  }).toPass({ timeout: 10_000 });
  await page.mouse.click(plate!.x, plate!.y);
  await expect(page.getByRole("dialog").getByRole("button", { name: "Xem chi tiết" })).toBeVisible();
});

test("a phone reaches every area from the bottom bar and the menu", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 760 });
  await page.goto("/dashboard");
  await page.getByTestId("bottom-nav").getByRole("link", { name: "Thành viên" }).click();
  await expect(page).toHaveURL(/\/dashboard\/members$/);
  await page.getByRole("button", { name: "Khác", exact: true }).click();
  await page.getByRole("dialog").getByRole("link", { name: "Mộ phần" }).click();
  await expect(page).toHaveURL(/\/dashboard\/graves$/);
  await page.getByRole("link", { name: "Bản đồ", exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard\/cemetery-map$/);

  await page.getByRole("button", { name: "Khác", exact: true }).click();
  const menu = page.getByRole("dialog");
  await expect(menu).toBeVisible();
  await menu.getByRole("link", { name: "Thống kê" }).click();
  await expect(page).toHaveURL(/\/dashboard\/stats$/);
  await expect(menu).toBeHidden();
});

test("a family's address opens the section of that family", async ({ page }) => {
  await page.goto("/f/gia-pha-nguyen/graves");
  await expect(page).toHaveURL(/\/dashboard\/graves$/);
  const picked = (await page.context().cookies()).find(({ name }) => name === "current_family_id");
  expect(picked?.value).toBeTruthy();
  await page.goto("/f/gia-pha-nguyen/khong-co");
  await expect(page.getByText("404")).toBeVisible();
});

test("a martyrs' cemetery is found from the hometown, pinned with a map link and visited in 3D", async ({ page }) => {
  const errors = watchErrors(page);
  const main = page.getByRole("main");
  const name = "Nghĩa trang liệt sĩ Nghĩa Hồng";
  await clearCemetery(page);

  await page.goto("/dashboard/cemeteries");
  await expect(main.getByRole("heading", { level: 1 })).toBeVisible();
  // A failed try may have left it here, and a family has each name once.
  const left = main.getByRole("link", { name });
  if (await left.count()) {
    await left.first().click();
    await deleteCemetery(page);
  }
  await main.getByLabel("Tên nghĩa trang hoặc quê quán").fill("xã Nghĩa Hồng, Nghĩa Hưng, Nam Định");
  await main.getByRole("button", { name: "Tìm", exact: true }).click();
  await expect(main.getByText("Gần Xã Hồng Phong, Tỉnh Ninh Bình nhất")).toBeVisible();
  const found = main.getByRole("listitem").filter({ hasText: name });
  await expect(found.getByText("Mới biết xã, chưa có tọa độ.")).toBeVisible();
  await found.getByRole("button", { name: "Thêm vào gia phả" }).click();
  await expect(main.getByRole("heading", { level: 1, name })).toBeVisible();
  await expect(main.getByRole("link", { name: "Chỉ đường" })).toBeHidden();

  const link = main.getByLabel("Link bản đồ hoặc tọa độ");
  await link.fill("https://www.google.com/maps/place/X/@20.09,106.18,17z/data=!3m1!4b1!4m6!3m5!1s0x0:0x0!8m2!3d20.0851!4d106.1762");
  await link.press("Enter");
  await expect(main.getByRole("link", { name: "Chỉ đường" })).toHaveAttribute("href", /20\.0851.*106\.1762/);
  await link.fill("không phải tọa độ");
  await link.press("Enter");
  await expect(main.getByText("Không đọc được tọa độ.")).toBeVisible();

  await pick(main.getByLabel("Mộ chưa ghi nghĩa trang"), ANCESTOR);
  await main.getByRole("button", { name: "Thêm vào nghĩa trang này" }).click();
  await main.getByRole("link", { name: "Ghé thăm 3D" }).click();
  await expect(main.locator("canvas")).toBeVisible();

  await main.getByRole("link", { name: "Xem sơ đồ" }).click();
  await deleteCemetery(page);
  expect(errors).toEqual([]);
});

test("a 3D scene fills the screen and shows other views, on a computer and on a phone", async ({ page }) => {
  const errors = watchErrors(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const main = page.getByRole("main");
  const canvas = page.locator("canvas");
  for (const size of [{ width: 1280, height: 720 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(size);
    // An iPhone cannot hide the browser: the scene fills the window by itself.
    if (size.width < 500) await page.addInitScript(() => delete (Element.prototype as { requestFullscreen?: unknown }).requestFullscreen);
    await page.goto(`/dashboard/graves/3d?grave=${GRAVE}`);
    await expect(canvas).toBeVisible();

    await main.getByRole("button", { name: "Xem toàn màn hình" }).click();
    await expect(main.getByRole("button", { name: "Xem toàn màn hình" })).toHaveAttribute("aria-pressed", "true");
    await expect.poll(async () => (await canvas.boundingBox())?.width).toBe(size.width);
    // Nothing of the page lies over the scene.
    const top = await page.evaluate(() => [[0.5, 0.02], [0.5, 0.98]].map(([x, y]) => Boolean(document.elementFromPoint(innerWidth * x, innerHeight * y)?.closest(".full-view"))));
    expect(top).toEqual([true, true]);

    await main.getByRole("button", { name: "Kiểu xem" }).click();
    await main.getByRole("button", { name: "Hoàng hôn" }).click();
    await main.getByRole("button", { name: "Từ trên cao" }).click();
    await expect(main.locator("canvas ~ div").or(main.getByText(ANCESTOR)).first()).toBeVisible();
    await main.getByRole("button", { name: "Kiểu xem" }).click();
    await expect(main.getByRole("button", { name: "Từ trên cao" })).toHaveAttribute("aria-pressed", "true");
    // The visit goes to a grave by itself.
    await main.getByRole("button", { name: "Tự đi thăm" }).click();
    await expect(main.getByRole("heading", { name: ANCESTOR })).toBeVisible();

    await main.getByRole("button", { name: "Xem toàn màn hình" }).click();
    await expect.poll(async () => (await canvas.boundingBox())!.width).toBeLessThan(size.width);
  }

  await page.goto("/f/gia-pha-nguyen/tree?view=3d");
  await expect(canvas).toBeVisible();
  await main.getByRole("button", { name: "Xem toàn màn hình" }).click();
  await main.getByRole("button", { name: "Kiểu xem" }).click();
  await main.getByRole("button", { name: "Hiện lá" }).click();
  await main.getByRole("button", { name: "Từ gốc nhìn lên" }).click();
  await page.keyboard.press("Escape");
  await expect(main.getByRole("button", { name: "Xem toàn màn hình" })).toHaveAttribute("aria-pressed", "false");
  expect(errors).toEqual([]);
});

test("two members of the family meet in the 3D cemetery, only when they want to be seen", async ({ page, browser }) => {
  // Two 3D scenes at once, drawn without a graphics card.
  test.slow();
  const errors = watchErrors(page);
  const other = await pageOf(browser, "admin@example.com");
  await other.context().addCookies([{ name: "current_family_id", value: "00000000-0000-0000-0000-000000000002", url: "http://localhost:8765" }]);
  const here = (who: Page) => who.getByRole("region", { name: "Cùng viếng mộ" });
  await page.goto(`/dashboard/graves/3d?grave=${GRAVE}`);
  await other.goto(`/dashboard/graves/3d?grave=${GRAVE}`);
  // Whoever closed the browser without a word, as in an earlier run, stays for twelve seconds.
  await expect(here(page).getByText("Chưa có ai khác hiện mình ở đây.")).toBeVisible({ timeout: 25_000 });

  const switched = here(other).getByLabel("Hiện tôi với người trong họ");
  await expect(switched).not.toBeChecked();
  await switched.check();
  // Nobody stands in the scene before it is built, which takes a busy machine a while.
  await expect(here(other).getByText("Bạn", { exact: true })).toBeVisible({ timeout: 15_000 });
  // The other one is seen in the list and as a figure with a name in the scene.
  await expect(here(page).getByRole("listitem").first()).toBeVisible({ timeout: 15_000 });
  await expect(here(page).getByText("Bạn", { exact: true })).toHaveCount(0);
  await expect(page.locator("canvas").locator("..").locator("..").locator("span.bg-teal-800\\/90")).toHaveCount(1);

  await other.getByRole("button", { name: "Thắp hương" }).click();
  await expect(here(page).getByText(/vừa thắp hương cho Nguyễn Cụ Kỵ/)).toBeVisible({ timeout: 15_000 });

  await switched.uncheck();
  await expect(here(page).getByText("Chưa có ai khác hiện mình ở đây.")).toBeVisible({ timeout: 15_000 });
  await page.reload({ waitUntil: "networkidle" });
  await here(page).getByText("Lượt viếng gần đây").click();
  await expect(here(page).getByRole("button", { name: /thắp hương cho Nguyễn Cụ Kỵ/ }).first()).toBeVisible();
  await other.context().close();
  expect(errors).toEqual([]);
});

test("the map tells who visited lately and where incense burns", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto(`/dashboard/graves/${GRAVE}`);
  await page.getByRole("button", { name: "Thắp hương" }).click();
  await expect(page.getByText(/^Đã thắp hương cho /)).toBeVisible();

  await page.goto("/dashboard/cemetery-map");
  const visit = page.getByRole("complementary").getByRole("button", { name: /thắp hương cho Nguyễn Cụ Kỵ/ }).first();
  await visit.click();
  const popup = page.locator(".leaflet-popup");
  await expect(popup).toContainText("Nguyễn Cụ Kỵ");
  await expect(popup).toContainText(/\d+ lượt viếng · gần nhất/);
  expect(errors).toEqual([]);
});

test("the map of the country tells only numbers", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/dashboard/cemetery-map");
  await page.getByRole("link", { name: "Cả nước" }).click();
  await expect(page.getByRole("heading", { name: "Lượt viếng cả nước" })).toBeVisible();
  const content = page.locator("main").last();
  const list = content.getByRole("complementary");
  await expect(list).toContainText(/\d+ lượt viếng|Chưa có lượt viếng nào/);
  await expect(content).not.toContainText("Nguyễn");
  await expect(content).not.toContainText("Nghĩa trang");
  expect(errors).toEqual([]);
});
