import type { ReactNode } from "react";
import type { TombStyle } from "@/lib/graves/tomb";

const stone = "fill-stone-500 dark:fill-stone-400";
const pale = "fill-stone-300 dark:fill-stone-600";
const grass = "fill-lime-700 dark:fill-lime-600";
const roof = "fill-orange-800 dark:fill-orange-700";

const Slab = ({ x = 0, headstone = true }: { x?: number; headstone?: boolean }) => (
  <g transform={`translate(${x} 0)`}>
    {headstone && <path className={stone} d="M50 40V18q0-4 5-4 5-6 5-6t5 6q5 0 5 4v22z" />}
    <path className={pale} d="M44 40h32v5H44zM40 45h40v7H40z" />
  </g>
);

const DRAWINGS: Record<TombStyle, ReactNode> = {
  slab: <Slab />,
  round: (
    <>
      <path className={stone} d="M50 34V14q0-4 5-4 5-6 5-6t5 6q5 0 5 4v20z" />
      <path className={grass} d="M38 42a22 16 0 0 1 44 0z" />
      <path className={pale} d="M36 42h48v10H36z" />
    </>
  ),
  pavilion: (
    <>
      <Slab />
      <path className={roof} d="M28 14 60 0l32 14zM33 14h4v38h-4zM83 14h4v38h-4z" />
    </>
  ),
  mound: (
    <>
      <path className={stone} d="M50 40V18q0-4 5-4 5-6 5-6t5 6q5 0 5 4v22z" />
      <path className={grass} d="M34 52a26 18 0 0 1 52 0z" />
    </>
  ),
  stupa: (
    <>
      <path className={pale} d="M44 32h32v20H44zM49 18h22v9H49zM53 8h14v6H53z" />
      <path className={roof} d="M40 32l5-5h30l5 5zM45 18l4-4h22l4 4zM50 8l10-8 10 8z" />
      <path className={stone} d="M52 36h16v14H52z" />
    </>
  ),
  urn: (
    <>
      <path className="fill-teal-700 dark:fill-teal-500" d="M56 8h8v3h3q-1 4 3 8 4 8-3 15H53q-7-7-3-15 4-4 3-8h3z" />
      <path className={pale} d="M46 34h28v18H46z" />
    </>
  ),
  double: (
    <>
      <Slab x={-23} />
      <Slab x={23} />
    </>
  ),
  double_shared: (
    <>
      <path className={stone} d="M30 40V18q0-4 14-4 16-6 16-6t16 6q14 0 14 4v22z" />
      <Slab x={-23} headstone={false} />
      <Slab x={23} headstone={false} />
    </>
  ),
};

/** A small drawing of a ready-made tomb, seen from the front. */
export default function TombPicture({ style, className }: { style: TombStyle; className?: string }) {
  return (
    <svg viewBox="0 0 120 58" className={className} aria-hidden="true">
      <path className="fill-stone-200 dark:fill-stone-700" d="M10 52h100v4H10z" />
      {DRAWINGS[style]}
    </svg>
  );
}
