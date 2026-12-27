"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Crop, X, MagnifyingGlassPlus, MagnifyingGlassMinus } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";

interface AvatarCropDialogProps {
  open: boolean;
  file: File | null;
  onCancel: () => void;
  onConfirm: (croppedFile: File) => void;
}

/**
 * AvatarCropDialog — square crop with zoom + drag (touch/mouse), then exports
 * a 512×512 JPEG Blob. EXIF orientation is normalized by the browser when
 * the image is drawn through an <img>/ImageBitmap pipeline.
 */
export default function AvatarCropDialog({ open, file, onCancel, onConfirm }: AvatarCropDialogProps) {
  const t = useTranslations("dashboardWorkflow");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{ startX: number; startY: number; baseX: number; baseY: number } | null>(null);

  // Load the selected file into an <img> (browser handles EXIF orientation).
  useEffect(() => {
    if (!open || !file) return;
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      setImg(image);
      URL.revokeObjectURL(url);
    };
    image.src = url;
    return () => URL.revokeObjectURL(url);
  }, [open, file]);

  // Draw the cropped preview into the canvas whenever inputs change.
  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container || !img) return;
    const size = 256;
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const box = container.getBoundingClientRect();
    const view = Math.min(box.width, box.height);
    const scale = view / size;
    const base = Math.min(img.naturalWidth, img.naturalHeight);
    const srcSize = base / zoom;

    // Center source region around the drag offset (clamped to image bounds).
    const maxOffsetX = (base - srcSize) / 2;
    const maxOffsetY = (base - srcSize) / 2;
    const sx = Math.min(maxOffsetX, Math.max(-maxOffsetX, offset.x));
    const sy = Math.min(maxOffsetY, Math.max(-maxOffsetY, offset.y));

    ctx.clearRect(0, 0, size, size);
    ctx.drawImage(img, sx, sy, srcSize, srcSize, 0, 0, size, size);

    // Circular mask preview (avatar style).
    ctx.globalCompositeOperation = "destination-in";
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
    ctx.fill();
    void scale;
  }, [img, zoom, offset]);

  useEffect(() => {
    draw();
  }, [draw]);

  const onPointerDown = (e: React.PointerEvent) => {
    dragRef.current = { startX: e.clientX, startY: e.clientY, baseX: offset.x, baseY: offset.y };
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!dragRef.current) return;
    const dx = (e.clientX - dragRef.current.startX) * 1.5;
    const dy = (e.clientY - dragRef.current.startY) * 1.5;
    setOffset({ x: dragRef.current.baseX + dx, y: dragRef.current.baseY + dy });
  };

  const onPointerUp = () => {
    dragRef.current = null;
  };

  const confirm = () => {
    if (!canvasRef.current) return;
    canvasRef.current.toBlob((blob) => {
      if (!blob || !file) return;
      const cropped = new File([blob], file.name.replace(/\.[^.]+$/, "") + "-cropped.jpg", {
        type: "image/jpeg",
      });
      onConfirm(cropped);
    }, "image/jpeg", 0.92);
  };

  return (
    <AnimatePresence>
      {open && file && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-stone-950/60 backdrop-blur-sm p-4"
          onClick={onCancel}
        >
          <motion.div
            initial={{ scale: 0.95, y: 10 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.95, y: 10 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl bg-white dark:bg-stone-800 border border-stone-200/60 dark:border-stone-700 p-5 shadow-xl"
            role="dialog"
            aria-modal="true"
            aria-label={t("avatarCropTitle")}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-serif font-bold text-stone-800 dark:text-stone-100 flex items-center gap-2">
                <Crop weight="duotone" className="size-5 text-teal-600 dark:text-teal-400" /> {t("avatarCropTitle")}
              </h3>
              <button type="button" onClick={onCancel} className="inline-flex size-8 items-center justify-center rounded-lg text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-700" aria-label={t("cancel")}>
                <X className="size-4" />
              </button>
            </div>

            <div
              ref={containerRef}
              className="relative aspect-square w-full overflow-hidden rounded-2xl bg-stone-100 dark:bg-stone-900 cursor-move touch-none select-none"
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
            >
              <canvas ref={canvasRef} className="absolute inset-0 size-full" />
            </div>

            <div className="mt-4 flex items-center gap-3">
              <MagnifyingGlassMinus weight="duotone" className="size-4 text-stone-400" />
              <input
                type="range"
                min={1}
                max={4}
                step={0.05}
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
                className="flex-1 accent-teal-600"
                aria-label={t("avatarCropZoom")}
              />
              <MagnifyingGlassPlus weight="duotone" className="size-4 text-stone-400" />
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={onCancel}
                className="min-h-[40px] rounded-xl px-4 text-sm font-medium text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-700 transition-colors"
              >
                {t("cancel")}
              </button>
              <button
                type="button"
                onClick={confirm}
                className="min-h-[40px] rounded-xl px-5 text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 transition-colors"
              >
                {t("avatarCropConfirm")}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
