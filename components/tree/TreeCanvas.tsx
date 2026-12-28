"use client";

import { CornersOut, Minus, Plus } from "@phosphor-icons/react";
import { select, zoom, zoomIdentity, zoomTransform, type ZoomBehavior } from "d3";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, type ReactNode } from "react";

/** Below this scale the names cannot be read, so the tree opens on its root instead of whole. */
const READABLE = 0.6;
const SCALES: [number, number] = [0.04, 2.5];
const MARGIN = 16;

interface TreeCanvasProps {
  children: ReactNode;
  /** The tree is put back in place when this changes: another root, view or filter. */
  viewKey: string;
  /** What to open on when the whole tree is too small to read, in pixels of the content. Default: top centre. */
  anchor?: { x: number; y: number; middle?: boolean };
  label: string;
}

/** Holds a tree that is larger than the screen: drag, pinch or turn the wheel. */
export default function TreeCanvas({ children, viewKey, anchor, label }: TreeCanvasProps) {
  const t = useTranslations("tree.toolbar");
  const frameRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const zoomRef = useRef<ZoomBehavior<HTMLDivElement, unknown> | null>(null);
  /** The user moved the tree, so a change in size no longer puts it back. */
  const movedRef = useRef(false);
  const [scale, setScale] = useState(1);

  const anchorRef = useRef(anchor);
  useEffect(() => {
    anchorRef.current = anchor;
  });

  const show = (whole: boolean) => {
    const frame = frameRef.current;
    const content = contentRef.current;
    if (!frame || !content || !zoomRef.current) return;
    const [w, h, cw, ch] = [frame.clientWidth, frame.clientHeight, content.offsetWidth, content.offsetHeight];
    if (!w || !h || !cw || !ch) return;
    const fit = Math.min((w - 2 * MARGIN) / cw, (h - 2 * MARGIN) / ch, 1);
    const k = whole || fit >= READABLE ? fit : READABLE;
    let x = (w - cw * k) / 2;
    let y = Math.max(MARGIN, (h - ch * k) / 2);
    if (k > fit) {
      const at = anchorRef.current ?? { x: cw / 2, y: 0 };
      // Nothing beyond the edge of the tree is worth showing.
      const keep = (value: number, size: number, room: number) =>
        size <= room - 2 * MARGIN ? (room - size) / 2 : Math.min(MARGIN, Math.max(room - size - MARGIN, value));
      x = keep(w / 2 - at.x * k, cw * k, w);
      y = at.middle ? keep(h / 2 - at.y * k, ch * k, h) : MARGIN;
    }
    select(frame).call(zoomRef.current.transform, zoomIdentity.translate(x, y).scale(k));
  };
  const showRef = useRef(show);
  useEffect(() => {
    showRef.current = show;
  });

  useEffect(() => {
    const frame = frameRef.current!;
    const content = contentRef.current!;
    const behavior = zoom<HTMLDivElement, unknown>()
      .scaleExtent(SCALES)
      .clickDistance(6)
      .filter((event: MouseEvent) => !event.button && event.type !== "dblclick" && !(event.target as Element).closest("[data-canvas-controls]"))
      .on("zoom", ({ transform, sourceEvent }) => {
        content.style.transform = `translate(${transform.x}px, ${transform.y}px) scale(${transform.k})`;
        if (sourceEvent) movedRef.current = true;
        setScale(transform.k);
      });
    zoomRef.current = behavior;
    select(frame).call(behavior);

    // Reaching a person with the keyboard makes the browser scroll the frame:
    // turn that into a move of the tree.
    const onScroll = () => {
      const { scrollLeft, scrollTop } = frame;
      if (!scrollLeft && !scrollTop) return;
      frame.scrollLeft = 0;
      frame.scrollTop = 0;
      const { k } = zoomTransform(frame);
      movedRef.current = true;
      select(frame).call(behavior.translateBy, -scrollLeft / k, -scrollTop / k);
    };
    frame.addEventListener("scroll", onScroll);

    // Pictures and fonts change the size of the cards after the first drawing.
    const observer = new ResizeObserver(() => {
      // One landscape page of paper, in CSS pixels.
      const fit = Math.min(1, 1040 / content.offsetWidth, 700 / content.offsetHeight);
      frame.style.setProperty("--print-scale", String(fit));
      frame.style.setProperty("--print-height", `${Math.ceil(content.offsetHeight * fit)}px`);
      if (!movedRef.current) showRef.current(false);
    });
    observer.observe(frame);
    observer.observe(content);
    return () => {
      observer.disconnect();
      frame.removeEventListener("scroll", onScroll);
      select(frame).on(".zoom", null);
    };
  }, []);

  useEffect(() => {
    movedRef.current = false;
    showRef.current(false);
  }, [viewKey]);

  const by = (factor: number) => {
    movedRef.current = true;
    if (zoomRef.current) select(frameRef.current!).call(zoomRef.current.scaleBy, factor);
  };
  const button =
    "flex min-h-11 min-w-11 items-center justify-center gap-2 px-3 text-sm font-semibold text-stone-700 hover:bg-teal-50 disabled:opacity-40 dark:text-stone-200 dark:hover:bg-teal-900/40";

  return (
    <div className="relative h-full w-full">
      <div
        ref={frameRef}
        role="region"
        aria-label={label}
        className="tree-canvas h-full w-full cursor-grab touch-none select-none overflow-hidden bg-stone-50 active:cursor-grabbing dark:bg-stone-900"
        onDragStart={(event) => event.preventDefault()}
      >
        <div ref={contentRef} id="export-container" className="absolute left-0 top-0 w-max" style={{ transformOrigin: "0 0" }}>
          {children}
        </div>
      </div>
      <div
        data-canvas-controls
        data-no-print
        className="no-export absolute bottom-4 right-3 z-20 flex divide-x divide-stone-200 overflow-hidden rounded-xl border border-stone-300 bg-white/95 shadow-md sm:right-4 dark:divide-stone-600 dark:border-stone-600 dark:bg-stone-800/95"
      >
        <button type="button" className={button} onClick={() => by(1 / 1.3)} disabled={scale <= SCALES[0]} aria-label={t("zoomOut")} title={t("zoomOut")}>
          <Minus className="size-5" aria-hidden="true" />
        </button>
        <button type="button" className={button} onClick={() => by(1.3)} disabled={scale >= SCALES[1]} aria-label={t("zoomIn")} title={t("zoomIn")}>
          <Plus className="size-5" aria-hidden="true" />
        </button>
        <button
          type="button"
          className={button}
          onClick={() => {
            movedRef.current = false;
            show(true);
          }}
        >
          <CornersOut className="size-5" aria-hidden="true" />
          {t("showAll")}
        </button>
      </div>
    </div>
  );
}
