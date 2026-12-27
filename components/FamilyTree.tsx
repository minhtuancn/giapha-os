"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";

import { usePanZoom } from "@/hooks/usePanZoom";
import { Branch, Person, Relationship } from "@/types";
import { useDashboard } from "./DashboardContext";
import FamilyNodeCard from "./FamilyNodeCard";
import TreeToolbar from "./TreeToolbar";

import { buildAdjacencyLists, computeHighlightPath, getFilteredTreeData } from "@/utils/treeHelpers";

export default function FamilyTree({
  personsMap,
  relationships,
  roots,
  branches,
  canEdit,
  canExport,
}: {
  personsMap: Map<string, Person>;
  relationships: Relationship[];
  roots: Person[];
  branches?: Branch[];
  canEdit?: boolean;
  canExport?: boolean;
}) {
  const t = useTranslations("tree");
  const containerRef = useRef<HTMLDivElement>(null);
  const [hideRes, setHideRes] = useState(false);
  const [hideDau, setHideDau] = useState(false);
  const [hideMales, setHideMales] = useState(false);
  const [hideFemales, setHideFemales] = useState(false);
  // Generation range filter — generation 1 = root. null = no limit.
  const [genFrom, setGenFrom] = useState<number | null>(null);
  const [genTo, setGenTo] = useState<number | null>(null);
  // Per-node collapse/expand — lets users hide one subtree to declutter the tree.
  const [collapsedNodes, setCollapsedNodes] = useState<Set<string>>(new Set());

  const toggleCollapse = useCallback((personId: string) => {
    setCollapsedNodes((prev) => {
      const next = new Set(prev);
      if (next.has(personId)) next.delete(personId);
      else next.add(personId);
      return next;
    });
  }, []);

  const { showAvatar, setMemberModalId } = useDashboard();

  // The hover highlight belongs to the tree it was made on. A filter can remove
  // the hovered node without a mouseleave, which would leave the rest faded.
  const [highlight, setHighlight] = useState<{ tree: string; path: Set<string> } | null>(null);
  const treeKey = [roots.map((r) => r.id), hideRes, hideDau, hideMales, hideFemales, genFrom, genTo, personsMap.size].join("|");
  const highlightedPath = highlight?.tree === treeKey ? highlight.path : null;
  const setHighlightedPath = (path: Set<string> | null) =>
    setHighlight(path && { tree: treeKey, path });


  const branchesMap = useMemo(() => {
    const m = new Map<string, Branch>();
    if (branches) for (const b of branches) m.set(b.id, b);
    return m;
  }, [branches]);

  const {
    scale,
    isPressed,
    isDragging,
    handlers: {
      handleMouseDown,
      handleMouseMove,
      handleMouseUpOrLeave,
      handleClickCapture,
      handleZoomIn,
      handleZoomOut,
      handleResetZoom,
    },
  } = usePanZoom(containerRef);

  useEffect(() => {
    // Center the scroll area horizontally on initial render
    if (containerRef.current) {
      const el = containerRef.current;
      el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
    }
  }, [roots]);

  // Position generation labels to align with tree levels
  useEffect(() => {
    const positionLabels = () => {
      if (!containerRef.current) return;
      const labels = containerRef.current.querySelectorAll(".generation-label");
      const nodes = containerRef.current.querySelectorAll(".node-container");
      if (labels.length === 0 || nodes.length === 0) return;

      // Find the top offset of each level (single containerRect call)
      const levelTops = new Map<number, number>();
      const containerRect = containerRef.current!.getBoundingClientRect();
      const scrollTop = containerRef.current!.scrollTop;
      nodes.forEach((node) => {
        const level = parseInt(node.getAttribute("data-level") ?? "0");
        const top = node.getBoundingClientRect().top - containerRect.top + scrollTop;
        if (!levelTops.has(level) || top < levelTops.get(level)!) {
          levelTops.set(level, top);
        }
      });

      labels.forEach((label, idx) => {
        const top = levelTops.get(idx);
        if (top != null) {
          (label as HTMLElement).style.position = "absolute";
          (label as HTMLElement).style.top = `${top}px`;
          (label as HTMLElement).style.left = "4px";
        }
      });
    };
    const rafId = requestAnimationFrame(positionLabels);
    return () => cancelAnimationFrame(rafId);
  }, [roots, personsMap, relationships, showAvatar, scale, hideRes, hideDau, hideMales, hideFemales]);

  // Equalize heights across sibling nodes at the same tree level using ResizeObserver
  const observerRef = useRef<ResizeObserver | null>(null);
  const equalizeRafRef = useRef<number>(0);

  const equalizeHeights = useCallback(() => {
    if (!containerRef.current) return;
    const nodes = containerRef.current.querySelectorAll(".node-container");
    const levelMap: Record<string, HTMLElement[]> = {};

    nodes.forEach((node) => {
      const level = node.getAttribute("data-level");
      if (level != null) {
        if (!levelMap[level]) levelMap[level] = [];
        levelMap[level].push(node as HTMLElement);
      }
    });

    Object.values(levelMap).forEach((levelNodes) => {
      // Reset min-height first to get natural height
      levelNodes.forEach((node) => {
        const innerFlex = node.firstElementChild as HTMLElement;
        if (innerFlex) innerFlex.style.minHeight = "0px";
      });

      let maxHeight = 0;
      // Find the maximum height in this level
      levelNodes.forEach((node) => {
        const innerFlex = node.firstElementChild as HTMLElement;
        if (innerFlex) {
          maxHeight = Math.max(maxHeight, innerFlex.offsetHeight);
        }
      });

      // Apply max height to all nodes in this level
      levelNodes.forEach((node) => {
        const innerFlex = node.firstElementChild as HTMLElement;
        if (innerFlex && maxHeight > 0) {
          innerFlex.style.minHeight = `${maxHeight}px`;
        }
      });
    });
  }, []);

  useEffect(() => {
    if (!containerRef.current) return;

    // Disconnect previous observer if any
    if (observerRef.current) {
      observerRef.current.disconnect();
    }

    const debouncedEqualize = () => {
      cancelAnimationFrame(equalizeRafRef.current);
      equalizeRafRef.current = requestAnimationFrame(equalizeHeights);
    };

    const observer = new ResizeObserver(debouncedEqualize);
    observerRef.current = observer;

    // Observe all current node-container elements
    const nodes = containerRef.current.querySelectorAll(".node-container");
    nodes.forEach((node) => observer.observe(node));

    // Also run once immediately to handle initial layout
    debouncedEqualize();

    return () => {
      observer.disconnect();
      cancelAnimationFrame(equalizeRafRef.current);
    };
  }, [
    roots,
    personsMap,
    relationships,
    showAvatar,
    scale,
    hideRes,
    hideDau,
    hideMales,
    hideFemales,
    equalizeHeights,
  ]);

  const adj = useMemo(
    () => buildAdjacencyLists(relationships, personsMap),
    [relationships, personsMap],
  );

  // Parent lookup (child -> parents) to render the in-law branch:
  // when someone marries into another branch, show the spouse's parents
  // so the connection between the two branches is visible.
  const parentsByChildId = useMemo(() => {
    const m = new Map<string, Person[]>();
    relationships.forEach((r) => {
      if (
        r.type === "biological_child" ||
        r.type === "adopted_child" ||
        r.type === "parent_child"
      ) {
        const parent = personsMap.get(r.person_a);
        if (parent) {
          const arr = m.get(r.person_b) ?? [];
          arr.push(parent);
          m.set(r.person_b, arr);
        }
      }
    });
    return m;
  }, [relationships, personsMap]);

  const getTreeData = (personId: string) =>
    getFilteredTreeData(personId, personsMap, adj, {
      hideRes,
      hideDau,
      hideMales,
      hideFemales,
    });

  // Recursive function for rendering nodes
  // Tracks visited IDs to prevent infinite loops from circular relationships
  const renderTreeNode = (
    personId: string,
    visited: Set<string> = new Set(),
    level: number = 0,
  ): React.ReactNode => {
    if (visited.has(personId)) return null; // cycle guard

    // Clone the visited Set per node so sibling branches don't interfere
    const nextVisited = new Set(visited);
    nextVisited.add(personId);

    const data = getTreeData(personId);
    if (!data.person) return null;

    // Generation range filter — generation 1 = root (level 0). Nodes outside
    // the range are not rendered, but their children are still visited (if in range).
    const gen = level + 1;
    if (genFrom != null && gen < genFrom) {
      return (
        <React.Fragment>
          {data.children.map((child) => (
            <React.Fragment key={child.id}>
              {renderTreeNode(child.id, nextVisited, level + 1)}
            </React.Fragment>
          ))}
        </React.Fragment>
      );
    }
    if (genTo != null && gen > genTo) return null;

    const isHighlightActive = highlightedPath !== null;
    const isOnPath = isHighlightActive && highlightedPath.has(personId);
    const isDimmed = isHighlightActive && !isOnPath;

    return (
      <li>
        <div
          className={`node-container inline-flex flex-col items-center transition-opacity duration-200 ${isDimmed ? "opacity-25" : ""}`}
          data-level={level}
          data-person-id={personId}
          onMouseEnter={() => {
            if (!isHighlightActive) {
              setHighlightedPath(computeHighlightPath(personId, adj));
            }
          }}
          onMouseLeave={() => {
            if (isHighlightActive) setHighlightedPath(null);
          }}
        >
          {/* Main Person & Spouses Row */}
          <div
            className={`flex relative z-10 items-stretch h-full gap-2 p-1 transition-opacity`}
          >
            <FamilyNodeCard
              person={data.person}
              level={level}
              branchesMap={branchesMap}
              isHighlighted={isOnPath}
              isExpandable={data.children.length > 0}
              isExpanded={!collapsedNodes.has(personId)}
              onToggleExpand={() => toggleCollapse(personId)}
            />

            {data.spouses.length > 0 &&
              data.spouses.map((spouseData, idx) => {
                const spouseOnPath =
                  isHighlightActive && highlightedPath.has(spouseData.person.id);
                return (
                  <div
                    key={spouseData.person.id}
                    className={`flex relative transition-opacity duration-200 ${
                      isHighlightActive && !spouseOnPath ? "opacity-25" : ""
                    }`}
                    onMouseEnter={() => {
                      if (!isHighlightActive) {
                        setHighlightedPath(computeHighlightPath(personId, adj));
                      }
                    }}
                    onMouseLeave={() => {
                      if (isHighlightActive) setHighlightedPath(null);
                    }}
                  >
                    <FamilyNodeCard
                      isRingVisible={idx === 0}
                      isPlusVisible={idx > 0}
                      person={spouseData.person}
                      role={spouseData.person.gender === "male" ? t("spouse.male") : t("spouse.female")}
                      note={spouseData.note}
                      level={level}
                      branchesMap={branchesMap}
                      isHighlighted={spouseOnPath}
                    />
                    {/* In-law branch: the spouse's parents, when present in the data */}
                    {(() => {
                      const spouseParents = parentsByChildId.get(spouseData.person.id) ?? [];
                      if (spouseParents.length === 0) return null;
                      return (
                        <div className="mt-1 flex flex-col items-center gap-0.5">
                          <span className="text-[8px] uppercase tracking-widest text-stone-400 font-bold">
                            {t("inLawBranch")}
                          </span>
                          <div className="flex flex-wrap justify-center gap-1">
                            {spouseParents.map((parent) => (
                              <button
                                key={parent.id}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setMemberModalId(parent.id);
                                }}
                                className="flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-stone-100/80 dark:bg-stone-800/80 border border-stone-200/60 dark:border-stone-700/60 text-[9px] font-medium text-stone-600 dark:text-stone-300 hover:border-teal-300 hover:text-teal-700 transition-colors dark:hover:border-teal-800 dark:hover:text-teal-300"
                                title={parent.full_name}
                              >
                                <span className="text-stone-400">
                                  {parent.gender === "male" ? t("parentShort.male") : t("parentShort.female")}
                                </span>
                                <span className="max-w-[80px] truncate">{parent.full_name}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                );
              })}
          </div>
        </div>

        {/* Render Children (if any, and not collapsed by the per-node toggle) */}
        {data.children.length > 0 && !collapsedNodes.has(personId) && (
          <ul>
            {data.children.map((child) => (
              <React.Fragment key={child.id}>
                {renderTreeNode(child.id, nextVisited, level + 1)}
              </React.Fragment>
            ))}
          </ul>
        )}
      </li>
    );
  };

  // Collect generation labels — generation 1 = root (level 0), numbered by
  // tree level so they match the "from generation X to Y" filter (root is always 1).
  const generationLabels = useMemo(() => {
    const labels = new Map<number, number>(); // level -> generation number
    const visited = new Set<string>();
    const collectGenerations = (personId: string, level: number) => {
      if (visited.has(personId)) return;
      visited.add(personId);
      if (!labels.has(level)) {
        labels.set(level, level + 1);
      }
      const children = adj.childrenByPersonId.get(personId) ?? [];
      for (const child of children) {
        collectGenerations(child.id, level + 1);
      }
    };
    roots.forEach((root) => collectGenerations(root.id, 0));
    return labels;
  }, [roots, adj]);

  if (roots.length === 0)
    return (
      <div className="text-center p-10 text-stone-500 dark:text-stone-400">
        {t("noData")}
      </div>
    );

  return (
    <div className="w-full h-full relative">
      <TreeToolbar
        scale={scale}
        handleZoomIn={handleZoomIn}
        handleZoomOut={handleZoomOut}
        handleResetZoom={handleResetZoom}
        hideRes={hideRes}
        setHideRes={setHideRes}
        hideDau={hideDau}
        setHideDau={setHideDau}
        hideMales={hideMales}
        setHideMales={setHideMales}
        hideFemales={hideFemales}
        setHideFemales={setHideFemales}
        genFrom={genFrom}
        setGenFrom={setGenFrom}
        genTo={genTo}
        setGenTo={setGenTo}
        canEdit={canEdit}
        canExport={canExport}
      />

      <div
        ref={containerRef}
        className={`w-full h-full overflow-auto touch-none bg-stone-50 dark:bg-stone-900 ${isPressed ? "cursor-grabbing" : "cursor-grab"}`}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUpOrLeave}
        onMouseLeave={handleMouseUpOrLeave}
        onClickCapture={handleClickCapture}
        onDragStart={(e) => e.preventDefault()} // Prevent browser default dragging of links/images
      >
        {/* We use a style block to inject the CSS logic for the family tree lines */}
        <style
          dangerouslySetInnerHTML={{
            __html: `
        .css-tree ul {
          padding-top: 30px; 
          position: relative;
          display: flex;
          justify-content: center;
          padding-left: 0;
          user-select: none;
        }

        .css-tree li {
          float: left; text-align: center;
          list-style-type: none;
          position: relative;
          padding: 30px 5px 0 5px;
        }

        /* Connecting lines - Premium Amber */
        .css-tree li::before, .css-tree li::after {
          content: '';
          position: absolute; top: 0; right: 50%;
          border-top: 2px solid rgba(180, 83, 9, 0.3);
          width: 50%; height: 30px;
        }
        .css-tree li::after {
          right: auto; left: 50%;
          border-left: 2px solid rgba(180, 83, 9, 0.3);
        }

        /* Remove left-right connectors from elements without siblings */
        .css-tree li:only-child::after {
          display: none;
        }
        .css-tree li:only-child::before {
          content: '';
          position: absolute;
          top: 0;
          left: 50%;
          border-left: 2px solid rgba(180, 83, 9, 0.3);
          width: 0;
          height: 30px;
        }

        /* Remove top connector from first child */
        .css-tree ul:first-child > li {
          padding-top: 0px;
        }
        .css-tree ul:first-child > li::before {
          display: none;
        }

        /* Remove left connector from first child and right connector from last child */
        .css-tree li:first-child::before, .css-tree li:last-child::after {
          border: 0 none;
        }

        /* Add back the vertical connector to the last nodes */
        .css-tree li:last-child::before {
          border-right: 2px solid rgba(180, 83, 9, 0.3);
          border-radius: 0 12px 0 0;
        }
        .css-tree li:first-child::after {
          border-radius: 12px 0 0 0;
        }

        /* Downward connectors from parents */
        .css-tree ul ul::before {
          content: '';
          position: absolute; top: 0; left: 50%;
          border-left: 2px solid rgba(180, 83, 9, 0.3);
          width: 0; height: 30px;
        }
      `,
          }}
        />

        {/* 
        Use w-max to prevent wrapping and allow scrolling. 
        mx-auto centers it if smaller than screen. 
        p-8 adds padding inside scroll area.
      */}
        <div
          id="export-container"
          className={`w-max min-w-full mx-auto p-4 css-tree transition-all duration-200 relative ${isDragging ? "opacity-90" : ""}`}
          style={{
            transform: `scale(${scale})`,
            transformOrigin: "top center",
          }}
        >
          {/* Generation labels on the left side */}
          {generationLabels.size > 0 && (
            <div className="generation-labels absolute left-0 top-0 z-10 pointer-events-none" aria-hidden="true">
              {Array.from(generationLabels.entries())
                .sort((a, b) => a[0] - b[0])
                .map(([, gen]) => (
                  <div
                    key={gen}
                    className="generation-label text-xs font-bold text-amber-600/70 bg-amber-50/80 border border-amber-200/40 rounded-full px-2 py-0.5 whitespace-nowrap dark:text-amber-400 dark:bg-amber-900/30 dark:border-amber-800/40"
                    data-generation={gen}
                  >
                    {t("generation", { generation: gen })}
                  </div>
                ))}
            </div>
          )}
          <ul>
            {roots.map((root) => (
              <React.Fragment key={root.id}>
                {renderTreeNode(root.id)}
              </React.Fragment>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
