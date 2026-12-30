"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { type RefObject, useEffect, useRef } from "react";
import type { CemeteryLayout } from "@/lib/graves/cemetery";
import { tombSize } from "@/lib/graves/tomb";

export type Step = "forward" | "backward" | "left" | "right";

const KEYS: Record<string, Step> = {
  KeyW: "forward", ArrowUp: "forward",
  KeyS: "backward", ArrowDown: "backward",
  KeyA: "left", ArrowLeft: "left",
  KeyD: "right", ArrowRight: "right",
};
/** Height of the eyes and metres in a second. */
const EYES = 1.62;
const SPEED = 3;

/** Where somebody on foot begins, and where they can go. */
export interface WalkGround {
  start: { x: number; z: number; yaw: number; pitch: number };
  free: (x: number, z: number) => boolean;
  /** Straight into something one is to walk around: which way to step aside. */
  around?: (x: number, z: number) => -1 | 0 | 1;
}

interface WalkProps {
  ground: WalkGround;
  /** Buttons held down on the screen. */
  held: RefObject<Set<Step>>;
}

/** Through the cemetery on foot: around the graves, not through them, and not close to those of others. */
export default function Walk({ ground, held }: WalkProps) {
  const camera = useThree((state) => state.camera);
  const canvas = useThree((state) => state.gl.domElement);
  const invalidate = useThree((state) => state.invalidate);
  const pressed = useRef(new Set<Step>());
  const look = useRef({ yaw: 0, pitch: 0 });

  const turn = useRef(() => {});
  useEffect(() => {
    turn.current = () => {
      camera.rotation.order = "YXZ";
      camera.rotation.set(look.current.pitch, look.current.yaw, 0);
      invalidate();
    };
  }, [camera, invalidate]);

  useEffect(() => {
    const { x, z, yaw, pitch } = ground.start;
    camera.position.set(x, EYES, z);
    look.current = { yaw, pitch };
    turn.current();
  }, [camera, ground]);

  useEffect(() => {
    const keys = pressed.current;
    const typing = (target: EventTarget | null) => target instanceof HTMLElement && /^(INPUT|SELECT|TEXTAREA)$/.test(target.tagName);
    const down = (event: KeyboardEvent) => {
      const step = KEYS[event.code];
      if (!step || typing(event.target) || event.ctrlKey || event.metaKey || event.altKey) return;
      event.preventDefault();
      keys.add(step);
      invalidate();
    };
    const up = (event: KeyboardEvent) => {
      const step = KEYS[event.code];
      if (step) keys.delete(step);
    };
    const release = () => keys.clear();
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", release);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", release);
      keys.clear();
    };
  }, [invalidate]);

  useEffect(() => {
    let from: { id: number; x: number; y: number } | null = null;
    const start = (event: PointerEvent) => {
      from ??= { id: event.pointerId, x: event.clientX, y: event.clientY };
    };
    const move = (event: PointerEvent) => {
      if (from?.id !== event.pointerId) return;
      const { current } = look;
      current.yaw += (event.clientX - from.x) * 0.004;
      current.pitch = Math.max(-0.9, Math.min(0.7, current.pitch + (event.clientY - from.y) * 0.003));
      from = { id: event.pointerId, x: event.clientX, y: event.clientY };
      turn.current();
    };
    const end = (event: PointerEvent) => {
      if (from?.id === event.pointerId) from = null;
    };
    canvas.addEventListener("pointerdown", start);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
    return () => {
      canvas.removeEventListener("pointerdown", start);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
    };
  }, [canvas]);

  useFrame(({ camera: walker }, delta) => {
    const going = (step: Step) => Number(pressed.current.has(step) || held.current.has(step));
    const ahead = going("forward") - going("backward");
    const aside = going("right") - going("left");
    if (!ahead && !aside) return;
    // A slow frame is a short step, not a leap through a wall.
    const length = (SPEED * Math.min(delta, 0.1)) / Math.hypot(ahead, aside);
    const { yaw } = look.current;
    const { x, z } = walker.position;
    const nextX = x + (Math.cos(yaw) * aside - Math.sin(yaw) * ahead) * length;
    const nextZ = z - (Math.sin(yaw) * aside + Math.cos(yaw) * ahead) * length;
    // Slide along whatever is in the way; whoever began between two close graves can step out.
    const stuck = !ground.free(x, z);
    const toX = stuck || ground.free(nextX, z) ? nextX : x;
    const toZ = stuck || ground.free(toX, nextZ) ? nextZ : z;
    const around = toZ === z && nextZ !== z ? (ground.around?.(toX, z) ?? 0) * length : 0;
    walker.position.set(toX + around, EYES, toZ);
    invalidate();
  });
  return null;
}

const GATE = 2;

/** The cemetery laid out by its plan. From the gate, or from the grave that was chosen. */
export const layoutGround = (layout: CemeteryLayout, selected: CemeteryLayout["spots"][number] | undefined): WalkGround => ({
  start: selected ? { x: selected.x, z: selected.z + 3.1, yaw: 0, pitch: -0.14 } : { x: 0, z: layout.depth / 2 + 4, yaw: 0, pitch: 0 },
  free: (x, z) => free(layout, x, z),
  // The altar behind the gate.
  around: (x, z) => (layout.altarZ !== null && Math.abs(z - layout.altarZ) < 2 && Math.abs(x) < layout.altarHalf + 0.4 ? (x < 0 ? -1 : 1) : 0),
});

function free({ width, depth, spots, strangers, built, altarZ, altarHalf }: CemeteryLayout, x: number, z: number): boolean {
  const [halfWidth, halfDepth] = [width / 2 - 0.6, depth / 2];
  if (z > halfDepth - 0.6) {
    // Through the gate and along the path outside.
    if (z > halfDepth + 8 || Math.abs(x) > (z > halfDepth + 0.6 ? 6 : GATE)) return false;
  } else if (Math.abs(x) > halfWidth || z < -halfDepth + 0.6) return false;
  if (altarZ !== null && Math.abs(x) < altarHalf + 0.3 && Math.abs(z - altarZ) < 1.2) return false;
  const blocked = ({ tomb, ...spot }: CemeteryLayout["spots"][number]) => {
    const { width: wide, length } = tombSize(tomb);
    return Math.abs(x - spot.x) < wide / 2 + 0.25 && Math.abs(z - spot.z) < length / 2 + 0.25;
  };
  if (spots.some(blocked)) return false;
  return ![...strangers, ...built].some((other) => Math.abs(x - other.x) < 1.35 && Math.abs(z - other.z) < 2);
}
