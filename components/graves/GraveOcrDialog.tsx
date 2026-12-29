"use client";

import type { GraveOcrDraft } from "@/lib/ocr/types";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { shrinkPhoto } from "@/lib/photos/shrink";
import { customFetch } from "@/utils/api/fetch";
import { readableError } from "@/utils/readableError";

type OcrResponse = {
  rawText: string;
  suggested: GraveOcrDraft;
  error?: string;
};

interface GraveOcrDialogProps {
  graveId?: string;
  onClose: () => void;
  onApply: (draft: GraveOcrDraft) => void | Promise<void>;
}

const FIELDS: Array<keyof GraveOcrDraft> = ["fullName", "birthDate", "deathDate", "cemetery", "section", "plot"];

function setInert(element: Element, inert: boolean) {
  if (inert) {
    element.setAttribute("inert", "");
  } else {
    element.removeAttribute("inert");
  }
}

export default function GraveOcrDialog({ graveId, onClose, onApply }: GraveOcrDialogProps) {
  const t = useTranslations("graveOcr");
  const dialogRef = useRef<HTMLElement>(null);
  const portalRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [gravePhotoId, setGravePhotoId] = useState("");
  const [savedPhotos, setSavedPhotos] = useState<Array<{ id: string; caption: string | null }>>([]);
  const [draft, setDraft] = useState<GraveOcrDraft | null>(null);
  const [rawText, setRawText] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [isApplying, setIsApplying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!graveId) return;
    void customFetch(`/api/v1/graves/${graveId}/photos?limit=100`)
      .then(async (response) => response.ok ? response.json() as Promise<{ photos?: Array<{ id: string; caption: string | null }> }> : { photos: [] })
      .then((result) => setSavedPhotos(result.photos ?? []))
      .catch(() => setSavedPhotos([]));
  }, [graveId]);

  useEffect(() => {
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const backgroundRoots = Array.from(document.body.children).filter((element) => element !== portalRef.current);
    const originalInertAttributes = new Map(backgroundRoots.map((element) => [element, element.getAttribute("inert")]));
    for (const backgroundRoot of backgroundRoots) setInert(backgroundRoot, true);
    closeButtonRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== "Tab") return;

      const focusable = dialogRef.current?.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (!focusable?.length) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      for (const backgroundRoot of backgroundRoots) {
        const originalInert = originalInertAttributes.get(backgroundRoot);
        if (originalInert === null || originalInert === undefined) {
          setInert(backgroundRoot, false);
        } else {
          backgroundRoot.setAttribute("inert", originalInert);
        }
      }
      previousFocusRef.current?.focus();
    };
  }, [onClose]);

  async function handleScan() {
    if (!file && !gravePhotoId) {
      setError(t("invalidFile"));
      return;
    }
    if (file && gravePhotoId) {
      setError(t("chooseOneSource"));
      return;
    }
    if (file && !["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError(t("invalidFile"));
      return;
    }

    setIsProcessing(true);
    setError(null);
    try {
      const response = file
        ? await (async () => {
          const formData = new FormData();
          formData.append("file", await shrinkPhoto(file, 2400), "stone.jpg");
          return customFetch("/api/v1/graves/ocr", { method: "POST", body: formData });
        })()
        : await customFetch("/api/v1/graves/ocr", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ gravePhotoId }),
        });
      const result = await response.json() as OcrResponse;
      if (!response.ok) throw new Error(result.error ?? t("scanFailed"));
      setRawText(result.rawText);
      setDraft(result.suggested);
    } catch (scanError) {
      setError(readableError(scanError, t("scanFailed")));
    } finally {
      setIsProcessing(false);
    }
  }

  async function handleApply() {
    if (!draft) return;
    setIsApplying(true);
    try {
      await onApply(Object.fromEntries(
        Object.entries(draft).filter(([, value]) => value?.trim()),
      ) as GraveOcrDraft);
      onClose();
    } finally {
      setIsApplying(false);
    }
  }

  return createPortal(
    <div ref={portalRef} className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/50 p-4" role="presentation">
      <section ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="grave-ocr-title" className="w-full max-w-2xl max-h-[90vh] overflow-y-auto overscroll-contain rounded-xl bg-white p-5 shadow-xl dark:bg-stone-800">
        <div className="flex items-start justify-between gap-4">
          <h2 id="grave-ocr-title" className="text-lg font-semibold text-stone-900 dark:text-stone-100">{t("title")}</h2>
          <button ref={closeButtonRef} type="button" onClick={onClose} aria-label={t("close")} className="rounded p-1 text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-700 dark:text-stone-400">×</button>
        </div>

        <div className="mt-5 space-y-4">
           {graveId && savedPhotos.length > 0 && (
             <div>
               <label htmlFor="grave-ocr-existing-photo" className="block text-sm font-medium text-stone-700 dark:text-stone-200">{t("existingPhoto")}</label>
               <select id="grave-ocr-existing-photo" aria-label={t("existingPhoto")} value={gravePhotoId} onChange={(event) => { setGravePhotoId(event.target.value); setFile(null); }} className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-600 dark:bg-stone-900">
                 <option value="">{t("chooseExistingPhoto")}</option>
                 {savedPhotos.map((photo) => <option key={photo.id} value={photo.id}>{photo.caption || photo.id}</option>)}
               </select>
             </div>
           )}
           <div>
             <label htmlFor="grave-ocr-image" className="block text-sm font-medium text-stone-700 dark:text-stone-200">{t("image")}</label>
             <input id="grave-ocr-image" aria-label={t("image")} type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => { setFile(event.target.files?.[0] ?? null); setGravePhotoId(""); }} className="mt-1 block w-full text-sm" />
           </div>
          <button type="button" onClick={handleScan} disabled={isProcessing} className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white hover:bg-teal-700 disabled:opacity-50">
            {isProcessing ? t("processing") : t("scan")}
          </button>
          {error && <p role="alert" className="text-sm text-rose-600 dark:text-rose-400">{error}</p>}

          {draft && (
            <>
              <div>
                <h3 className="text-sm font-medium text-stone-700 dark:text-stone-200">{t("rawText")}</h3>
                <pre className="mt-1 whitespace-pre-wrap rounded-lg bg-stone-100 p-3 text-sm text-stone-700 dark:bg-stone-900 dark:text-stone-200">{rawText}</pre>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {FIELDS.map((field) => (
                  <div key={field}>
                    <label htmlFor={`grave-ocr-${field}`} className="block text-sm font-medium text-stone-700 dark:text-stone-200">{t(field)}</label>
                    <input id={`grave-ocr-${field}`} aria-label={t(field)} value={draft[field] ?? ""} onChange={(event) => setDraft((current) => current ? { ...current, [field]: event.target.value } : current)} className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-600 dark:bg-stone-900" />
                  </div>
                ))}
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-100 dark:text-stone-200 dark:hover:bg-stone-700">{t("cancel")}</button>
                <button type="button" onClick={handleApply} disabled={isApplying} className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white hover:bg-teal-700 disabled:opacity-50">{isApplying ? t("processing") : t("apply")}</button>
              </div>
            </>
          )}
        </div>
      </section>
    </div>,
    document.body,
  );
}
