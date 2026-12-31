"use client";

import { CircleNotch, Robot } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { type KeyboardEvent, type PointerEvent, useEffect, useRef, useState } from "react";
import { keep, kept } from "./store";

/** Where the bubble rests: against one side, so far up from the bottom. */
export interface Rest {
  side: "left" | "right";
  bottom: number;
}
const KEY = "giapha.assistant.bubble";
const SIZE = 56;
const EDGE = 16;
/** A finger that moves less than this taps. */
const TAP = 8;
/** On a phone it stays above the menu at the bottom. */
const lowest = () => (matchMedia("(min-width: 768px)").matches ? EDGE : 88);
const highest = () => Math.max(lowest(), window.innerHeight - SIZE - 80);
export const clampRest = ({ side, bottom }: Rest): Rest => ({ side, bottom: Math.round(Math.min(Math.max(bottom, lowest()), highest())) });
const STEP = 48;

/** Moved where the user lets it go, to the nearer side; kept for the next visit. */
export function restFrom(x: number, y: number, width: number, height: number): Rest {
  return { side: x < width / 2 ? "left" : "right", bottom: height - y - SIZE / 2 };
}

/**
 * The assistant, folded into a round button that floats over every page.
 * It is dragged with a mouse or a finger, and moved with the arrow keys.
 */
export default function Bubble({ onOpen, news, busy }: { onOpen: () => void; news: boolean; busy: boolean }) {
  const t = useTranslations("assistant");
  const [rest, setRest] = useState<Rest>(() => clampRest(kept<Rest>(KEY, { side: "right", bottom: lowest() })));
  const [held, setHeld] = useState<{ x: number; y: number } | null>(null);
  const start = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const dragged = useRef(false);

  useEffect(() => {
    const fit = () => setRest((before) => clampRest(before));
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);

  const settle = (next: Rest) => {
    const fitted = clampRest(next);
    setRest(fitted);
    keep(KEY, fitted);
  };

  const down = (event: PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return;
    start.current = { x: event.clientX, y: event.clientY, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const move = (event: PointerEvent<HTMLButtonElement>) => {
    const from = start.current;
    if (!from) return;
    if (!from.moved && Math.hypot(event.clientX - from.x, event.clientY - from.y) < TAP) return;
    from.moved = true;
    setHeld({ x: event.clientX, y: event.clientY });
  };
  const up = (event: PointerEvent<HTMLButtonElement>) => {
    const from = start.current;
    start.current = null;
    setHeld(null);
    if (!from?.moved) return;
    dragged.current = true;
    settle(restFrom(event.clientX, event.clientY, window.innerWidth, window.innerHeight));
  };
  const key = (event: KeyboardEvent<HTMLButtonElement>) => {
    const moves: Record<string, () => Rest> = {
      ArrowLeft: () => ({ ...rest, side: "left" }),
      ArrowRight: () => ({ ...rest, side: "right" }),
      ArrowUp: () => ({ ...rest, bottom: rest.bottom + STEP }),
      ArrowDown: () => ({ ...rest, bottom: rest.bottom - STEP }),
    };
    if (!moves[event.key]) return;
    event.preventDefault();
    settle(moves[event.key]());
  };

  const place = held
    ? { left: held.x - SIZE / 2, top: held.y - SIZE / 2 }
    : { [rest.side]: `calc(${EDGE}px + env(safe-area-inset-${rest.side}))`, bottom: `calc(${rest.bottom}px + env(safe-area-inset-bottom))` };

  return (
    <button
      type="button"
      data-testid="assistant-bubble"
      aria-label={news ? t("bubbleNews") : t("bubble")}
      title={t("bubbleHint")}
      onClick={() => {
        if (dragged.current) return void (dragged.current = false);
        onOpen();
      }}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={() => {
        start.current = null;
        setHeld(null);
      }}
      onKeyDown={key}
      style={{ ...place, width: SIZE, height: SIZE }}
      className={`no-export fixed z-[85] inline-flex touch-none select-none items-center justify-center rounded-full bg-teal-700 text-white shadow-lg ring-4 ring-white/70 transition-[transform,box-shadow] hover:bg-teal-800 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-amber-500 dark:ring-stone-900/70 ${held ? "scale-110 cursor-grabbing shadow-2xl" : "cursor-grab"}`}
    >
      {busy ? <CircleNotch weight="bold" className="size-7 animate-spin" aria-hidden="true" /> : <Robot weight="duotone" className="size-7" aria-hidden="true" />}
      {news && <span className="absolute -right-0.5 -top-0.5 size-4 rounded-full border-2 border-white bg-amber-500 dark:border-stone-900" aria-hidden="true" />}
    </button>
  );
}
