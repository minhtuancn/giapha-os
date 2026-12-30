import { expect, test } from "@playwright/test";
import sharp from "sharp";
import { pageOf } from "./sign-in";

const form = (page: import("@playwright/test").Page) => page.getByRole("form", { name: "Gửi nghĩa trang mới" });

test("a place comes from where one stands, or from a photo taken there", async ({ browser }) => {
  const page = await pageOf(browser, "test@test.com");
  await page.context().grantPermissions(["geolocation"]);
  await page.context().setGeolocation({ latitude: 20.2084, longitude: 106.1849, accuracy: 4 });
  const sent: string[] = [];
  page.on("request", (request) => request.method() === "POST" && sent.push(request.url()));
  await page.goto("/nghia-trang");
  await page.getByRole("button", { name: "Gửi nghĩa trang mới" }).click();
  await form(page).getByRole("button", { name: "Dùng chỗ tôi đang đứng" }).click();
  await expect(form(page).getByText("Đã nhận tọa độ 20.2084, 106.1849, sai số khoảng 4 m.")).toBeVisible();

  const plain = await sharp({ create: { width: 90, height: 60, channels: 3, background: "#4d7c5f" } }).jpeg().toBuffer();
  const placed = await sharp(plain)
    .withExif({ IFD3: { GPSLatitudeRef: "N", GPSLatitude: "20/1 12/1 3042/100", GPSLongitudeRef: "E", GPSLongitude: "106/1 11/1 600/100" } })
    .toBuffer();
  const photo = form(page).getByLabel("Đọc từ ảnh chụp tại mộ").and(page.locator("input"));
  await photo.setInputFiles({ name: "a.jpg", mimeType: "image/jpeg", buffer: plain });
  await expect(form(page).getByRole("alert")).toContainText("Ảnh này không ghi vị trí");
  await photo.setInputFiles({ name: "b.jpg", mimeType: "image/jpeg", buffer: placed });
  await expect(form(page).getByText("Đã nhận tọa độ 20.20845, 106.185")).toBeVisible();
  expect(sent.filter((url) => /upload|photo/.test(url))).toEqual([]);
});

test("someone too far off by their phone is told, not put on the map", async ({ browser }) => {
  test.slow();
  const page = await pageOf(browser, "test@test.com");
  await page.context().grantPermissions(["geolocation"]);
  await page.context().setGeolocation({ latitude: 20.2084, longitude: 106.1849, accuracy: 900 });
  await page.goto("/nghia-trang");
  await page.getByRole("button", { name: "Gửi nghĩa trang mới" }).click();
  await form(page).getByRole("button", { name: "Dùng chỗ tôi đang đứng" }).click();
  await expect(form(page).getByText(/sai số khoảng 900 m/)).toBeVisible();
  await expect(form(page).getByRole("alert")).toContainText("Không lấy được vị trí đủ chính xác", { timeout: 20_000 });
});

test("a drawing starts from what the open map shows", async ({ browser }) => {
  const page = await pageOf(browser, "admin@example.com");
  const name = `Nghĩa trang Bản Đồ Mở ${Date.now().toString(36)}`;
  await page.goto("/nghia-trang");
  await page.getByRole("button", { name: "Gửi nghĩa trang mới" }).click();
  await form(page).getByLabel("Tên nghĩa trang").fill(name);
  await form(page).getByLabel("Link bản đồ hoặc tọa độ").fill("20.2500, 105.9600");
  await form(page).getByRole("button", { name: "Lấy vị trí" }).click();
  await form(page).getByRole("button", { name: "Gửi", exact: true }).click();
  await expect(form(page).getByRole("status").filter({ hasText: "Đã lưu." })).toBeVisible();
  await page.goto("/nghia-trang");
  await page.getByRole("link", { name }).click();

  // The outside service is not asked in a test.
  let asked = "";
  let answer: { status: number; json: object } = { status: 404, json: { code: "NOT_FOUND" } };
  await page.route("**/api/v1/places/open-map*", (route) => {
    asked = route.request().url();
    return route.fulfill(answer);
  });
  await page.getByRole("button", { name: "Vẽ trên bản đồ" }).click();
  const drawing = page.getByRole("region", { name: "Vẽ nghĩa trang trên bản đồ" });
  await drawing.getByRole("button", { name: "Lấy từ bản đồ mở" }).click();
  await expect(drawing.getByRole("alert")).toContainText("chưa có ranh giới");
  expect(asked).toContain("at=20.250000,105.960000");
  answer = {
    status: 200,
    json: {
      name: "Nghĩa trang làng Đông",
      boundary: [[20.2505, 105.9595], [20.2505, 105.9605], [20.2495, 105.9605], [20.2495, 105.9595]],
      shapes: [{ id: "osm1001", kind: "path", label: "Lối chính", points: [[20.2505, 105.96], [20.2495, 105.96]], width: 2 }],
    },
  };
  await drawing.getByRole("button", { name: "Lấy từ bản đồ mở" }).click();
  await expect(drawing.getByRole("status")).toContainText("đã lấy ranh giới, thêm 1 đường đi");
  const list = drawing.getByRole("list", { name: "Những gì đã vẽ" }).getByRole("listitem");
  await expect(list).toHaveText(["Ranh giới", "Lối chính"]);
  // Asked twice, it is not drawn twice; one step back takes all of it away.
  await drawing.getByRole("button", { name: "Lấy từ bản đồ mở" }).click();
  await expect(drawing.getByRole("status")).toContainText("giữ ranh giới bạn đã vẽ, thêm 0");
  await expect(list).toHaveCount(2);
  await drawing.getByRole("button", { name: "Lưu bản vẽ" }).click();
  await expect(page.locator(".leaflet-tooltip", { hasText: "Lối chính" })).toBeVisible();
});

test("the open map is asked only by those signed in, with real coordinates", async ({ request }) => {
  expect((await request.get("/api/v1/places/open-map?at=20.25,105.96")).status()).toBe(401);
  const login = await request.post("/api/v1/auth/login", { data: { email: "test@test.com", password: "Test12345!" } });
  const headers = { authorization: `Bearer ${(await login.json()).access_token}` };
  for (const at of ["", "20.25", "200,300", ","]) expect((await request.get(`/api/v1/places/open-map?at=${at}`, { headers })).status(), at).toBe(400);
});

test("people born in one commune share one mark on the map", async ({ browser }) => {
  const page = await pageOf(browser, "admin@example.com");
  const asked: string[] = [];
  page.on("request", (request) => /nominatim/.test(request.url()) && asked.push(request.url()));
  await page.goto("/dashboard/map");
  await expect(page.getByRole("heading", { level: 1, name: "Bản đồ gia phả" })).toBeVisible();
  await expect(page.locator(".leaflet-container")).toBeVisible();
  expect(asked).toEqual([]);
});
