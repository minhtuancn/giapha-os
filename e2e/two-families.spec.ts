import { expect, test, type Page } from "@playwright/test";
import { pageOf } from "./sign-in";

// One person in two genealogies: found in the other family, linked, kept in step.
// The account and its two families come from seed-isolation.sql.

const FATHER = "/dashboard/members/d0000000-0000-0000-0000-000000000001";
const INNER = "00000000-0000-0000-0000-0000000000d2";

async function open(page: Page) {
  await page.context().addCookies([{ name: "current_family_id", value: INNER, url: "http://localhost:8765" }]);
  await page.setViewportSize({ width: 390, height: 844 });
}

test("a child is found in the other family, and added with one record there", async ({ browser }) => {
  test.slow();
  const page = await pageOf(browser, "two@test.com");
  await open(page);

  // From "add a child": instead of typing the grandson in again.
  await page.goto("/dashboard/members/new?parent=d0000000-0000-0000-0000-000000000001&family=ho-noi");
  await page.getByLabel("Người này đã có ở dòng họ khác bạn quản lý?").fill("pham van chau");
  const others = page.getByRole("region", { name: "Ở dòng họ khác bạn quản lý" });
  await others.getByRole("button", { name: /Phạm Văn Cháu.*1972 · Họ Ngoại/ }).click();
  await others.getByRole("button", { name: "Thêm và nối" }).click();
  await page.waitForURL(/\/dashboard\/members\/(?!new)[0-9a-f-]{36}$/);
  const added = page.url();
  expect(added).not.toContain("d0000000-0000-0000-0000-000000000004");
  await expect(page.getByRole("heading", { level: 1, name: "Phạm Văn Cháu", exact: true })).toBeVisible();
  await expect(page.getByText("Lê Văn Gốc").first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Cũng có trong gia phả Họ Ngoại" })).toHaveAttribute("href", /000000000004$/);

  // Found again, they are here already.
  await page.goto("/dashboard/members/new?family=ho-noi");
  await page.getByLabel("Người này đã có ở dòng họ khác bạn quản lý?").fill("Phạm Văn");
  await expect(others.getByRole("button", { name: /đã có trong họ này/ })).toBeVisible();
});

test("a namesake is asked about, and both records stay in step", async ({ browser }) => {
  test.slow();
  const page = await pageOf(browser, "two@test.com");
  await open(page);
  await page.goto(FATHER);
  await page.getByRole("button", { name: /Thêm con/ }).first().click();
  await page.getByLabel("Con đã có hồ sơ (họ này hoặc họ khác bạn quản lý)").fill("le thi hoa");
  const others = page.getByRole("region", { name: "Ở dòng họ khác bạn quản lý" });
  await others.getByRole("button", { name: /Lê Thị Hoa.*1970 · Họ Ngoại/ }).click();
  await expect(others.getByText(/Có phải là cùng một người/)).toBeVisible();
  await others.getByRole("button", { name: /Đúng, là Lê Thị Hoa/ }).click();
  await expect(page.getByRole("link", { name: /Lê Thị Hoa/ }).or(page.getByRole("button", { name: /Lê Thị Hoa/ })).first()).toBeVisible();

  const token = (await page.context().cookies()).find(({ name }) => name === "access_token")!.value;
  const headers = { Authorization: `Bearer ${token}`, "x-family-id": INNER };
  const mine = `/api/v1/persons/d0000000-0000-0000-0000-000000000002`;
  expect((await page.request.patch(mine, { headers, data: { birth_day: 5, birth_month: 6, birth_year: 1970, generation: 4 } })).status()).toBe(200);
  await page.goto("/dashboard/members/d0000000-0000-0000-0000-000000000003");
  await expect(page.getByText(/5\/0?6\/1970|05\/06\/1970/).first()).toBeVisible();
  await expect(page.getByText("Đời thứ 9").first()).toBeVisible();

  // Both sides of the link are named to who belongs to both, from either family.
  for (const [family, theirs] of [[INNER, "Họ Ngoại"], ["00000000-0000-0000-0000-0000000000d3", "Họ Nội"]]) {
    const { links } = await (await page.request.get("/api/v1/federation/links", { headers: { ...headers, "x-family-id": family } })).json();
    const link = links.find((one: { source_person: { full_name: string } }) => one.source_person.full_name === "Lê Thị Hoa");
    expect((link.outgoing ? link.target_family : link.source_family).name).toBe(theirs);
  }
  // Someone who is not in both is told nothing.
  const cousin = await pageOf(browser, "b@test.com");
  const other = (await cousin.context().cookies()).find(({ name }) => name === "access_token")!.value;
  const seen = await cousin.request.get("/api/v1/federation/links", { headers: { Authorization: `Bearer ${other}`, "x-family-id": INNER } });
  expect(await seen.text()).not.toContain("Lê Thị Hoa");
});

test("the lists of what is missing open for the family of the board", async ({ browser }) => {
  const page = await pageOf(browser, "two@test.com");
  await open(page); // the other family was chosen last
  await page.goto("/f/ho-ngoai/dashboard");
  await page.getByRole("link", { name: /Chưa có ảnh/ }).click();
  await expect(page).toHaveURL(/\/dashboard\/members\?filter=no_photo$/);
  await expect(page.getByText("Phạm Văn Cháu").first()).toBeVisible();
  await expect(page.getByText("Lê Văn Gốc")).toHaveCount(0);
});
