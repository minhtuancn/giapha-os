"use client";

import { type KeyboardEvent, type PointerEvent, useRef } from "react";

const turn = (degrees: number) => ((Math.round(degrees) % 360) + 360) % 360;
const STEPS: Record<string, number> = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 15, PageDown: -15 };

interface CompassProps {
  label: string;
  /** What is said of the direction, "Nam (180°)". */
  text: string;
  /** The letters at the four points, from north clockwise. */
  points: [string, string, string, string];
  value: number;
  onChange: (degrees: number) => void;
}

/** A dial with north up: drag the needle to where the front looks, or use the arrow keys. */
export default function Compass({ label, text, points, value, onChange }: CompassProps) {
  const dialRef = useRef<SVGSVGElement>(null);
  const point = (event: PointerEvent) => {
    const box = dialRef.current?.getBoundingClientRect();
    if (!box) return;
    const x = event.clientX - box.left - box.width / 2;
    const y = event.clientY - box.top - box.height / 2;
    if (Math.hypot(x, y) > 6) onChange(turn((Math.atan2(x, -y) * 180) / Math.PI));
  };
  const press = (event: KeyboardEvent) => {
    const next = event.key === "Home" ? 0 : event.key in STEPS ? value + STEPS[event.key] : null;
    if (next === null) return;
    event.preventDefault();
    onChange(turn(next));
  };
  return (
    <svg
      ref={dialRef}
      viewBox="-50 -50 100 100"
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={359}
      aria-valuenow={value}
      aria-valuetext={text}
      onKeyDown={press}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        point(event);
      }}
      onPointerMove={(event) => event.currentTarget.hasPointerCapture(event.pointerId) && point(event)}
      className="size-36 cursor-grab touch-none rounded-full text-stone-700 select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 active:cursor-grabbing dark:text-stone-200"
    >
      <circle r="48" className="fill-stone-100 stroke-stone-400 dark:fill-stone-800 dark:stroke-stone-500" />
      {Array.from({ length: 24 }, (_, index) => (
        <line key={index} y1={-47} y2={index % 6 ? -44 : -41} transform={`rotate(${index * 15})`} stroke="currentColor" />
      ))}
      {points.map((name, index) => (
        <text key={name} x={[0, 34, 0, -34][index]} y={[-31, 3.5, 38, 3.5][index]} textAnchor="middle" fontSize="10" fontWeight="700" fill="currentColor">
          {name}
        </text>
      ))}
      <g transform={`rotate(${value})`}>
        <path d="M0 -40 L7 0 L-7 0 Z" className="fill-teal-700 dark:fill-teal-400" />
        <path d="M0 24 L5 0 L-5 0 Z" className="fill-stone-400 dark:fill-stone-500" />
        <circle r="3.5" className="fill-white" />
      </g>
    </svg>
  );
}
