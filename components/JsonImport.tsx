"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  Warning,
  ArrowRight,
  CheckCircle,
  FileJs,
  CircleNotch,
  Upload,
  X,
} from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useCallback, useRef, useState } from "react";
import { customFetch } from "@/utils/api/fetch";
import { readableError } from "@/utils/readableError";

type WizardStep = "upload" | "preview" | "importing" | "done";
type ConflictMode = "skip" | "overwrite" | "duplicate";

interface DryRunPreview {
  conflicts: Array<{
    originalId: string;
    importedName: string;
    existingName: string;
    type: "name" | "duplicate_name";
  }>;
  newPersons: unknown[];
  idMappings: Array<{ oldId: string; newId: string; name: string }>;
  statistics: {
    totalPersons: number;
    totalRelationships: number;
    conflicts: number;
    newPersons: number;
    newRelationships: number;
  };
}

interface ImportResult {
  personsImported: number;
  relationshipsImported: number;
  errors: string[];
}

export default function JsonImport() {
  const t = useTranslations("jsonImport");
  const [step, setStep] = useState<WizardStep>("upload");
  const [file, setFile] = useState<File | null>(null);
  const [fileContent, setFileContent] = useState<unknown>(null);
  const [preview, setPreview] = useState<DryRunPreview | null>(null);
  const [conflictMode, setConflictMode] = useState<ConflictMode>("skip");
  const [result, setResult] = useState<ImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const reset = useCallback(() => {
    setStep("upload");
    setFile(null);
    setFileContent(null);
    setPreview(null);
    setResult(null);
    setError(null);
    setConflictMode("skip");
    if (fileInputRef.current) fileInputRef.current.value = "";
  }, []);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (!selected) return;

    if (!selected.name.toLowerCase().endsWith(".json")) {
      setError(t("invalidFile"));
      return;
    }

    setError(null);
    setFile(selected);

    try {
      const text = await selected.text();
      const parsed = JSON.parse(text);
      setFileContent(parsed);

      // Immediately run dry-run preview
      setStep("preview");
      const res = await customFetch("/api/v1/import/json?dryRun=true", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed),
      });

      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.error || `HTTP ${res.status}`);
      }

      const previewData = (await res.json()) as DryRunPreview;
      setPreview(previewData);
    } catch (err) {
      setError(
        readableError(err, t("fileReadFailed")),
      );
      setStep("upload");
    }
  };

  const handleImport = async () => {
    if (!fileContent) return;
    setStep("importing");
    setError(null);

    try {
      const res = await customFetch(
        `/api/v1/import/json?mode=${conflictMode}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(fileContent),
        },
      );

      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.error || `HTTP ${res.status}`);
      }

      const importResult = (await res.json()) as ImportResult;
      setResult(importResult);
      setStep("done");
    } catch (err) {
      setError(readableError(err, t("importFailed")));
      setStep("preview");
    }
  };

  // ── Render helpers ──────────────────────────────────────────────────────────

  const steps: Array<{ key: WizardStep; label: string }> = [
    { key: "upload", label: `1. ${t("step1")}` },
    { key: "preview", label: `2. ${t("step2")}` },
    { key: "done", label: `3. ${t("step3")}` },
  ];

  const activeStepIndex = steps.findIndex((s) => s.key === step || (step === "importing" && s.key === "preview"));

  return (
    <div className="bg-white/80 dark:bg-stone-800/80 border border-stone-200/60 dark:border-stone-700 rounded-2xl p-6 shadow-sm">
      {/* Header */}
      <div className="flex items-start gap-4 mb-6">
        <div className="p-3 bg-teal-50 rounded-xl text-teal-600 dark:bg-teal-900/30 dark:text-teal-400">
          <FileJs weight="duotone" className="size-6" />
        </div>
        <div>
          <h3 className="text-lg font-bold text-stone-800 dark:text-stone-100">
            {t("title")}
          </h3>
          <p className="text-sm text-stone-500 dark:text-stone-400 mt-1">
            {t("subtitle")}
          </p>
        </div>
      </div>

      {/* Step indicator */}
      <div className="flex items-center gap-2 mb-6">
        {steps.map((s, i) => (
          <div key={s.key} className="flex items-center gap-2">
            <div
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                i <= activeStepIndex
                  ? "bg-teal-100 text-teal-700 dark:bg-teal-900/30 dark:text-teal-300"
                  : "bg-stone-100 text-stone-500 dark:bg-stone-700/50"
              }`}
            >
              {i < activeStepIndex && <CheckCircle weight="duotone" className="size-3.5" />}
              <span>{s.label}</span>
            </div>
            {i < steps.length - 1 && (
              <div className="w-6 h-px bg-stone-200 dark:bg-stone-600" />
            )}
          </div>
        ))}
      </div>

      {/* Error banner */}
      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="mb-4"
          >
            <div className="text-sm text-rose-600 bg-rose-50 p-3 rounded-lg border border-rose-100 flex items-start gap-2 dark:text-rose-400 dark:bg-rose-900/30 dark:border-rose-800">
              <Warning weight="duotone" className="w-5 h-5 shrink-0 text-rose-500 mt-0.5" />
              <span>{error}</span>
              <button
                onClick={() => setError(null)}
                className="ml-auto text-rose-400 hover:text-rose-600 dark:hover:text-rose-400"
              >
                <X className="size-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Upload step ── */}
      {step === "upload" && (
        <div className="space-y-4">
          <input
            type="file"
            accept=".json"
            aria-label={t("fileInputAriaLabel")}
            className="hidden"
            ref={fileInputRef}
            onChange={handleFileSelect}
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            className="w-full border-2 border-dashed border-stone-300 dark:border-stone-600 rounded-2xl p-8 flex flex-col items-center gap-3 text-stone-500 hover:border-teal-400 hover:text-teal-600 transition-colors dark:text-stone-400 dark:hover:text-teal-400"
          >
            <Upload className="size-8" />
            <span className="text-sm font-medium">
              {t("dropzone")}
            </span>
            <span className="text-xs text-stone-500 dark:text-stone-400">
              {t("dropzoneHint")}
            </span>
          </button>
        </div>
      )}

      {/* ── Preview step ── */}
      {(step === "preview" || step === "importing") && preview && (
        <div className="space-y-5">
          {/* File info */}
          <div className="flex items-center gap-3 p-3 bg-stone-50 dark:bg-stone-700/50 rounded-lg">
            <FileJs weight="duotone" className="size-5 text-teal-500" />
            <div className="flex-1">
              <p className="text-sm font-medium text-stone-700 dark:text-stone-200">
                {file?.name}
              </p>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                {(file ? (file.size / 1024).toFixed(1) : "0")} KB
              </p>
            </div>
            <button
              onClick={reset}
              disabled={step === "importing"}
              className="text-stone-500 dark:text-stone-400 hover:text-stone-600 disabled:opacity-50 dark:hover:text-stone-300"
            >
              <X className="size-4" />
            </button>
          </div>

          {/* Statistics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <StatCard
              label={t("totalPersons")}
              value={preview.statistics.totalPersons}
            />
            <StatCard
              label={t("newPersons")}
              value={preview.statistics.newPersons}
              variant="success"
            />
            <StatCard
              label={t("conflicts")}
              value={preview.statistics.conflicts}
              variant={preview.statistics.conflicts > 0 ? "warning" : "default"}
            />
            <StatCard
              label={t("totalRelationships")}
              value={preview.statistics.totalRelationships}
            />
          </div>

          {/* Conflicts list */}
          {preview.conflicts.length > 0 && (
            <div className="space-y-3">
              <h4 className="text-sm font-semibold text-stone-700 dark:text-stone-200">
                {t("conflictsTitle", { count: preview.conflicts.length })}
              </h4>
              <div className="max-h-48 overflow-y-auto space-y-2 pr-1">
                {preview.conflicts.slice(0, 20).map((c, i) => (
                  <div
                    key={i}
                    className="flex items-center gap-2 p-2 bg-amber-50 dark:bg-amber-900/20 rounded-lg text-xs"
                  >
                    <Warning weight="duotone" className="size-3.5 text-amber-500 shrink-0" />
                    <span className="text-stone-600 dark:text-stone-300">
                      <b>{c.importedName}</b>
                      {c.type === "duplicate_name"
                        ? ` ${t("conflictRule")}`
                        : ` ${t("conflictMatch")}`}
                      {c.type !== "duplicate_name" && (
                        <>
                          {" "}
                          <b>{c.existingName}</b>
                        </>
                      )}
                    </span>
                  </div>
                ))}
                {preview.conflicts.length > 20 && (
                  <p className="text-xs text-stone-500 dark:text-stone-400 px-2">
                    {t("moreConflicts", { count: preview.conflicts.length - 20 })}
                  </p>
                )}
              </div>

              {/* Conflict mode selector */}
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-stone-700 dark:text-stone-200">
                  {t("conflictModeLabel")}
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {([
                    {
                      value: "skip" as const,
                      label: t("modeSkip"),
                      desc: t("modeSkipDesc"),
                    },
                    {
                      value: "overwrite" as const,
                      label: t("modeOverwrite"),
                      desc: t("modeOverwriteDesc"),
                    },
                    {
                      value: "duplicate" as const,
                      label: t("modeDuplicate"),
                      desc: t("modeDuplicateDesc"),
                    },
                  ]).map((opt) => (
                    <button
                      key={opt.value}
                      onClick={() => setConflictMode(opt.value)}
                      disabled={step === "importing"}
                      className={`p-3 rounded-lg border text-left transition-colors disabled:opacity-50 ${
                        conflictMode === opt.value
                          ? "border-teal-500 bg-teal-50 dark:bg-teal-900/20"
                          : "border-stone-200 dark:border-stone-600 hover:border-stone-300 dark:hover:border-stone-600"
                      }`}
                    >
                      <p className="text-sm font-medium text-stone-700 dark:text-stone-200">
                        {opt.label}
                      </p>
                      <p className="text-xs text-stone-500 dark:text-stone-400">{opt.desc}</p>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="flex items-center gap-3 pt-2">
            <button
              onClick={reset}
              disabled={step === "importing"}
              className="px-4 py-2 text-sm font-medium text-stone-600 hover:text-stone-900 bg-stone-100 hover:bg-stone-200 rounded-xl transition-colors disabled:opacity-50 dark:text-stone-300 dark:hover:text-stone-100 dark:bg-stone-700 dark:hover:bg-stone-600"
            >
              {t("cancel")}
            </button>
            <button
              onClick={handleImport}
              disabled={step === "importing"}
              className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-xl transition-colors shadow-sm disabled:opacity-50"
            >
              {step === "importing" ? (
                <>
                  <CircleNotch className="size-4 animate-spin" />
                  <span>{t("importing")}</span>
                </>
              ) : (
                <>
                  <span>{t("confirmImport")}</span>
                  <ArrowRight weight="bold" className="size-4" />
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* ── Done step ── */}
      {step === "done" && result && (
        <div className="space-y-5">
          <div className="flex flex-col items-center gap-4 py-6">
            <div className="w-16 h-16 bg-emerald-100 dark:bg-emerald-900/30 rounded-full flex items-center justify-center">
              <CheckCircle weight="duotone" className="size-8 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div className="text-center">
              <h4 className="text-lg font-bold text-stone-800 dark:text-stone-100">
                {t("successTitle")}
              </h4>
              <p className="text-sm text-stone-500 dark:text-stone-400 mt-1">
                {t("successMsg", {
                  persons: result.personsImported,
                  relationships: result.relationshipsImported,
                })}
              </p>
            </div>
          </div>

          {result.errors.length > 0 && (
            <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg p-4">
              <p className="text-sm font-semibold text-amber-700 dark:text-amber-400 mb-2">
                {t("warnings", { count: result.errors.length })}
              </p>
              <ul className="space-y-1 max-h-32 overflow-y-auto">
                {result.errors.slice(0, 10).map((e, i) => (
                  <li key={i} className="text-xs text-amber-600 dark:text-amber-500">
                    • {e}
                  </li>
                ))}
                {result.errors.length > 10 && (
                  <li className="text-xs text-amber-500">
                    {t("moreErrors", { count: result.errors.length - 10 })}
                  </li>
                )}
              </ul>
            </div>
          )}

          <button
            onClick={reset}
            className="w-full px-4 py-2 text-sm font-medium text-stone-600 hover:text-stone-900 bg-stone-100 hover:bg-stone-200 rounded-xl transition-colors dark:text-stone-300 dark:hover:text-stone-100 dark:bg-stone-700 dark:hover:bg-stone-600"
          >
            {t("importAnother")}
          </button>
        </div>
      )}
    </div>
  );
}

// ── Stat card ──────────────────────────────────────────────────────────────────

function StatCard({
  label,
  value,
  variant = "default",
}: {
  label: string;
  value: number;
  variant?: "default" | "success" | "warning";
}) {
  const colors = {
    default: "bg-stone-50 dark:bg-stone-700/50 text-stone-700 dark:text-stone-200",
    success: "bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-400",
    warning: "bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-400",
  };

  return (
    <div className={`p-3 rounded-lg ${colors[variant]}`}>
      <p className="text-2xl font-bold">{value}</p>
      <p className="text-xs mt-0.5 opacity-80">{label}</p>
    </div>
  );
}
