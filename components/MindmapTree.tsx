"use client";

import { ArrowsInLineVertical, ArrowsOutLineVertical } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { buildTree, mindLayout, years, type MindNode } from "@/lib/tree/layout";
import type { Person, Relationship } from "@/types";
import { buildAdjacencyLists } from "@/utils/treeHelpers";
import BaseToolbar from "./BaseToolbar";
import { useDashboard } from "./DashboardContext";
import { lineColor } from "./tree/palette";
import TreeCanvas from "./tree/TreeCanvas";
import { useTreeFilters } from "./tree/useTreeFilters";

interface MindmapTreeProps {
  personsMap: Map<string, Person>;
  relationships: Relationship[];
  roots: Person[];
  canExport?: boolean;
}

/** A larger family opens with its first generations only. */
const OPEN_ALL_UP_TO = 45;
const FIRST_GENERATIONS = 3;

const clip = (text: string, width: number) => {
  const room = Math.floor((width - 24) / 8.2);
  return text.length > room ? `${text.slice(0, room - 1)}…` : text;
};

export default function MindmapTree({ personsMap, relationships, roots, canExport }: MindmapTreeProps) {
  const t = useTranslations("tree");
  const { openPerson } = useDashboard();
  const filters = useTreeFilters();
  const wide = useMediaQuery("(min-width: 768px)");
  const root = roots[0];
  const adj = useMemo(() => buildAdjacencyLists(relationships, personsMap), [relationships, personsMap]);

  const [all, setAll] = useState<"open" | "closed" | null>(null);
  /** Nodes the user opened or closed, against the rule for all. */
  const [flipped, setFlipped] = useState<Set<string>>(new Set());

  const everyone = useMemo(() => (root ? buildTree(root.id, personsMap, adj, filters) : []), [root, personsMap, adj, filters]);
  const size = everyone.reduce((sum, node) => sum + node.descendants + 1, 0);
  const layout = useMemo(() => {
    if (!root || everyone.length === 0) return null;
    const closed = (generation: number) =>
      all === "open" ? false : all === "closed" ? generation >= 1 : size > OPEN_ALL_UP_TO && generation >= FIRST_GENERATIONS;
    const tops = buildTree(root.id, personsMap, adj, {
      ...filters,
      isCollapsed: (id, generation) => closed(generation) !== flipped.has(id),
    });
    return mindLayout(tops, wide);
  }, [root, everyone, personsMap, adj, filters, all, flipped, size, wide]);

  if (!root || !layout) return <p className="p-10 text-center text-stone-600 dark:text-stone-300">{t("noData")}</p>;

  const setEverything = (state: "open" | "closed") => {
    setAll(state);
    setFlipped(new Set());
  };
  const { box, nodes, links } = layout;
  const button =
    "flex h-11 items-center gap-1.5 px-3 text-sm font-semibold text-stone-600 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-700";

  return (
    <>
      <BaseToolbar filters={filters} canExport={canExport}>
        <div className="flex items-center overflow-hidden rounded-full border border-stone-200 bg-white shadow-sm dark:border-stone-700 dark:bg-stone-800">
          <button type="button" className={button} onClick={() => setEverything("closed")} title={t("toolbar.collapseAll")} aria-label={t("toolbar.collapseAll")}>
            <ArrowsInLineVertical weight="bold" className="size-5" aria-hidden="true" />
            <span className="hidden lg:inline">{t("toolbar.collapse")}</span>
          </button>
          <button type="button" className={button} onClick={() => setEverything("open")} title={t("toolbar.expandAll")} aria-label={t("toolbar.expandAll")}>
            <ArrowsOutLineVertical weight="bold" className="size-5" aria-hidden="true" />
            <span className="hidden lg:inline">{t("toolbar.expand")}</span>
          </button>
        </div>
      </BaseToolbar>
      <TreeCanvas
        viewKey={[root.id, filters.key, all, wide].join("|")}
        anchor={{ x: wide ? -box.minX : 0, y: -box.minY, middle: true }}
        label={t("viewOf", { name: root.full_name })}
      >
        <svg width={box.width} height={box.height} viewBox={`${box.minX} ${box.minY} ${box.width} ${box.height}`} className="block">
          {links.map(({ from, to }) => {
            const x1 = from.x + (to.side * from.width) / 2;
            const x2 = to.x - (to.side * to.width) / 2;
            const middle = (x1 + x2) / 2;
            return (
              <path
                key={to.node.person.id}
                d={`M${x1},${from.y} C${middle},${from.y} ${middle},${to.y} ${x2},${to.y}`}
                className={`fill-none ${lineColor(to.node.branch).stroke}`}
                strokeWidth={Math.min(7, 1.5 + Math.sqrt(to.node.descendants))}
                strokeOpacity={0.55}
                strokeLinecap="round"
              />
            );
          })}
          {nodes.map((placed) => (
            <MindBox
              key={placed.node.person.id}
              placed={placed}
              sideways={nodes.some((other) => other.side === -1) && placed.node.generation === 1}
              onOpen={openPerson}
              onToggle={(id) =>
                setFlipped((before) => {
                  const next = new Set(before);
                  if (!next.delete(id)) next.add(id);
                  return next;
                })
              }
            />
          ))}
        </svg>
      </TreeCanvas>
    </>
  );
}

function MindBox({
  placed,
  sideways,
  onOpen,
  onToggle,
}: {
  placed: MindNode;
  /** The root of a two-sided map: its button goes below, both sides are taken. */
  sideways: boolean;
  onOpen: (id: string) => void;
  onToggle: (id: string) => void;
}) {
  const t = useTranslations("tree");
  const { node, x, y, width, height, side } = placed;
  const { person, spouses, hasChildren, children, descendants, branch } = node;
  const color = lineColor(branch);
  const life = years(person);
  const left = x - width / 2;
  const top = y - height / 2;
  const open = children.length > 0;
  const root = branch < 0;
  const spouseTop = top + 12 + 18 * (life ? 2 : 1);

  return (
    <g>
      <rect
        x={left}
        y={top}
        width={width}
        height={height}
        rx={14}
        className={`${color.fill} ${color.stroke}`}
        strokeWidth={root ? 2.5 : 1.5}
      />
      <PersonArea x={left} y={top} width={width} height={spouses.length > 0 ? spouseTop - top : height} person={person} onOpen={onOpen}>
        <text x={left + 12} y={top + 25} className="fill-stone-900 text-[15px] font-bold dark:fill-stone-50">
          {clip(person.full_name, width)}
        </text>
        {life && (
          <text x={left + 12} y={top + 43} className="fill-stone-600 text-[13px] dark:fill-stone-300">
            {life}
          </text>
        )}
      </PersonArea>
      {spouses.map((spouse, index) => (
        <PersonArea key={spouse.id} x={left} y={spouseTop + index * 18} width={width} height={18} person={spouse} onOpen={onOpen}>
          <text x={left + 12} y={spouseTop + 13 + index * 18} className="fill-stone-700 text-[13px] dark:fill-stone-200">
            {clip(`+ ${spouse.full_name}`, width + 24)}
          </text>
        </PersonArea>
      ))}
      {hasChildren && (
        <g
          role="button"
          tabIndex={0}
          aria-expanded={open}
          aria-label={open ? t("collapseOf", { name: person.full_name }) : t("expandOf", { name: person.full_name, count: descendants })}
          className="export-hide cursor-pointer outline-none [&:focus-visible>circle]:stroke-[4]"
          transform={sideways ? `translate(${x},${top + height + 2})` : `translate(${x + (side * width) / 2 + side * 4},${y})`}
          onClick={() => onToggle(person.id)}
          onKeyDown={(event) => {
            if (event.key !== "Enter" && event.key !== " ") return;
            event.preventDefault();
            onToggle(person.id);
          }}
        >
          {/* Larger than it looks, for a finger. */}
          <circle r={22} className="fill-transparent stroke-none" />
          <circle r={open ? 10 : 14} className={`fill-white dark:fill-stone-900 ${color.stroke}`} strokeWidth={1.5} />
          <text textAnchor="middle" dy="0.35em" className="fill-stone-800 text-[12px] font-bold dark:fill-stone-100">
            {open ? "−" : descendants}
          </text>
        </g>
      )}
    </g>
  );
}

/** The part of a drawing that opens one person. */
export function PersonArea({
  x,
  y,
  width,
  height,
  person,
  onOpen,
  children,
}: {
  x: number;
  y: number;
  width: number;
  height: number;
  person: Person;
  onOpen: (id: string) => void;
  children: React.ReactNode;
}) {
  return (
    <g
      role="button"
      tabIndex={0}
      data-person-id={person.id}
      aria-label={[person.full_name, years(person)].filter(Boolean).join(", ")}
      className="cursor-pointer outline-none [&:focus-visible>rect]:stroke-teal-600 [&:hover>rect]:fill-black/5 dark:[&:hover>rect]:fill-white/10"
      onClick={() => onOpen(person.id)}
      onKeyDown={(event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        onOpen(person.id);
      }}
    >
      <title>{person.full_name}</title>
      <rect x={x} y={y} width={width} height={height} rx={12} className="fill-transparent stroke-transparent" strokeWidth={3} />
      {children}
    </g>
  );
}
