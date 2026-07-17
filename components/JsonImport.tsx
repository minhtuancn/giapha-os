"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileJson,
  Loader2,
  Upload,
  X,
} from "lucide-react";
import { useCallback, useRef, useState } from "react";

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
      setError("Vui lòng chọn file .json hợp lệ.");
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
      const res = await fetch("/api/v1/import/json?dryRun=true", {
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
        err instanceof Error ? err.message : "Không thể đọc file JSON.",
      );
      setStep("upload");
    }
  };

  const handleImport = async () => {
    if (!fileContent) return;
    setStep("importing");
    setError(null);

    try {
      const res = await fetch(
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
      setError(err instanceof Error ? err.message : "Import thất bại.");
      setStep("preview");
    }
  };

  // ── Render helpers ──────────────────────────────────────────────────────────

  const steps: Array<{ key: WizardStep; label: string }> = [
    { key: "upload", label: "1. Chọn file" },
    { key: "preview", label: "2. Xem trước" },
    { key: "done", label: "3. Hoàn tất" },
  ];

  const activeStepIndex = steps.findIndex((s) => s.key === step || (step === "importing" && s.key === "preview"));

  return (
    <div className="bg-white/80 dark:bg-stone-800/80 border border-stone-200/60 dark:border-stone-700 rounded-2xl p-6 shadow-sm">
      {/* Header */}
      <div className="flex items-start gap-4 mb-6">
        <div className="p-3 bg-indigo-50 rounded-xl text-indigo-600">
          <FileJson className="size-6" />
        </div>
        <div>
          <h3 className="text-lg font-bold text-stone-800 dark:text-stone-100">
            Nhập dữ liệu JSON (Round-Trip)
          </h3>
          <p className="text-sm text-stone-500 dark:text-stone-400 mt-1">
            Import file JSON đã xuất từ Gia Phả OS. Hỗ trợ xem trước, xử lý xung
            đột, và tạo ID mới.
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
                  ? "bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300"
                  : "bg-stone-100 text-stone-400 dark:bg-stone-700/50"
              }`}
            >
              {i < activeStepIndex && <CheckCircle2 className="size-3.5" />}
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
            <div className="text-sm text-red-600 bg-red-50 p-3 rounded-lg border border-red-100 flex items-start gap-2">
              <AlertTriangle className="w-5 h-5 shrink-0 text-red-500 mt-0.5" />
              <span>{error}</span>
              <button
                onClick={() => setError(null)}
                className="ml-auto text-red-400 hover:text-red-600"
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
            aria-label="Chọn file JSON để nhập"
            className="hidden"
            ref={fileInputRef}
            onChange={handleFileSelect}
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            className="w-full border-2 border-dashed border-stone-300 dark:border-stone-600 rounded-2xl p-8 flex flex-col items-center gap-3 text-stone-500 hover:border-indigo-400 hover:text-indigo-600 transition-colors"
          >
            <Upload className="size-8" />
            <span className="text-sm font-medium">
              Klik để chọn file JSON
            </span>
            <span className="text-xs text-stone-400">
              File phải được xuất từ tính năng Sao lưu JSON
            </span>
          </button>
        </div>
      )}

      {/* ── Preview step ── */}
      {(step === "preview" || step === "importing") && preview && (
        <div className="space-y-5">
          {/* File info */}
          <div className="flex items-center gap-3 p-3 bg-stone-50 dark:bg-stone-700/50 rounded-lg">
            <FileJson className="size-5 text-indigo-500" />
            <div className="flex-1">
              <p className="text-sm font-medium text-stone-700 dark:text-stone-200">
                {file?.name}
              </p>
              <p className="text-xs text-stone-400">
                {(file ? (file.size / 1024).toFixed(1) : "0")} KB
              </p>
            </div>
            <button
              onClick={reset}
              disabled={step === "importing"}
              className="text-stone-400 hover:text-stone-600 disabled:opacity-50"
            >
              <X className="size-4" />
            </button>
          </div>

          {/* Statistics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <StatCard
              label="Tổng thành viên"
              value={preview.statistics.totalPersons}
            />
            <StatCard
              label="Thành viên mới"
              value={preview.statistics.newPersons}
              variant="success"
            />
            <StatCard
              label="Xung đột"
              value={preview.statistics.conflicts}
              variant={preview.statistics.conflicts > 0 ? "warning" : "default"}
            />
            <StatCard
              label="Quan hệ"
              value={preview.statistics.totalRelationships}
            />
          </div>

          {/* Conflicts list */}
          {preview.conflicts.length > 0 && (
            <div className="space-y-3">
              <h4 className="text-sm font-semibold text-stone-700 dark:text-stone-200">
                Xung đột phát hiện ({preview.conflicts.length})
              </h4>
              <div className="max-h-48 overflow-y-auto space-y-2 pr-1">
                {preview.conflicts.slice(0, 20).map((c, i) => (
                  <div
                    key={i}
                    className="flex items-center gap-2 p-2 bg-amber-50 dark:bg-amber-900/20 rounded-lg text-xs"
                  >
                    <AlertTriangle className="size-3.5 text-amber-500 shrink-0" />
                    <span className="text-stone-600 dark:text-stone-300">
                      <b>{c.importedName}</b>
                      {c.type === "duplicate_name"
                        ? " — trùng tên và năm sinh"
                        : " — khớp với"}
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
                  <p className="text-xs text-stone-400 px-2">
                    ... và {preview.conflicts.length - 20} xung đột khác
                  </p>
                )}
              </div>

              {/* Conflict mode selector */}
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-stone-700 dark:text-stone-200">
                  Cách xử lý xung đột:
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {([
                    {
                      value: "skip" as const,
                      label: "Bỏ qua",
                      desc: "Giữ dữ liệu hiện tại",
                    },
                    {
                      value: "overwrite" as const,
                      label: "Ghi đè",
                      desc: "Thay thế bằng dữ liệu mới",
                    },
                    {
                      value: "duplicate" as const,
                      label: "Tạo bản sao",
                      desc: "Thêm bản ghi mới",
                    },
                  ]).map((opt) => (
                    <button
                      key={opt.value}
                      onClick={() => setConflictMode(opt.value)}
                      disabled={step === "importing"}
                      className={`p-3 rounded-lg border text-left transition-colors disabled:opacity-50 ${
                        conflictMode === opt.value
                          ? "border-indigo-500 bg-indigo-50 dark:bg-indigo-900/20"
                          : "border-stone-200 dark:border-stone-600 hover:border-stone-300"
                      }`}
                    >
                      <p className="text-sm font-medium text-stone-700 dark:text-stone-200">
                        {opt.label}
                      </p>
                      <p className="text-xs text-stone-400">{opt.desc}</p>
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
              className="px-4 py-2 text-sm font-medium text-stone-600 hover:text-stone-900 bg-stone-100 hover:bg-stone-200 rounded-xl transition-colors disabled:opacity-50"
            >
              Hủy
            </button>
            <button
              onClick={handleImport}
              disabled={step === "importing"}
              className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition-colors shadow-sm disabled:opacity-50"
            >
              {step === "importing" ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  <span>Đang nhập...</span>
                </>
              ) : (
                <>
                  <span>Xác nhận nhập</span>
                  <ArrowRight className="size-4" />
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
              <CheckCircle2 className="size-8 text-emerald-600" />
            </div>
            <div className="text-center">
              <h4 className="text-lg font-bold text-stone-800 dark:text-stone-100">
                Nhập dữ liệu thành công!
              </h4>
              <p className="text-sm text-stone-500 dark:text-stone-400 mt-1">
                Đã nhập {result.personsImported} thành viên và{" "}
                {result.relationshipsImported} quan hệ.
              </p>
            </div>
          </div>

          {result.errors.length > 0 && (
            <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg p-4">
              <p className="text-sm font-semibold text-amber-700 dark:text-amber-400 mb-2">
                Cảnh báo ({result.errors.length}):
              </p>
              <ul className="space-y-1 max-h-32 overflow-y-auto">
                {result.errors.slice(0, 10).map((e, i) => (
                  <li key={i} className="text-xs text-amber-600 dark:text-amber-500">
                    • {e}
                  </li>
                ))}
                {result.errors.length > 10 && (
                  <li className="text-xs text-amber-500">
                    ... và {result.errors.length - 10} lỗi khác
                  </li>
                )}
              </ul>
            </div>
          )}

          <button
            onClick={reset}
            className="w-full px-4 py-2 text-sm font-medium text-stone-600 hover:text-stone-900 bg-stone-100 hover:bg-stone-200 rounded-xl transition-colors"
          >
            Nhập file khác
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