"use client";

import { CaretLeft, CaretRight, CornersIn, CornersOut, MagnifyingGlassMinus, MagnifyingGlassPlus } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { useFullView } from "@/hooks/useFullView";
import { drawSheet } from "@/lib/publish/draw";
import type { Sheet } from "@/lib/publish/sheet";

const ZOOMS = [1, 1.5, 2, 3, 5, 8];

/** One sheet at a time, whole or enlarged. */
export default function SheetPreview({ sheets }: { sheets: Sheet[] }) {
  const t = useTranslations("publish");
  const tView = useTranslations("scene3d");
  const { full, toggle, fullClass } = useFullView();
  const frame = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [chosen, setPage] = useState(0);
  const [zoom, setZoom] = useState(0);
  const [room, setRoom] = useState({ width: 0, height: 0 });
  const page = Math.min(chosen, sheets.length - 1);
  const sheet = sheets[page];

  useEffect(() => {
    const observer = new ResizeObserver(([{ contentRect }]) => setRoom({ width: contentRect.width, height: contentRect.height }));
    observer.observe(frame.current!);
    return () => observer.disconnect();
  }, []);

  const width = Math.min(room.width - 24, ((room.height - 24) * sheet.width) / sheet.height) * ZOOMS[zoom];
  useEffect(() => {
    if (width > 0) drawSheet(canvas.current!, sheet, width * window.devicePixelRatio);
  }, [sheet, width]);

  const button = "btn-secondary min-h-11 min-w-11 justify-center px-3 disabled:opacity-40";
  return (
    <div className={`flex flex-col gap-3 ${full ? "bg-stone-100 p-3 dark:bg-stone-900" : ""} ${fullClass}`}>
      <div ref={frame} className={`${full ? "min-h-0 flex-1" : "h-[62vh] min-h-80"} overflow-auto rounded-2xl bg-stone-200 dark:bg-stone-950`} tabIndex={0} role="region" aria-label={t("webPreview")}>
        <div className="flex min-h-full w-max min-w-full items-center justify-center p-3">
          <canvas ref={canvas} role="img" aria-label={t("pageOf", { page: page + 1, pages: sheets.length })} className="block bg-white shadow-lg" style={{ width: Math.max(0, width), height: Math.max(0, (width * sheet.height) / sheet.width) }} />
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <button type="button" className={button} disabled={page === 0} onClick={() => setPage(page - 1)} aria-label={t("previousPage")}>
          <CaretLeft weight="bold" className="size-5" />
        </button>
        <span className="min-w-28 text-center text-base text-stone-700 dark:text-stone-200" aria-live="polite">
          {t("pageOf", { page: page + 1, pages: sheets.length })}
        </span>
        <button type="button" className={button} disabled={page === sheets.length - 1} onClick={() => setPage(page + 1)} aria-label={t("nextPage")}>
          <CaretRight weight="bold" className="size-5" />
        </button>
        <span className="mx-1 h-6 w-px bg-stone-300 dark:bg-stone-700" />
        <button type="button" className={button} disabled={zoom === 0} onClick={() => setZoom(zoom - 1)} aria-label={t("zoomOut")}>
          <MagnifyingGlassMinus weight="duotone" className="size-5" />
        </button>
        <button type="button" className={button} disabled={zoom === ZOOMS.length - 1} onClick={() => setZoom(zoom + 1)} aria-label={t("zoomIn")}>
          <MagnifyingGlassPlus weight="duotone" className="size-5" />
        </button>
        <button type="button" className={button} onClick={toggle} aria-label={tView(full ? "leaveFull" : "full")} title={tView(full ? "leaveFull" : "full")}>
          {full ? <CornersIn weight="bold" className="size-5" /> : <CornersOut weight="bold" className="size-5" />}
        </button>
      </div>
    </div>
  );
}
