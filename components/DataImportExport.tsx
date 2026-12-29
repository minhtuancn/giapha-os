"use client";

import { createBackup, restoreFromFile, type BackupFormat } from "@/lib/backup/client";
import { apiClient } from "@/utils/api/client";
import { Person } from "@/types";
import { AnimatePresence, motion } from "framer-motion";
import {Warning, CheckCircle, Download, Upload} from "@phosphor-icons/react"
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import PersonSelector from "./PersonSelector";
import JsonImport from "./JsonImport";
import { readableError } from "@/utils/readableError";

export default function DataImportExport() {
  const t = useTranslations("dataManagement");
  const [isExporting, setIsExporting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importStatus, setImportStatus] = useState<{
    type: "success" | "error";
    message: string | undefined;
  } | null>(null);
  const [showConfirm, setShowConfirm] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const [persons, setPersons] = useState<Person[]>([]);
  const [exportRootId, setExportRootId] = useState<string | null>(null);

  useEffect(() => {
    async function fetchPersons() {
      try {
        const response = await apiClient.get("/api/v1/persons?limit=10000&sort=birth_year");
        if (response.error) {
          console.error("Error fetching persons:", response.error);
          return;
        }
        const fetchedPersons = (response.data as any)?.persons || [];
        setPersons(fetchedPersons as Person[]);
      } catch (err) {
        console.error("Error fetching persons:", err);
      }
    }
    fetchPersons();
  }, []);

  const showProgress = (done: number, total: number) => setProgress(total ? { done, total } : null);

  const handleExport = async (format: BackupFormat) => {
    try {
      setIsExporting(true);
      setExportError(null);
      const { blob, extension, missing } = await createBackup(format, exportRootId, showProgress);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `giapha-${format === "full" ? "backup" : "export"}-${new Date().toISOString().split("T")[0]}.${extension}`;
      link.click();
      URL.revokeObjectURL(url);
      if (missing) setExportError(t("photosMissing", { count: missing }));
    } catch (error: unknown) {
      console.error("Backup failed:", error);
      setExportError(t("downloadFailed"));
    } finally {
      setIsExporting(false);
      setProgress(null);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const fileName = file.name.toLowerCase();
      if (fileName.endsWith(".csv")) {
        setImportStatus({
          type: "error",
          message:
            t("csvRestoreRequiresZip"),
        });
        return;
      }

      if (
        !fileName.endsWith(".json") &&
        !fileName.endsWith(".ged") &&
        !fileName.endsWith(".zip")
      ) {
        setImportStatus({
          type: "error",
          message: t("invalidRestoreFile"),
        });
        return;
      }
      setSelectedFile(file);
      setShowConfirm(true);
      setImportStatus(null);
    }
  };

  const handleConfirmImport = async () => {
    if (!selectedFile) return;
    try {
      setIsImporting(true);
      setImportStatus(null);
      const result = await restoreFromFile(selectedFile, showProgress);
      if (!result) {
        setImportStatus({ type: "error", message: t("invalidRestorePayload") });
        return;
      }
      const { restored, missing } = result;
      const done = t("restoreSuccess", {
        persons: restored.persons ?? 0,
        relationships: restored.relationships ?? 0,
        graves: restored.graves ?? 0,
        events: (restored.family_events ?? 0) + (restored.custom_events ?? 0),
      });
      setImportStatus({ type: "success", message: missing ? `${done} ${t("photosMissing", { count: missing })}` : done });
    } catch (error: unknown) {
      setImportStatus({ type: "error", message: readableError(error, t("restoreFailed")) });
    } finally {
      setIsImporting(false);
      setProgress(null);
      setShowConfirm(false);
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Export Card */}
        <div className="bg-white/80 dark:bg-stone-800/80 border border-stone-200/60 dark:border-stone-700 rounded-2xl p-6 shadow-sm hover:shadow-md transition-shadow relative group">
          {/* Background Decor */}
          <div className="absolute inset-0 overflow-hidden rounded-2xl pointer-events-none">
            <div className="absolute top-0 right-0 w-32 h-32 bg-amber-200/20 rounded-full blur-2xl -mr-16 -mt-16 group-hover:bg-teal-300/30 transition-colors" />
          </div>

          <div className="flex items-start gap-4 mb-4 relative z-10">
            <div className="p-3 bg-stone-100 dark:bg-stone-700 rounded-xl text-stone-600 dark:text-stone-300">
              <Download className="size-6" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-stone-800 dark:text-stone-100">
                {t("backupTitle")}
              </h3>
              <p className="text-sm text-stone-500 dark:text-stone-400 mt-1">
                {t("backupDescription")}
              </p>
            </div>
          </div>

          <div className="mb-4">
            <PersonSelector
              persons={persons}
              selectedId={exportRootId}
              onSelect={setExportRootId}
              label={t("exportRootLabel")}
              className="w-full sm:w-80"
              showAllOption={true}
              allOptionLabel={t("allData")}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <button
              onClick={() => handleExport("full")}
              disabled={isExporting}
              className="btn-primary w-full sm:col-span-2 lg:col-span-3"
            >
              {isExporting ? (progress ? t("photoProgress", progress) : t("processing")) : t("exportFull")}
            </button>
            <button
              onClick={() => handleExport("json")}
              disabled={isExporting}
              className="btn w-full"
            >
              {t("exportJson")}
            </button>
            <button
              onClick={() => handleExport("gedcom")}
              disabled={isExporting}
              className="btn w-full"
            >
              {t("exportGedcom")}
            </button>
            <button
              onClick={() => handleExport("csv")}
              disabled={isExporting}
              className="btn w-full sm:col-span-2 lg:col-span-1"
            >
              {t("exportCsvZip")}
            </button>
          </div>

          <AnimatePresence>
            {exportError && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="mt-4"
              >
                <div className="text-sm text-rose-600 bg-rose-50 p-3 rounded-lg border border-rose-100 flex items-center gap-2 text-left dark:text-rose-400 dark:bg-rose-900/30 dark:border-rose-800">
                  <Warning weight="duotone" className="w-5 h-5 shrink-0 text-rose-500" />
                  <span>{exportError}</span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Import / Restore Card */}
        <div className="bg-white/80 dark:bg-stone-800/80 border border-stone-200/60 dark:border-stone-700 rounded-2xl p-6 shadow-sm hover:shadow-md transition-shadow relative group">
          {/* Background Decor */}
          <div className="absolute inset-0 overflow-hidden rounded-2xl pointer-events-none">
            <div className="absolute top-0 right-0 w-32 h-32 bg-rose-200/20 rounded-full blur-2xl -mr-16 -mt-16 group-hover:bg-rose-300/30 transition-colors" />
          </div>

          <div className="flex items-start gap-4 mb-4 relative z-10">
            <div className="p-3 bg-rose-50 rounded-xl text-rose-600 dark:bg-rose-900/30 dark:text-rose-400">
              <Upload className="size-6" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-stone-800 dark:text-stone-100">
                {t("restoreTitle")}
              </h3>
              <p className="text-sm text-stone-500 dark:text-stone-400 mt-1">
                {t("restoreDescription")}
                <span className="font-semibold text-rose-600 ml-1 dark:text-rose-400">
                  {t("restoreWarning")}
                </span>
              </p>
            </div>
          </div>

          <input
            type="file"
            accept=".json,.ged,.zip,.csv"
            aria-label={t("restoreFileAriaLabel")}
            className="hidden"
            ref={fileInputRef}
            onChange={handleFileChange}
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={isImporting}
            className="btn w-full"
          >
            {isImporting ? t("processing") : t("selectRestoreFile")}
          </button>
        </div>

        {/* B3: JSON Round-Trip Import Wizard */}
        <JsonImport />
      </div>

      {/* Confirmation Modal */}
      <AnimatePresence>
        {showConfirm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-stone-900/40 backdrop-blur-sm cursor-pointer"
              onClick={() => setShowConfirm(false)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="bg-white dark:bg-stone-800 rounded-2xl shadow-xl border border-stone-200/60 dark:border-stone-700 p-6 w-full max-w-md relative z-10"
            >
              <div className="flex items-start gap-4 mb-5">
                <div className="p-3 bg-rose-100/50 rounded-full text-rose-600 shrink-0 mt-1 dark:bg-rose-900/40 dark:text-rose-400">
                  <Warning weight="duotone" className="size-6" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-stone-800 dark:text-stone-100">
                    {t("confirmRestoreTitle")}
                  </h3>
                  <p className="text-sm text-stone-600 mt-2 leading-relaxed dark:text-stone-300">
                    {t("confirmRestoreDescription", {
                      fileName: selectedFile?.name ?? "",
                    })}
                  </p>
                  <p className="text-sm text-rose-600 font-semibold mt-2 dark:text-rose-400">
                    {t("irreversibleWarning")}
                  </p>
                </div>
              </div>

              <div className="flex justify-end gap-3 mt-6">
                <button
                  onClick={() => setShowConfirm(false)}
                  disabled={isImporting}
                  className="px-4 py-2 text-sm font-medium text-stone-600 hover:text-stone-900 bg-stone-100 hover:bg-stone-200 rounded-xl transition-colors dark:text-stone-300 dark:hover:text-stone-100 dark:bg-stone-700 dark:hover:bg-stone-600"
                >
                  {t("cancel")}
                </button>
                <button
                  onClick={handleConfirmImport}
                  disabled={isImporting}
                  className="px-4 py-2 text-sm font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-xl transition-colors shadow-sm disabled:opacity-50"
                >
                  {isImporting ? (progress ? t("photoProgress", progress) : t("restoring")) : t("continueRestore")}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Status messages */}
      <AnimatePresence>
        {importStatus && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className={`p-4 rounded-xl flex items-center gap-3 border ${
              importStatus.type === "success"
                ? "bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-900/30 dark:border-emerald-800 dark:text-emerald-300"
                : "bg-rose-50 border-rose-200 text-rose-800 dark:bg-rose-900/30 dark:border-rose-800 dark:text-rose-300"
            }`}
          >
            {importStatus.type === "success" ? (
              <CheckCircle weight="duotone" className="size-5 shrink-0" />
            ) : (
              <Warning weight="duotone" className="size-5 shrink-0" />
            )}
            <p className="text-sm font-medium">{importStatus.message}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
