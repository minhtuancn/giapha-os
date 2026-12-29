import { useCallback, useEffect, useRef, useState } from "react";

type CompassEvent = DeviceOrientationEvent & { webkitCompassHeading?: number };
type Permission = { requestPermission?: () => Promise<string> };

/** The way a phone points, in degrees from north, from its own compass. */
export function useHeading(onHeading: (degree: number) => void) {
  const [state, setState] = useState<"off" | "on" | "missing">("off");
  const stopRef = useRef<(() => void) | null>(null);
  const tellRef = useRef(onHeading);
  useEffect(() => {
    tellRef.current = onHeading;
  });
  useEffect(() => () => stopRef.current?.(), []);

  const stop = useCallback(() => {
    stopRef.current?.();
    stopRef.current = null;
    setState("off");
  }, []);

  const start = useCallback(async () => {
    const orientation = typeof DeviceOrientationEvent === "undefined" ? null : (DeviceOrientationEvent as unknown as Permission);
    // An iPhone asks its owner first.
    const allowed = orientation && (!orientation.requestPermission || (await orientation.requestPermission().catch(() => "denied")) === "granted");
    if (!allowed) return setState("missing");
    let heard = false;
    const listen = (event: Event) => {
      const { webkitCompassHeading, alpha, absolute } = event as CompassEvent;
      const degree = webkitCompassHeading ?? (absolute && alpha !== null ? 360 - alpha : null);
      if (degree === null) return;
      heard = true;
      tellRef.current(Math.round(degree + (screen.orientation?.angle ?? 0)) % 360);
    };
    const name = "ondeviceorientationabsolute" in window ? "deviceorientationabsolute" : "deviceorientation";
    window.addEventListener(name, listen);
    const timer = setTimeout(() => {
      if (heard) return;
      window.removeEventListener(name, listen);
      setState("missing");
    }, 3000);
    stopRef.current = () => {
      clearTimeout(timer);
      window.removeEventListener(name, listen);
    };
    setState("on");
  }, []);

  return { state, start, stop };
}
