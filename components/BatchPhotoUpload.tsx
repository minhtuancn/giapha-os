"use client";

import { useState, useCallback, useRef } from "react";
import { useTranslations } from "next-intl";
import { getAccessToken } from "@/utils/auth/jwt";
import { customFetch } from "@/utils/api/fetch";
import { readableError } from "@/utils/readableError";

interface Person {
  id: string;
  full_name: string;
  avatar_url?: string;
}

interface PhotoItem {
  file: File;
  preview: string;
  personId: string;
}

interface BatchPhotoUploadProps {
  persons: Person[];
  onUploaded?: () => void;
}

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const MAX_FILES = 10;
const MAX_FILE_SIZE = 10 * 1024 * 1024;

export default function BatchPhotoUpload({
  persons,
  onUploaded,
}: BatchPhotoUploadProps) {
  const t = useTranslations("batchUpload");
  const tCommon = useTranslations("common");
  const [open, setOpen] = useState(false);
  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [mode, setMode] = useState<"all" | "each">("all");
  const [bulkPersonId, setBulkPersonId] = useState("");
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState<{
    success: boolean;
    created?: number;
    total?: number;
    errors?: { index: number; error: string }[];
  } | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFiles = useCallback(
    (fileList: FileList | File[]) => {
      const newFiles = Array.from(fileList);
      const validPhotos: PhotoItem[] = [];

      for (const file of newFiles) {
        if (photos.length + validPhotos.length >= MAX_FILES) {
          setResult({
            success: false,
            errors: [{ index: 0, error: t("tooManyFiles") }],
          });
          break;
        }
        if (!ALLOWED_TYPES.includes(file.type)) continue;
        if (file.size > MAX_FILE_SIZE) continue;

        validPhotos.push({
          file,
          preview: URL.createObjectURL(file),
          personId: "",
        });
      }

      if (validPhotos.length > 0) {
        setPhotos((prev) => [...prev, ...validPhotos]);
        setResult(null);
      }
    },
    [photos.length, t]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragActive(false);
      handleFiles(e.dataTransfer.files);
    },
    [handleFiles]
  );

  const removePhoto = (index: number) => {
    setPhotos((prev) => {
      URL.revokeObjectURL(prev[index].preview);
      return prev.filter((_, i) => i !== index);
    });
  };

  const clearAll = () => {
    photos.forEach((p) => URL.revokeObjectURL(p.preview));
    setPhotos([]);
    setResult(null);
  };

  const assignPhoto = (index: number, personId: string) => {
    setPhotos((prev) =>
      prev.map((p, i) => (i === index ? { ...p, personId } : p))
    );
  };

  const assignAll = (personId: string) => {
    setBulkPersonId(personId);
    setPhotos((prev) => prev.map((p) => ({ ...p, personId })));
  };

  const handleSubmit = async () => {
    const personIds =
      mode === "all"
        ? photos.map(() => bulkPersonId)
        : photos.map((p) => p.personId);

    if (personIds.some((id) => !id)) {
      setResult({
        success: false,
        errors: [{ index: 0, error: t("noMembersSelected") }],
      });
      return;
    }

    setUploading(true);
    setResult(null);

    try {
      const formData = new FormData();
      photos.forEach((p) => formData.append("files", p.file));
      formData.append("personIds", JSON.stringify(personIds));

      const token = getAccessToken();
      const response = await customFetch("/api/v1/photos/batch-upload", {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        body: formData,
      });

      const data = await response.json();
      setUploading(false);

      setResult({
        success: data.success,
        created: data.created,
        total: data.total,
        errors: data.errors,
      });

      if (data.success && data.created > 0) {
        setTimeout(() => {
          clearAll();
          setOpen(false);
          onUploaded?.();
        }, 1500);
      }
    } catch (err) {
      setUploading(false);
      setResult({
        success: false,
        errors: [
          {
            index: 0,
            error: readableError(err, tCommon("actionFailed")),
          },
        ],
      });
    }
  };

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white hover:bg-teal-700 transition-colors"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12" />
        </svg>
        {t("open")}
      </button>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-3xl rounded-2xl bg-white shadow-2xl dark:bg-neutral-900 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between border-b p-4 dark:border-neutral-700">
          <h2 className="text-lg font-semibold">{t("title")}</h2>
          <button
            onClick={() => {
              clearAll();
              setOpen(false);
            }}
            className="text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Body */}
        <div className="space-y-4 p-4">
          {/* Mode Selection */}
          <div className="flex gap-2">
            <button
              onClick={() => setMode("all")}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
                mode === "all"
                  ? "bg-teal-600 text-white"
                  : "bg-neutral-100 dark:bg-neutral-800"
              }`}
            >
              {t("assignAll")}
            </button>
            <button
              onClick={() => setMode("each")}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
                mode === "each"
                  ? "bg-teal-600 text-white"
                  : "bg-neutral-100 dark:bg-neutral-800"
              }`}
            >
              {t("assignEach")}
            </button>
          </div>

          {/* Bulk Person Select */}
          {mode === "all" && (
            <div>
              <label className="block text-sm font-medium text-neutral-600 mb-1 dark:text-neutral-300">
                {t("assignTo")}
              </label>
              <select
                value={bulkPersonId}
                onChange={(e) => assignAll(e.target.value)}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-800"
              >
                <option value="">— Chọn —</option>
                {persons.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.full_name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Dropzone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={handleDrop}
            onClick={() => inputRef.current?.click()}
            className={`cursor-pointer rounded-xl border-2 border-dashed p-8 text-center transition-colors ${
              dragActive
                ? "border-teal-500 bg-teal-50 dark:bg-teal-900/20"
                : "border-neutral-300 hover:border-neutral-400 dark:border-neutral-700"
            }`}
          >
            <input
              ref={inputRef}
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={(e) => e.target.files && handleFiles(e.target.files)}
              className="hidden"
            />
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="mx-auto mb-3 text-neutral-400">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12" />
            </svg>
            <p className="text-sm font-medium">{t("dropzone")}</p>
            <p className="mt-1 text-xs text-neutral-500">{t("dropzoneHint")}</p>
          </div>

          {/* Photo Grid */}
          {photos.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm text-neutral-500">
                  {photos.length} / {MAX_FILES}
                </span>
                <button
                  onClick={clearAll}
                  className="text-sm text-rose-500 hover:text-rose-600 dark:hover:text-rose-400"
                >
                  {t("clearAll")}
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {photos.map((photo, i) => (
                  <div
                    key={i}
                    className="relative group rounded-lg border border-neutral-200 overflow-hidden dark:border-neutral-700"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={photo.preview}
                      alt={photo.file.name}
                      className="h-28 w-full object-cover"
                    />
                    <button
                      onClick={() => removePhoto(i)}
                      className="absolute top-1 right-1 rounded-full bg-black/60 p-1 text-white opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M18 6L6 18M6 6l12 12" />
                      </svg>
                    </button>
                    {mode === "each" && (
                      <select
                        value={photo.personId}
                        onChange={(e) => assignPhoto(i, e.target.value)}
                        className="w-full border-t border-neutral-200 px-1 py-1 text-xs dark:border-neutral-700 dark:bg-neutral-800"
                      >
                        <option value="">— {t("assignTo")} —</option>
                        {persons.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.full_name}
                          </option>
                        ))}
                      </select>
                    )}
                    <p className="truncate px-1 py-0.5 text-xs text-neutral-500">
                      {photo.file.name}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Result */}
          {result && (
            <div
              className={`rounded-lg p-3 text-sm ${
                result.success
                  ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-400"
                  : "bg-rose-50 text-rose-700 dark:bg-rose-900/20 dark:text-rose-400"
              }`}
            >
              {result.success
                ? t("success", { count: result.created ?? 0 })
                : result.errors && result.errors.length > 0
                  ? `${t("errors", { count: result.errors.length })}: ${result.errors[0].error}`
                  : t("allFailed")}
              {result.created && result.total && result.created < result.total && (
                <span className="block mt-1 text-xs">
                  {t("partialSuccess", { ok: result.created, total: result.total })}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-2 border-t p-4 dark:border-neutral-700">
          <button
            onClick={() => {
              clearAll();
              setOpen(false);
            }}
            className="rounded-lg px-4 py-2 text-sm font-medium text-neutral-600 hover:bg-neutral-100 dark:hover:bg-neutral-800"
          >
            {t("clearAll")}
          </button>
          <button
            onClick={handleSubmit}
            disabled={photos.length === 0 || uploading}
            className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white hover:bg-teal-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {uploading ? t("uploading") : t("submit")}
          </button>
        </div>
      </div>
    </div>
  );
}
