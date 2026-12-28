jest.mock("server-only", () => ({}));

import { distance, isMapLink, readCoordinates } from "@/lib/places/coordinates";
import { followMapLink } from "@/lib/places/map-link";

const HANOI = { lat: 21.0285, lng: 105.8542 };

describe("readCoordinates", () => {
  it.each([
    ["21.0285, 105.8542"],
    ["(21.0285,105.8542)"],
    ["  21.0285 ,  105.8542\n"],
    ["21.0285   105.8542"],
    ["https://www.google.com/maps?q=21.0285,105.8542 (Mộ cụ tổ)"],
    ["https://www.google.com/maps?q=21.0285,105.8542+(Mo+cu+to)"],
    ["geo:21.0285,105.8542?z=17"],
    ["https://www.google.com/maps?q=21.0285,105.8542"],
    ["https://www.google.com/maps/@21.0285,105.8542,17z"],
    ["https://www.google.com/maps/search/?api=1&query=21.0285%2C105.8542"],
    ["https://www.google.com/maps/search/21.0285,+105.8542?entry=tts"],
    ["https://maps.apple.com/?ll=21.0285,105.8542&q=Pin"],
    ["https://maps.apple.com/place?coordinate=21.0285,105.8542&name=Mo"],
    ["https://www.openstreetmap.org/?mlat=21.0285&mlon=105.8542#map=17/21.1/105.9"],
    ["https://www.openstreetmap.org/#map=17/21.0285/105.8542"],
    ["Mộ cụ tổ https://maps.google.com/?q=21.0285,105.8542"],
  ])("reads %s", (text) => {
    expect(readCoordinates(text)).toEqual(HANOI);
  });

  it("takes the pin of a place, not the middle of the map", () => {
    expect(readCoordinates("https://www.google.com/maps/place/Nghia+trang/@21.5,105.1,15z/data=!4m6!3m5!1s0x0:0x0!8m2!3d21.0285!4d105.8542!16s")).toEqual(HANOI);
  });

  it("reads degrees, minutes and seconds", () => {
    expect(readCoordinates(`21°01'42.6"N 105°51'15.1"E`)).toEqual({ lat: 21.0285, lng: 105.8541944 });
    expect(readCoordinates(`8°30'0"S 100°0'0"W`)).toEqual({ lat: -8.5, lng: -100 });
  });

  it.each(["", "Hà Nội", "121.5, 105.8", "0, 0", "21", "https://maps.app.goo.gl/abc", "https://www.google.com/maps?q=Nghia+trang"])("finds nothing in %j", (text) => {
    expect(readCoordinates(text)).toBeNull();
  });
});

describe("followMapLink", () => {
  const fetchMock = jest.fn();
  const original = global.fetch;
  beforeEach(() => {
    fetchMock.mockReset();
    global.fetch = fetchMock;
  });
  afterAll(() => {
    global.fetch = original;
  });
  const leadsTo = (location: string | null) => ({ headers: new Headers(location ? { location } : {}), body: null });

  it("follows a short link to the place", async () => {
    fetchMock.mockResolvedValueOnce(leadsTo("https://www.google.com/maps/place/X/data=!3d21.0285!4d105.8542"));
    expect(await followMapLink("Mộ cụ https://maps.app.goo.gl/abc")).toEqual(HANOI);
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ redirect: "manual" });
  });

  it("never leaves the map services", async () => {
    fetchMock.mockResolvedValueOnce(leadsTo("http://169.254.169.254/latest"));
    expect(await followMapLink("https://maps.app.goo.gl/abc")).toBeNull();
    expect(await followMapLink("http://localhost:6379/")).toBeNull();
    expect(await followMapLink("https://google.com.evil.example/")).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("gives up on a circle", async () => {
    fetchMock.mockResolvedValue(leadsTo("https://maps.app.goo.gl/abc"));
    expect(await followMapLink("https://maps.app.goo.gl/abc")).toBeNull();
    expect(fetchMock.mock.calls.length).toBeLessThan(8);
  });
});

it("reads or refuses endless text at once", () => {
  const started = performance.now();
  for (const text of [`1°${" ".repeat(200_000)}`, `21${" ".repeat(3_900)}x`, "1°".repeat(1_900), "?".repeat(3_900), `https://maps.google.com/?q=${"1".repeat(3_900)}`]) {
    expect(readCoordinates(text)).toBeNull();
  }
  expect(performance.now() - started).toBeLessThan(200);
});

it("asks only the map services", () => {
  expect(isMapLink(new URL("https://maps.apple/p/xyz"))).toBe(true);
  for (const link of ["http://maps.app.goo.gl/a", "https://maps.app.goo.gl:8443/a", "https://user@www.google.com/maps", "https://www.google.com.evil.example/", "https://evil-google.com/"]) {
    expect(isMapLink(new URL(link))).toBe(false);
  }
});

it("measures the way from Hanoi to Ho Chi Minh City", () => {
  expect(Math.round(distance(HANOI, { lat: 10.7769, lng: 106.7009 }))).toBe(1144);
});
