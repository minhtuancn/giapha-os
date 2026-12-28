/** One colour for each child of the root; whole class names, so that Tailwind finds them. */
const LINES = [
  { fill: "fill-teal-50 dark:fill-teal-950", stroke: "stroke-teal-600 dark:stroke-teal-500" },
  { fill: "fill-amber-50 dark:fill-amber-950", stroke: "stroke-amber-600 dark:stroke-amber-500" },
  { fill: "fill-sky-50 dark:fill-sky-950", stroke: "stroke-sky-600 dark:stroke-sky-500" },
  { fill: "fill-rose-50 dark:fill-rose-950", stroke: "stroke-rose-500 dark:stroke-rose-400" },
  { fill: "fill-violet-50 dark:fill-violet-950", stroke: "stroke-violet-500 dark:stroke-violet-400" },
  { fill: "fill-lime-50 dark:fill-lime-950", stroke: "stroke-lime-600 dark:stroke-lime-500" },
  { fill: "fill-orange-50 dark:fill-orange-950", stroke: "stroke-orange-500 dark:stroke-orange-400" },
  { fill: "fill-indigo-50 dark:fill-indigo-950", stroke: "stroke-indigo-500 dark:stroke-indigo-400" },
];
const ROOT = { fill: "fill-stone-100 dark:fill-stone-800", stroke: "stroke-stone-600 dark:stroke-stone-300" };

export function lineColor(branch: number) {
  return branch < 0 ? ROOT : LINES[branch % LINES.length];
}
