"use client";

import { CaretDown, CaretLeft, CaretRight, CaretUp } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { type RefObject, useEffect } from "react";
import type { Step } from "./scene/Walk";

/** Arrows to walk with a finger. They act as long as they are held. */
export default function WalkPad({ steps }: { steps: RefObject<Set<Step>> }) {
  const t = useTranslations("graveCare");
  const arrows = [
    ["forward", CaretUp, "col-start-2"],
    ["left", CaretLeft, "col-start-1 row-start-2"],
    ["backward", CaretDown, "col-start-2 row-start-2"],
    ["right", CaretRight, "col-start-3 row-start-2"],
  ] as const;
  useEffect(() => {
    const held = steps.current;
    return () => held.clear();
  }, [steps]);
  return (
    <div className="absolute bottom-3 left-3 z-10 grid touch-none grid-cols-3 gap-1 select-none">
      {arrows.map(([step, Icon, place]) => {
        const stop = () => steps.current.delete(step);
        return (
          <button
            key={step}
            type="button"
            aria-label={t(step)}
            className={`${place} flex size-12 items-center justify-center rounded-xl bg-white/90 text-stone-800 shadow-lg active:bg-teal-700 active:text-white dark:bg-stone-800/90 dark:text-stone-100`}
            onPointerDown={(event) => {
              event.currentTarget.setPointerCapture(event.pointerId);
              steps.current.add(step);
            }}
            onPointerUp={stop}
            onPointerCancel={stop}
            onLostPointerCapture={stop}
            onContextMenu={(event) => event.preventDefault()}
          >
            <Icon weight="bold" className="size-6" aria-hidden="true" />
          </button>
        );
      })}
    </div>
  );
}
