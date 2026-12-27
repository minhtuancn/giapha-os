"use client";

import { AnimatePresence, motion } from "framer-motion";
import { toPng, toSvg } from "html-to-image";
import {
  Warning,
  Database,
  Download,
  FileImage,
  FileText,
  Images,
  CircleNotch,
  X,
  BookOpen,
} from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import apiClient from "@/utils/api/client";
import { useDashboard } from "./DashboardContext";
import { customFetch } from "@/utils/api/fetch";

export default function ExportButton() {
  const t = useTranslations("exportButton");
  const { rootId, branchId } = useDashboard();
  const [isExporting, setIsExporting] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pdfSize, setPdfSize] = useState<"a4" | "a3" | "a2" | "a1" | "a0" | "custom">("a4");
  const [pdfOrientation, setPdfOrientation] = useState<"landscape" | "portrait">("landscape");
  const [customW, setCustomW] = useState("1000");
  const [customH, setCustomH] = useState("600");
  const [showPdfOptions, setShowPdfOptions] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Paper sizes in mm (portrait orientation: [width, height])
  const PAPER_SIZES: Record<string, [number, number]> = {
    a4: [210, 297],
    a3: [297, 420],
    a2: [420, 594],
    a1: [594, 841],
    a0: [841, 1189],
    custom: [1000, 600],
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setShowMenu(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleExportJson = async () => {
    try {
      setIsExporting(true);
      setShowMenu(false);
      setError(null);
      const endpoint = rootId
        ? `/api/v1/export?rootId=${encodeURIComponent(rootId)}`
        : "/api/v1/export";
      const res = await apiClient.get<unknown>(endpoint);
      if (res.error) throw new Error(t("exportDataFailed"));
      const blob = new Blob([JSON.stringify(res.data, null, 2)], {
        type: "application/json",
      });
      const objectUrl = URL.createObjectURL(blob);
      try {
        const a = document.createElement("a");
        a.href = objectUrl;
        a.download = `giapha-data-${rootId ? "nhanh" : "all"}-${new Date().toISOString().split("T")[0]}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    } catch (err) {
      console.error("Export JSON error:", err);
      setError(t("exportRetry"));
      setTimeout(() => setError(null), 5000);
    } finally {
      setIsExporting(false);
    }
  };

  // Export the genealogy BOOK (tree + member info, Vietnamese-style) via the
  // traditional export route. Respects the active branch scope (branchId from
  // DashboardContext) so the user can export one chi or the whole family.
  const handleExportBook = async () => {
    try {
      setIsExporting(true);
      setShowMenu(false);
      setError(null);

      const token = (() => {
        try {
          return (
            window.localStorage.getItem("giapha_access_token") ||
            window.sessionStorage.getItem("giapha_access_token")
          );
        } catch {
          return null;
        }
      })();
      const familyId = (() => {
        try {
          return window.localStorage.getItem("current_family_id") || undefined;
        } catch {
          return undefined;
        }
      })();

      const params = new URLSearchParams();
      if (branchId) params.set("branchId", branchId);
      if (pdfSize !== "a4") params.set("size", pdfSize);
      if (pdfOrientation !== "portrait") params.set("orientation", pdfOrientation);
      const qs = params.toString();

      const res = await fetch(
        "/api/v1/export/traditional" + (qs ? "?" + qs : ""),
        {
          headers: {
            ...(token ? { Authorization: "Bearer " + token } : {}),
            ...(familyId ? { "x-family-id": familyId } : {}),
          },
        },
      );
      if (!res.ok) {
        let msg = t("exportDataFailed");
        try {
          const j = await res.json();
          if (j && j.error) msg = j.error;
        } catch {
          // non-JSON error body — keep default message
        }
        throw new Error(msg);
      }

      const blob = await res.blob();
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = objectUrl;
      a.download = "gia-pha" + (branchId ? "-chi" : "") + "-" + new Date().toISOString().slice(0, 10) + ".pdf";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(objectUrl);
    } catch (err) {
      console.error("Export book error:", err);
      setError((err as Error).message || t("exportRetry"));
      setTimeout(() => setError(null), 6000);
    } finally {
      setIsExporting(false);
    }
  };

  const handleExport = async (format: "png" | "pdf") => {
    let wasDark = false;
    try {
      setIsExporting(true);
      setShowMenu(false);
      setError(null);

      // Add a small delay to allow UI to update (close menu) before capturing
      await new Promise((resolve) => setTimeout(resolve, 100));

      const element = document.getElementById("export-container");
      if (!element) throw new Error(t("exportAreaNotFound"));

      element.classList.add("exporting");

      // Force the light theme while capturing so dark-mode users get
      // readable exports (the clone otherwise keeps dark-on-dark styles
      // against the light background we stamp below).
      const htmlEl = document.documentElement;
      wasDark = htmlEl.classList.contains("dark");
      if (wasDark) htmlEl.classList.remove("dark");

      const width = element.scrollWidth;
      const height = element.scrollHeight;

      // Dynamic pixel ratio: capture at up to 2x but never exceed the
      // browser canvas limits (~16384px per side) so huge trees still export.
      const maxSide = 12000;
      const pixelRatio = Math.max(
        1,
        Math.min(2, Math.floor(maxSide / Math.max(width, height))),
      );

      const exportOptions = {
        cacheBust: true,
        backgroundColor: "#f5f5f4",
        pixelRatio,
        width,
        height,
        style: {
          transform: "scale(1)",
          transformOrigin: "top left",
          width: width + "px",
          height: height + "px",
        },
      };

      const imgDataUrl = await toPng(element, exportOptions);
      const dateStr = new Date().toISOString().split("T")[0];

      if (format === "png") {
        const a = document.createElement("a");
        a.href = imgDataUrl;
        a.download = "giapha-sodo-" + dateStr + ".png";
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        return;
      }

      // PDF: tile the captured image across pages of the chosen paper size.
      const { default: jsPDF } = await import("jspdf");
      const customWmm = pdfSize === "custom" ? parseFloat(customW) || 1000 : 0;
      const customHmm = pdfSize === "custom" ? parseFloat(customH) || 600 : 0;
      const base = pdfSize === "custom" ? [customWmm, customHmm] : (PAPER_SIZES[pdfSize] ?? PAPER_SIZES.a4);
      const isLandscape = pdfOrientation === "landscape";
      const doc = new jsPDF({
        orientation: pdfOrientation,
        unit: "mm",
        format: [isLandscape ? base[1] : base[0], isLandscape ? base[0] : base[1]],
      });
      const pageW = doc.internal.pageSize.getWidth();
      const pageH = doc.internal.pageSize.getHeight();
      const margin = 8;

      // 96 CSS px = 1 inch = 25.4 mm
      const imgWmm = (width * pixelRatio * 25.4) / 96;
      const imgHmm = (height * pixelRatio * 25.4) / 96;

      const usableW = pageW - margin * 2;
      const usableH = pageH - margin * 2;
      const tilesX = Math.max(1, Math.ceil(imgWmm / usableW));
      const tilesY = Math.max(1, Math.ceil(imgHmm / usableH));

      const tileWmm = imgWmm / tilesX;
      const tileHmm = imgHmm / tilesY;

      let pageIdx = 0;
      for (let ty = 0; ty < tilesY; ty++) {
        for (let tx = 0; tx < tilesX; tx++) {
          if (pageIdx > 0) doc.addPage();
          pageIdx++;

          // Footer caption
          doc.setFontSize(9);
          doc.setTextColor(120, 110, 90);
          doc.text(
            "Gia Tộc Số — Sơ đồ gia phả (phần " + pageIdx + "/" + (tilesX * tilesY) + ")",
            margin,
            pageH - 4,
          );
          doc.text(dateStr, pageW - margin, pageH - 4, { align: "right" });

          // Draw the tile (the full image placed with negative offsets)
          doc.addImage(
            imgDataUrl,
            "PNG",
            margin - tx * tileWmm,
            margin - ty * tileHmm,
            imgWmm,
            imgHmm,
          );
        }
      }

      doc.save("giapha-sodo-" + dateStr + ".pdf");
    } catch (err) {
      console.error("Export error:", err);
      setError(t("exportFileRetry"));
      setTimeout(() => setError(null), 5000);
    } finally {
      const element = document.getElementById("export-container");
      if (element) {
        element.classList.remove("exporting");
      }
      if (wasDark) {
        document.documentElement.classList.add("dark");
      }
      setIsExporting(false);
    }
  };

  const handleExportSvg = async () => {
    let wasDark = false;
    try {
      setIsExporting(true);
      setShowMenu(false);
      setError(null);

      await new Promise((resolve) => setTimeout(resolve, 100));

      const element = document.getElementById("export-container");
      if (!element) throw new Error(t("exportAreaNotFound"));

      element.classList.add("exporting");

      // Same light-theme forcing as the PNG/PDF path, so dark-mode users
      // get a readable SVG with dark text on a white background.
      const htmlEl = document.documentElement;
      wasDark = htmlEl.classList.contains("dark");
      if (wasDark) htmlEl.classList.remove("dark");

      const svgDataUrl = await toSvg(element, {
        cacheBust: true,
        backgroundColor: "#ffffff",
        quality: 1,
        width: element.scrollWidth,
        height: element.scrollHeight,
        style: {
          transform: "scale(1)",
          transformOrigin: "top left",
          width: `${element.scrollWidth}px`,
          height: `${element.scrollHeight}px`,
        },
      });

      const res = await customFetch(svgDataUrl);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      try {
        const a = document.createElement("a");
        a.href = url;
        a.download = `giapha-sodo-${new Date().toISOString().split("T")[0]}.svg`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      } finally {
        URL.revokeObjectURL(url);
      }
    } catch (err) {
      console.error("SVG export error:", err);
      setError(t("exportSvgFailed"));
      setTimeout(() => setError(null), 5000);
    } finally {
      const element = document.getElementById("export-container");
      if (element) {
        element.classList.remove("exporting");
      }
      if (wasDark) {
        document.documentElement.classList.add("dark");
      }
      setIsExporting(false);
    }
  };

  return (
    <div className="relative" ref={menuRef}>
      <button
        onClick={() => setShowMenu(!showMenu)}
        disabled={isExporting}
        className="btn"
      >
        {isExporting ? (
          <CircleNotch className="size-4 shrink-0 animate-spin" />
        ) : (
          <Download className="size-4 shrink-0" />
        )}
        <span className="tracking-wide min-w-max">
          {isExporting ? t("exporting") : t("exportFile")}
        </span>
      </button>

      <AnimatePresence>
        {showMenu && !isExporting && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.95 }}
            transition={{ duration: 0.15, ease: "easeOut" }}
            className="absolute top-full right-0 sm:right-auto sm:left-0 mt-2 w-48 bg-white/90 dark:bg-stone-800/90 backdrop-blur-xl rounded-2xl shadow-xl border border-stone-200/60 dark:border-stone-700 py-2 z-50 overflow-hidden"
          >
            <button
              onClick={() => handleExport("png")}
              className="w-full flex items-center gap-3 px-4 py-2.5 text-sm font-medium text-stone-700 dark:text-stone-200 hover:text-teal-700 hover:bg-teal-50 transition-colors text-left dark:hover:text-teal-300 dark:hover:bg-teal-900/30"
            >
              <FileImage weight="duotone" className="size-4" />
              {t("savePng")}
            </button>
            <button
              onClick={() => handleExport("pdf")}
              className="w-full flex items-center gap-3 px-4 py-2.5 text-sm font-medium text-stone-700 dark:text-stone-200 hover:text-teal-700 hover:bg-teal-50 transition-colors text-left dark:hover:text-teal-300 dark:hover:bg-teal-900/30"
            >
              <FileText weight="duotone" className="size-4" />
              {t("savePdf")}
            </button>
            <button
              onClick={handleExportSvg}
              className="w-full flex items-center gap-3 px-4 py-2.5 text-sm font-medium text-stone-700 dark:text-stone-200 hover:text-teal-700 hover:bg-teal-50 transition-colors text-left dark:hover:text-teal-300 dark:hover:bg-teal-900/30"
            >
              <Images weight="duotone" className="size-4" aria-hidden="true" />
              SVG (Vector)
            </button>
            <button
              onClick={handleExportBook}
              className="w-full flex items-center gap-3 px-4 py-2.5 text-sm font-medium text-stone-700 dark:text-stone-200 hover:text-teal-700 hover:bg-teal-50 transition-colors text-left dark:hover:text-teal-300 dark:hover:bg-teal-900/30"
            >
              <BookOpen weight="duotone" className="size-4" />
              <span className="flex-1">{t("saveBook")}</span>
              {branchId && (
                <span className="text-[10px] font-semibold uppercase tracking-wide text-amber-600 dark:text-amber-400">
                  {t("bookScopeBranch")}
                </span>
              )}
            </button>
            {/* PDF options: paper size + orientation + custom size */}
            <div className="px-2 py-2 border-b border-stone-100 dark:border-stone-700">
              <button
                type="button"
                onClick={() => setShowPdfOptions((v) => !v)}
                className="w-full flex items-center justify-between px-2 py-1.5 text-xs font-semibold text-stone-500 hover:text-stone-700 dark:text-stone-400 dark:hover:text-stone-200"
              >
                <span>{t("pdfOptions")}</span>
                <span>{pdfSize.toUpperCase()}{pdfOrientation === "landscape" ? ` · ${t("landscapeShort")}` : ` · ${t("portraitShort")}`}</span>
              </button>
              {showPdfOptions && (
                <div className="mt-2 space-y-2 px-2">
                  <div className="flex gap-1.5">
                    {(["a4", "a3", "a2", "a1", "a0", "custom"] as const).map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setPdfSize(s)}
                        className={`rounded px-2 py-1 text-[11px] font-semibold ${
                          pdfSize === s
                            ? "bg-teal-600 text-white"
                            : "bg-stone-100 text-stone-600 hover:bg-stone-200 dark:bg-stone-700 dark:text-stone-300 dark:hover:bg-stone-600"
                        }`}
                      >
                        {s.toUpperCase()}
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setPdfOrientation("landscape")}
                      className={`flex-1 rounded px-2 py-1 text-[11px] font-semibold ${
                        pdfOrientation === "landscape"
                          ? "bg-teal-600 text-white"
                          : "bg-stone-100 text-stone-600 dark:bg-stone-700 dark:text-stone-300"
                      }`}
                    >
                      {t("landscape")}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPdfOrientation("portrait")}
                      className={`flex-1 rounded px-2 py-1 text-[11px] font-semibold ${
                        pdfOrientation === "portrait"
                          ? "bg-teal-600 text-white"
                          : "bg-stone-100 text-stone-600 dark:bg-stone-700 dark:text-stone-300"
                      }`}
                    >
                      {t("portrait")}
                    </button>
                  </div>
                  {pdfSize === "custom" && (
                    <div className="flex gap-2">
                      <input
                        type="number"
                        value={customW}
                        onChange={(e2) => setCustomW(e2.target.value)}
                        placeholder={t("widthMm")}
                        className="w-full rounded border border-stone-200 px-2 py-1 text-[11px] dark:border-stone-700"
                      />
                      <input
                        type="number"
                        value={customH}
                        onChange={(e2) => setCustomH(e2.target.value)}
                        placeholder={t("heightMm")}
                        className="w-full rounded border border-stone-200 px-2 py-1 text-[11px] dark:border-stone-700"
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
            <div className="h-px bg-stone-100 mx-2 dark:bg-stone-700" />
            <button
              onClick={handleExportJson}
              className="w-full flex items-center gap-3 px-4 py-2.5 text-sm font-medium text-stone-700 dark:text-stone-200 hover:text-teal-700 hover:bg-teal-50 transition-colors text-left dark:hover:text-teal-300 dark:hover:bg-teal-900/30"
            >
              <Database weight="duotone" className="size-4" />
              {rootId ? t("exportBranchJson") : t("exportAllJson")}
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: -10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: -10 }}
            className="absolute top-full right-0 mt-2 w-64 p-3 bg-rose-50 border border-rose-200 rounded-lg shadow-lg z-50 flex flex-col gap-1 dark:bg-rose-900/30 dark:border-rose-800"
          >
            <div className="flex items-start justify-between">
              <div className="flex items-start gap-2">
                <Warning weight="duotone" className="w-4 h-4 text-rose-500 mt-0.5 shrink-0" />
                <span className="text-sm font-medium text-rose-800 leading-snug dark:text-rose-300">
                  {error}
                </span>
              </div>
              <button
                onClick={() => setError(null)}
                className="text-rose-400 hover:text-rose-600 transition-colors shrink-0 dark:hover:text-rose-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
