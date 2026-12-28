jest.mock("server-only", () => ({}));

import { GET as places } from "@/app/api/v1/places/route";
import { GET } from "@/app/api/v1/wards/route";
import { makeRequest } from "../../utils";

const get = (route: typeof GET, path: string) => route(makeRequest("GET", `http://localhost:3000/api/v1${path}`) as any);

it("asks for a province", async () => {
  expect((await get(GET, "/wards")).status).toBe(400);
});

it("lists the communes of a province", async () => {
  const response = await get(GET, "/wards?province_id=1");
  expect(response.status).toBe(200);
  const wards = await response.json();
  expect(wards).toHaveLength(126);
  expect(wards).toContainEqual({ id: 4, name: "Phường Ba Đình", code: "00004", province_id: 1, type: "phuong" });
});

it("suggests places for an address", async () => {
  const response = await get(places, `/places?q=${encodeURIComponent("số 5, ba đình, hà nội")}`);
  expect(await response.json()).toMatchObject({ keep: "số 5", places: expect.arrayContaining([expect.objectContaining({ label: "Phường Ba Đình, Thành phố Hà Nội" })]) });
});
