"use client";

import { AnimatePresence, motion } from "framer-motion";
import { toJpeg, toPng, toSvg } from "html-to-image";
import jsPDF from "jspdf";
import {
  Warning,
  Database,
  Download,
  FileImage,
  FileText,
  Images,
  CircleNotch,
  X,
} from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import apiClient from "@/utils/api/client";
import { useDashboard } from "./DashboardContext";
import { customFetch } from "@/utils/api/fetch";

export default function ExportButton() {
  const t = useTranslations("exportButton");
  const { rootId } = useDashboard();
  const [isExporting, setIsExporting] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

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

  const handleExport = async (format: "png" | "pdf") => {
    try {
      setIsExporting(true);
      setShowMenu(false);
      setError(null);

      // Add a small delay to allow UI to update (close menu) before capturing
      await new Promise((resolve) => setTimeout(resolve, 100));

      const element = document.getElementById("export-container");
      if (!element) throw new Error(t("exportAreaNotFound"));

      element.classList.add("exporting");

      const exportOptions = {
        cacheBust: true,
        backgroundColor: "#f5f5f4",
        pixelRatio: 2,
        width: element.scrollWidth,
        height: element.scrollHeight,
        style: {
          transform: "scale(1)",
          transformOrigin: "top left",
          width: `${element.scrollWidth}px`,
          height: `${element.scrollHeight}px`,
        },
      };

      if (format === "png") {
        const url = await toPng(element, exportOptions);
        const a = document.createElement("a");
        a.href = url;
        a.download = `giapha-sodo-${new Date().toISOString().split("T")[0]}.png`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      } else if (format === "pdf") {
        const imgData = await toJpeg(element, {
          ...exportOptions,
          quality: 0.95,
        });

        // Get the actual width and height of the element to calculate PDF dimensions
        const width = element.scrollWidth;
        const height = element.scrollHeight;

        const pdf = new jsPDF({
          orientation: width > height ? "landscape" : "portrait",
          unit: "px",
          format: [width, height],
        });
        pdf.addImage(imgData, "JPEG", 0, 0, width, height);
        pdf.save(`giapha-sodo-${new Date().toISOString().split("T")[0]}.pdf`);
      }
    } catch (err) {
      console.error("Export error:", err);
      setError(t("exportFileRetry"));
      setTimeout(() => setError(null), 5000);
    } finally {
      const element = document.getElementById("export-container");
      if (element) {
        element.classList.remove("exporting");
      }
      setIsExporting(false);
    }
  };

  const handleExportSvg = async () => {
    try {
      setIsExporting(true);
      setShowMenu(false);
      setError(null);

      await new Promise((resolve) => setTimeout(resolve, 100));

      const element = document.getElementById("export-container");
      if (!element) throw new Error(t("exportAreaNotFound"));

      element.classList.add("exporting");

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
              className="w-full flex items-center gap-3 px-4 py-2.5 text-sm font-medium text-stone-700 dark:text-stone-200 hover:text-amber-700 hover:bg-amber-50 transition-colors text-left"
            >
              <FileImage weight="duotone" className="size-4" />
              {t("savePng")}
            </button>
            <button
              onClick={() => handleExport("pdf")}
              className="w-full flex items-center gap-3 px-4 py-2.5 text-sm font-medium text-stone-700 dark:text-stone-200 hover:text-amber-700 hover:bg-amber-50 transition-colors text-left"
            >
              <FileText weight="duotone" className="size-4" />
              {t("savePdf")}
            </button>
            <button
              onClick={handleExportSvg}
              className="w-full flex items-center gap-3 px-4 py-2.5 text-sm font-medium text-stone-700 dark:text-stone-200 hover:text-amber-700 hover:bg-amber-50 transition-colors text-left"
            >
              <Images weight="duotone" className="size-4" aria-hidden="true" />
              SVG (Vector)
            </button>
            <div className="h-px bg-stone-100 mx-2" />
            <button
              onClick={handleExportJson}
              className="w-full flex items-center gap-3 px-4 py-2.5 text-sm font-medium text-stone-700 dark:text-stone-200 hover:text-amber-700 hover:bg-amber-50 transition-colors text-left"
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
            className="absolute top-full right-0 mt-2 w-64 p-3 bg-red-50 border border-red-200 rounded-lg shadow-lg z-50 flex flex-col gap-1"
          >
            <div className="flex items-start justify-between">
              <div className="flex items-start gap-2">
                <Warning weight="duotone" className="w-4 h-4 text-red-500 mt-0.5 shrink-0" />
                <span className="text-sm font-medium text-red-800 leading-snug">
                  {error}
                </span>
              </div>
              <button
                onClick={() => setError(null)}
                className="text-red-400 hover:text-red-600 transition-colors shrink-0"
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
