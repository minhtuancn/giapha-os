"use client";

import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { bubbleLayout, buildTree, nameLines, years, type Bubble } from "@/lib/tree/layout";
import type { Person, Relationship } from "@/types";
import { buildAdjacencyLists } from "@/utils/treeHelpers";
import BaseToolbar from "./BaseToolbar";
import { useDashboard } from "./DashboardContext";
import { lineColor } from "./tree/palette";
import TreeCanvas from "./tree/TreeCanvas";
import { useTreeFilters } from "./tree/useTreeFilters";

interface BubbleMapTreeProps {
  personsMap: Map<string, Person>;
  relationships: Relationship[];
  roots: Person[];
  canExport?: boolean;
}

/** The founder in the middle, one ring for each generation, one colour for each line. */
export default function BubbleMapTree({ personsMap, relationships, roots, canExport }: BubbleMapTreeProps) {
  const t = useTranslations("tree");
  const { openPerson } = useDashboard();
  const filters = useTreeFilters();
  const root = roots[0];
  const layout = useMemo(() => {
    if (!root) return null;
    const tops = buildTree(root.id, personsMap, buildAdjacencyLists(relationships, personsMap), filters);
    return tops.length > 0 ? bubbleLayout(tops) : null;
  }, [root, personsMap, relationships, filters]);

  if (!root || !layout) return <p className="p-10 text-center text-stone-600 dark:text-stone-300">{t("noData")}</p>;
  const { box, bubbles, links, rings } = layout;

  return (
    <>
      <BaseToolbar filters={filters} canExport={canExport} />
      <TreeCanvas
        viewKey={[root.id, filters.key].join("|")}
        anchor={{ x: -box.minX, y: -box.minY, middle: true }}
        label={t("viewOf", { name: root.full_name })}
      >
        <svg width={box.width} height={box.height} viewBox={`${box.minX} ${box.minY} ${box.width} ${box.height}`} className="block">
          {rings.map(({ generation, radius }) => (
            <circle key={generation} r={radius} className="fill-none stroke-stone-200 dark:stroke-stone-700" strokeWidth={2} strokeDasharray="4 8" />
          ))}
          {links.map(({ from, to }) => (
            <path
              key={to.person.id}
              d={curve(from, to)}
              className={`fill-none ${lineColor(to.node.branch).stroke}`}
              strokeWidth={Math.min(9, 2 + Math.sqrt(to.node.descendants))}
              strokeOpacity={0.45}
              strokeLinecap="round"
            />
          ))}
          {bubbles.map((bubble) => (
            <BubbleShape key={`${bubble.node.person.id}-${bubble.person.id}`} bubble={bubble} onOpen={openPerson} />
          ))}
          {rings.map(({ generation, radius }) => (
            <text
              key={generation}
              y={-radius}
              dy="0.35em"
              textAnchor="middle"
              className="pointer-events-none fill-amber-800 stroke-stone-50 text-[15px] font-bold dark:fill-amber-300 dark:stroke-stone-900"
              strokeWidth={5}
              paintOrder="stroke"
            >
              {t("generation", { generation })}
            </text>
          ))}
        </svg>
      </TreeCanvas>
    </>
  );
}

/** Leaves the parent towards the outside and bends to the child. */
function curve(from: Bubble, to: Bubble): string {
  const inner = Math.hypot(from.x, from.y);
  const outer = Math.hypot(to.x, to.y) || 1;
  const middle = (inner + outer) / 2;
  const start = inner < 1 || from.node.generation === 1 ? { x: to.x / outer, y: to.y / outer } : { x: from.x / inner, y: from.y / inner };
  return `M${from.x},${from.y} C${start.x * middle},${start.y * middle} ${(to.x / outer) * middle},${(to.y / outer) * middle} ${to.x},${to.y}`;
}

function BubbleShape({ bubble, onOpen }: { bubble: Bubble; onOpen: (id: string) => void }) {
  const { person, node, spouse, x, y, r } = bubble;
  const color = lineColor(node.branch);
  const lines = nameLines(person.full_name, r > 40 ? 11 : 9).slice(0, 3);
  const life = years(person);
  const font = spouse ? 10.5 : r > 50 ? 14 : 12;
  const rows = lines.length + (life ? 1 : 0);
  const first = -((rows - 1) * font * 1.15) / 2;
  return (
    <g
      role="button"
      tabIndex={0}
      data-person-id={person.id}
      aria-label={[person.full_name, life].filter(Boolean).join(", ")}
      transform={`translate(${x},${y})`}
      className="cursor-pointer outline-none [&:focus-visible>circle]:stroke-[6] [&:hover>circle]:stroke-[5]"
      onClick={() => onOpen(person.id)}
      onKeyDown={(event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        onOpen(person.id);
      }}
    >
      <title>{person.full_name}</title>
      <circle r={r - 1.5} className={`${spouse ? "fill-white dark:fill-stone-900" : color.fill} ${color.stroke}`} strokeWidth={spouse ? 1.5 : 3} strokeDasharray={spouse ? "4 3" : undefined} />
      {lines.map((line, index) => (
        <text
          key={index}
          y={first + index * font * 1.15}
          dy="0.35em"
          textAnchor="middle"
          fontSize={font}
          className="fill-stone-900 font-bold dark:fill-stone-50"
        >
          {line}
        </text>
      ))}
      {life && (
        <text y={first + lines.length * font * 1.15} dy="0.35em" textAnchor="middle" fontSize={font - 2} className="fill-stone-600 dark:fill-stone-300">
          {life}
        </text>
      )}
    </g>
  );
}
