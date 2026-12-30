// Where the phone is. The first answer of a phone is often its last known place
// or a cell tower, so it is asked again and again until it is sure enough.

export interface Here {
  lat: number;
  lng: number;
  /** Metres it may be off. */
  accuracy: number;
}

/** A tomb is about this long: closer than that is as good as standing on it. */
const SURE = 5;
/** Metres. Worse than this is not a place in a cemetery. */
export const TOO_VAGUE = 100;

/** Stops when sure, or after `wait`; rejects when the phone says nothing at all. */
export function findHere(onBetter?: (here: Here) => void, wait = 15_000): Promise<Here> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) return reject(new Error("no location"));
    let best: Here | null = null;
    let watch = 0;
    const stop = () => {
      clearTimeout(timer);
      navigator.geolocation.clearWatch(watch);
      if (best) resolve(best);
      else reject(new Error("no location"));
    };
    const timer = setTimeout(stop, wait);
    watch = navigator.geolocation.watchPosition(
      ({ coords }) => {
        if (best && coords.accuracy >= best.accuracy) return;
        best = { lat: Number(coords.latitude.toFixed(7)), lng: Number(coords.longitude.toFixed(7)), accuracy: Math.max(1, Math.round(coords.accuracy)) };
        onBetter?.(best);
        if (best.accuracy <= SURE) stop();
      },
      // Refused: nothing will come. Anything else may still pass.
      (error) => error.code === error.PERMISSION_DENIED && stop(),
      { enableHighAccuracy: true, maximumAge: 0, timeout: wait },
    );
  });
}
