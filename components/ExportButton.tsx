"use client";

import { toPng, toSvg } from "html-to-image";
import { BookOpenText, CircleNotch, Database, Export, FileImage, FileSvg } from "@phosphor-icons/react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import apiClient from "@/utils/api/client";
import { useDashboard } from "./DashboardContext";

function save(url: string, name: string) {
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
}

/** The tree as it stands on the screen, in the light theme whatever the viewer uses. */
async function picture(format: "png" | "svg"): Promise<string> {
  const element = document.getElementById("export-container");
  if (!element) throw new Error("There is no tree on the page");
  const root = document.documentElement;
  const dark = root.classList.contains("dark");
  element.classList.add("exporting");
  root.classList.remove("dark");
  try {
    const { scrollWidth: width, scrollHeight: height } = element;
    const options = {
      cacheBust: true,
      backgroundColor: "#f5f5f4",
      width,
      height,
      style: { transform: "scale(1)", transformOrigin: "top left", width: `${width}px`, height: `${height}px` },
    };
    // Browsers refuse canvases much longer than this.
    const pixelRatio = Math.min(2, 12000 / Math.max(width, height));
    return format === "svg" ? await toSvg(element, options) : await toPng(element, { ...options, pixelRatio });
  } finally {
    element.classList.remove("exporting");
    if (dark) root.classList.add("dark");
  }
}

export default function ExportButton({ scene }: { scene?: () => Promise<Blob> }) {
  const t = useTranslations("exportButton");
  const { rootId, branchId } = useDashboard();
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const menu = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent ? event.key === "Escape" : !menu.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setOpen(false);
    setFailed(false);
    // The menu has to be gone before the picture is taken.
    await new Promise((resolve) => setTimeout(resolve, 100));
    try {
      await work();
    } catch (error) {
      console.error("Export failed:", error);
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };
  const date = () => new Date().toISOString().slice(0, 10);
  const saveData = async () => {
    const { data, error } = await apiClient.get<unknown>(rootId ? `/api/v1/export?rootId=${encodeURIComponent(rootId)}` : "/api/v1/export");
    if (error) throw new Error(JSON.stringify(error));
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
    save(url, `giapha-data-${rootId ? "nhanh" : "all"}-${date()}.json`);
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  };

  const savePicture = async () => {
    if (!scene) return save(await picture("png"), `giapha-sodo-${date()}.png`);
    const url = URL.createObjectURL(await scene());
    save(url, `giapha-3d-${date()}.png`);
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  };

  const scope = rootId ? `&person=${rootId}` : branchId ? `&branch=${branchId}` : "";
  const item =
    "flex min-h-11 w-full items-center gap-3 px-4 py-2 text-left text-sm font-medium text-stone-700 hover:bg-teal-50 hover:text-teal-700 dark:text-stone-200 dark:hover:bg-teal-900/30 dark:hover:text-teal-300";
  return (
    <div className="relative" ref={menu}>
      <button type="button" onClick={() => setOpen(!open)} disabled={busy} aria-expanded={open} className="btn">
        {busy ? <CircleNotch className="size-4 shrink-0 animate-spin" /> : <Export weight="duotone" className="size-4 shrink-0" />}
        <span className="min-w-max tracking-wide">{busy ? t("exporting") : t("exportFile")}</span>
      </button>

      {open && (
        <div className="absolute top-full right-0 z-50 mt-2 w-64 rounded-2xl border border-stone-200 bg-white py-2 shadow-xl sm:right-auto sm:left-0 dark:border-stone-700 dark:bg-stone-800">
          <Link href={`/dashboard/publish?kind=tree${scope}`} className={`${item} font-semibold text-teal-800 dark:text-teal-200`}>
            <BookOpenText weight="duotone" className="size-5 shrink-0" />
            {t("publish")}
          </Link>
          <div className="mx-3 my-1 h-px bg-stone-100 dark:bg-stone-700" />
          <button type="button" onClick={() => run(savePicture)} className={item}>
            <FileImage weight="duotone" className="size-5 shrink-0" />
            {t("savePng")}
          </button>
          {!scene && (
            <button type="button" onClick={() => run(async () => save(await picture("svg"), `giapha-sodo-${date()}.svg`))} className={item}>
              <FileSvg weight="duotone" className="size-5 shrink-0" />
              {t("saveSvg")}
            </button>
          )}
          <button type="button" onClick={() => run(saveData)} className={item}>
            <Database weight="duotone" className="size-5 shrink-0" />
            {rootId ? t("exportBranchJson") : t("exportAllJson")}
          </button>
        </div>
      )}

      {failed && (
        <p role="alert" className="absolute top-full right-0 z-50 mt-2 w-64 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm font-medium text-rose-800 shadow-lg dark:border-rose-800 dark:bg-rose-950 dark:text-rose-200">
          {t("exportFileRetry")}
        </p>
      )}
    </div>
  );
}
