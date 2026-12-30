import { findHere } from "@/lib/places/here";
import { whereabouts } from "@/lib/places/cemeteries";

type Give = (metres: number) => void;

function phone(play: (give: Give, refuse: () => void) => void) {
  const clearWatch = jest.fn();
  Object.defineProperty(globalThis.navigator, "geolocation", {
    configurable: true,
    value: {
      clearWatch,
      watchPosition: (found: PositionCallback, failed: PositionErrorCallback) => {
        play(
          (accuracy) => found({ coords: { latitude: 20.123456789, longitude: 106.1, accuracy } } as GeolocationPosition),
          () => failed({ code: 1, PERMISSION_DENIED: 1 } as GeolocationPositionError),
        );
        return 7;
      },
    },
  });
  return clearWatch;
}

describe("where the phone is", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("waits for a better answer and keeps the best", async () => {
    const seen: number[] = [];
    phone((give) => [800, 40, 60, 12].forEach((metres, at) => setTimeout(() => give(metres), at * 1000)));
    const here = findHere(({ accuracy }) => seen.push(accuracy));
    await jest.advanceTimersByTimeAsync(15_000);
    await expect(here).resolves.toEqual({ lat: 20.1234568, lng: 106.1, accuracy: 12 });
    expect(seen).toEqual([800, 40, 12]);
  });

  it("stops as soon as it is sure, and turns the search off", async () => {
    const off = phone((give) => setTimeout(() => give(4), 500));
    const here = findHere();
    await jest.advanceTimersByTimeAsync(600);
    await expect(here).resolves.toMatchObject({ accuracy: 4 });
    expect(off).toHaveBeenCalledWith(7);
  });

  it("fails at once when it is refused", async () => {
    phone((_give, refuse) => setTimeout(refuse, 10));
    const here = expect(findHere()).rejects.toThrow("no location");
    await jest.advanceTimersByTimeAsync(20);
    await here;
  });
});

it("knows where an address lies without asking a map service", () => {
  const now = whereabouts("Thôn Đông, Xã Giao Thủy, Tỉnh Ninh Bình")!;
  expect(now.lat).toBeCloseTo(20.3, 0);
  expect(whereabouts("Hoa Kỳ")).toBeNull();
  expect(whereabouts("Tỉnh Nam Định")).not.toBeNull();
});
