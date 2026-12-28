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

const lime = "fill-amber-100 dark:fill-amber-200/70";
const blue = "fill-slate-400 dark:fill-slate-500";
const red = "fill-red-900 dark:fill-red-800";
const tile = "fill-teal-600 dark:fill-teal-500";

/** An eave whose corners turn up, `half` wide on both sides of the middle. */
const eave = (y: number, half: number, rise: number) =>
  `M${60 - half} ${y - 2}Q${60 - half * 0.7} ${y} ${60 - half * 0.3} ${y - rise}h${half * 0.6}Q${60 + half * 0.7} ${y} ${60 + half} ${y - 2}L${60 + half * 0.8} ${y + 2}H${60 - half * 0.8}z`;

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
  cross: (
    <>
      <path className={stone} d="M57 2h6v10h9v6h-9v22h-6V18h-9v-6h9z" />
      <path className={pale} d="M44 38h32v6H44zM40 44h40v8H40z" />
    </>
  ),
  nisan: (
    <>
      <path className={tile} d="M40 48V24q0-6 7-10 7 4 7 10v24zM74 48V34q0-4 5-7 5 3 5 7v14z" />
      <path className={grass} d="M48 48q14-12 30 0z" />
      <path className={pale} d="M36 47h50v5H36z" />
    </>
  ),
  martyr: (
    <>
      <Slab />
      <path className="fill-yellow-300" d="m60 15 1.8 5.5h5.8l-4.7 3.4 1.8 5.5-4.7-3.4-4.7 3.4 1.8-5.5-4.7-3.4h5.8z" />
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
  north_roofed: (
    <>
      <path className={blue} d={eave(10, 15, 6)} />
      <path className={blue} d={eave(20, 25, 7)} />
      <path className={blue} d="M42 21h4v31h-4zM74 21h4v31h-4z" />
      <path className={stone} d="M51 40V28q9-7 18 0v12z" />
      <path className={pale} d="M48 40h24v5H48zM45 45h30v7H45z" />
    </>
  ),
  north_balustrade: (
    <>
      <path className={blue} d="M34 40V18q8-2 10-6 16-9 32 0 2 4 10 6v22z" />
      <path className={stone} d="M51 40V22q9-7 18 0v18z" />
      <path className={pale} d="M28 36h3v16h-3zM42 40h3v12h-3zM75 40h3v12h-3zM89 36h3v16h-3zM28 41h17v3H28zM75 41h17v3H75zM28 47h17v3H28zM75 47h17v3H75z" />
    </>
  ),
  north_double: (
    <>
      <path className={blue} d={eave(10, 26, 6)} />
      <path className={blue} d={eave(20, 42, 7)} />
      <path className={blue} d="M24 21h4v31h-4zM92 21h4v31h-4z" />
      <path className={stone} d="M36 40V28q24-9 48 0v12z" />
      <path className={pale} d="M32 41h26v11H32zM62 41h26v11H62z" />
    </>
  ),
  central_ring: (
    <>
      <path className={lime} d="M42 34V14q6-2 8-5 10-6 20 0 2 3 8 5v20z" />
      <path className={tile} d="M48 18h24v12H48z" />
      <path className={lime} d="M26 34q34-12 68 0v18h-8V40q-26-8-52 0v12h-8z" />
      <path className={pale} d="M46 48q14-14 28 0v4H46z" />
    </>
  ),
  central_mosaic: (
    <>
      <path className="fill-amber-500" d={eave(11, 16, 7)} />
      <path className="fill-amber-500" d={eave(21, 28, 7)} />
      <path className={tile} d="M40 22h5v30h-5zM75 22h5v30h-5z" />
      <path className={stone} d="M51 40V28q9-7 18 0v12z" />
      <path className={pale} d="M47 40h26v12H47z" />
    </>
  ),
  central_double: (
    <>
      <path className={lime} d="M34 34V14q8-2 10-5 16-6 32 0 2 3 10 5v20z" />
      <path className={tile} d="M42 18h36v12H42z" />
      <path className={lime} d="M14 34q46-12 92 0v18h-8V40q-38-8-76 0v12h-8z" />
      <path className={pale} d="M31 48q13-14 26 0v4H31zM63 48q13-14 26 0v4H63z" />
    </>
  ),
  south_canopy: (
    <>
      <path className={tile} d="M46 12l6-8h16l6 8z" />
      <path className={red} d="M36 12h48v3H36z" />
      <path className={pale} d="M34 15h52v4H34zM40 19h4v33h-4zM76 19h4v33h-4z" />
      <path className={stone} d="M51 38V26q9-7 18 0v12z" />
      <path className={red} d="M50 38h20v6H50zM47 44h26v8H47z" />
    </>
  ),
  south_turtle: (
    <>
      <path className={stone} d="M50 32V14q0-4 5-4 5-6 5-6t5 6q5 0 5 4v18z" />
      <path className={lime} d="M30 26h6v26h-6zM84 26h6v26h-6zM36 34h48v18H36z" />
      <path className="fill-yellow-700 dark:fill-yellow-600" d="M38 52q2-22 22-22t22 22z" />
      <path className="fill-yellow-600 dark:fill-yellow-500" d="M55 36h10l5 7-5 7H55l-5-7z" />
    </>
  ),
  south_double: (
    <>
      <path className={roof} d="M18 16 34 3h52l16 13z" />
      <path className={pale} d="M20 16h80v3H20zM25 19h4v33h-4zM91 19h4v33h-4z" />
      <path className={stone} d="M36 38V27q24-9 48 0v11z" />
      <path className={red} d="M34 38h22v14H34zM64 38h22v14H64z" />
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
