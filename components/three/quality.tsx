"use client";

import { PerformanceMonitor } from "@react-three/drei";
import { useState } from "react";

/** From best to lightest: sharp, plain resolution, then without shadows. */
const LIGHTEST = 2;

// Kept for this visit, so the next scene does not stutter again. It only goes
// down: going back up would make a slow phone switch to and fro.
let deviceLevel = 0;

/** How finely to draw a scene. Call `lower` when the device cannot keep up. */
export function useSceneQuality(maxDpr: number) {
  const [level, setLevel] = useState(deviceLevel);
  return {
    dpr: [1, level === 0 ? maxDpr : 1] as [number, number],
    shadows: level < LIGHTEST,
    lower: () => {
      deviceLevel = Math.min(LIGHTEST, level + 1);
      setLevel(deviceLevel);
    },
  };
}

/**
 * Goes inside a Canvas and calls `onSlow` when it stays under about 40 frames
 * a second. A scene drawn on demand pauses between frames, which would look
 * slow, so it is not measured.
 */
export function SceneSpeed({ active, onSlow }: { active: boolean; onSlow: () => void }) {
  return active ? <PerformanceMonitor onDecline={onSlow} /> : null;
}
