"use client";

import { type RefObject, useCallback, useEffect, useRef, useState } from "react";
import type { Visitor } from "@/lib/graves/visitors";
import { customFetch } from "@/utils/api/fetch";

export interface Pose {
  x: number;
  z: number;
  yaw: number;
}

/** How often to ask: often while there is somebody to see or to be seen by. */
const TOGETHER_MS = 2000;
const ALONE_MS = 8000;

const keyOf = (familyId: string) => `visit_together:${familyId}`;
const read = (familyId: string) => {
  try {
    return localStorage.getItem(keyOf(familyId)) === "1";
  } catch {
    return false;
  }
};

/**
 * The others of the family in the same cemetery. Nobody is shown to others
 * until they say so on this device; `lit` is the grave where I lit incense.
 */
export function useVisitors(familyId: string, place: string, pose: RefObject<(() => Pose) | null>, lit: string | null) {
  const [visitors, setVisitors] = useState<Visitor[]>([]);
  const [shown, setShown] = useState(false);
  const [available, setAvailable] = useState(true);
  const latest = useRef({ lit });
  // One request at a time: a late "here I am" must not follow a "hide me".
  const last = useRef<Promise<unknown>>(Promise.resolve());
  const askNow = useRef<(() => void) | null>(null);
  // Incense is told at once, not at the next round.
  useEffect(() => {
    latest.current = { lit };
    if (lit) askNow.current?.();
  }, [lit]);

  // After hydration, so that the first render is the one of the server.
  useEffect(() => {
    const timer = setTimeout(() => setShown(read(familyId)));
    return () => clearTimeout(timer);
  }, [familyId]);

  const show = useCallback(
    (next: boolean) => {
      setShown(next);
      try {
        localStorage.setItem(keyOf(familyId), next ? "1" : "0");
      } catch {
        // Then it holds for this visit only.
      }
    },
    [familyId],
  );

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let over = false;
    let asking = false;
    const send = async (me: (Pose & { lit: string | null }) | null, keepalive = false) => {
      const response = await customFetch("/api/v1/graves/visitors", {
        method: "POST",
        keepalive,
        headers: { "Content-Type": "application/json", "x-family-id": familyId },
        body: JSON.stringify({ place, me }),
      });
      if (!response.ok) throw new Error(String(response.status));
      return ((await response.json()) as { visitors: Visitor[] }).visitors;
    };
    const ask = (...args: Parameters<typeof send>) => {
      const answer = last.current.then(() => send(...args));
      last.current = answer.catch(() => undefined);
      return answer;
    };
    const round = async () => {
      if (asking || over) return;
      asking = true;
      let wait = ALONE_MS;
      // Out of sight nobody walks: the others see me leave.
      if (document.visibilityState === "visible") {
        try {
          await last.current;
          if (over) return;
          const here = pose.current?.();
          const { lit: told } = latest.current;
          const found = await ask(shown && here ? { ...here, lit: told } : null);
          if (over) return;
          setVisitors(found);
          setAvailable(true);
          if (found.some(({ me }) => !me) || (shown && !here)) wait = TOGETHER_MS;
          if (shown && latest.current.lit !== told) wait = 0;
        } catch {
          if (over) return;
          setVisitors([]);
          setAvailable(false);
        }
      }
      asking = false;
      clearTimeout(timer);
      timer = setTimeout(round, wait);
    };
    const back = () => {
      if (document.visibilityState !== "visible") return;
      clearTimeout(timer);
      void round();
    };
    askNow.current = back;
    void round();
    document.addEventListener("visibilitychange", back);
    return () => {
      over = true;
      askNow.current = null;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", back);
      setVisitors([]);
      if (shown) void ask(null, true).catch(() => undefined);
    };
  }, [familyId, place, pose, shown]);

  return { visitors, shown, show, available };
}
