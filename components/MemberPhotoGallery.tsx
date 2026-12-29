"use client";

import { useTranslations } from "next-intl";
import { useLoad } from "@/hooks/useLoad";
import { apiClient } from "@/utils/api/client";
import { Images, X, CaretLeft, CaretRight, Plus, CircleNotch } from "@phosphor-icons/react";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { readableError } from "@/utils/readableError";

interface PersonPhoto {
  id: string;
  storage_path: string; // Backend returns the full public URL
  caption: string | null;
  created_at: string;
  publicUrl: string;
}

interface MemberPhotoGalleryProps {
  personId: string;
  canEdit: boolean;
}

export default function MemberPhotoGallery({ personId, canEdit }: MemberPhotoGalleryProps) {
  const t = useTranslations("memberDetail.photos");
  const tCommon = useTranslations("common");
  const [photos, setPhotos] = useState<PersonPhoto[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchPhotos = useCallback(async () => {
    setLoading(true);
    try {
      const response = await apiClient.get<{ photos: Omit<PersonPhoto, "publicUrl">[] }>(
        `/api/v1/persons/${personId}/photos?limit=1000`,
      );

      if (response.error) {
        setError(t("loadFailed"));
        setLoading(false);
        return;
      }

      const photoList = (response.data as any)?.photos || [];
      // Backend now stores the public URL directly in storage_path.
      const withUrls: PersonPhoto[] = photoList.map((photo: any) => ({
        ...photo,
        publicUrl: photo.storage_path,
      }));

      setPhotos(withUrls);
    } catch {
      setError(t("loadFailed"));
    } finally {
      setLoading(false);
    }
  }, [personId, t]);

  useLoad(fetchPhotos);

  // Keyboard navigation for lightbox
  useEffect(() => {
    if (lightboxIndex === null) return;

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") setLightboxIndex((i) => (i !== null && i > 0 ? i - 1 : i));
      if (e.key === "ArrowRight") setLightboxIndex((i) => (i !== null && i < photos.length - 1 ? i + 1 : i));
      if (e.key === "Escape") setLightboxIndex(null);
    };

    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [lightboxIndex, photos.length]);

  const handleUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;

    const MAX_SIZE = 10 * 1024 * 1024; // 10 MB (server-side limit)
    const oversized = Array.from(files).find((f) => f.size > MAX_SIZE);
    if (oversized) {
      setError(t("tooLarge", { name: oversized.name }));
      return;
    }

    setUploading(true);
    setError(null);

    for (const file of Array.from(files)) {
      const formData = new FormData();
      formData.append("file", file, file.name);

      // apiClient detects FormData and skips JSON.stringify + Content-Type header
      const response = await apiClient.post<{ photo: Omit<PersonPhoto, "publicUrl"> }>(
        `/api/v1/persons/${personId}/photos`,
        formData,
      );

      if (response.error) {
        setError(t("uploadFailed", { name: file.name, error: readableError(response.error, tCommon("tryAgain")) }));
      }
    }

    setUploading(false);
    await fetchPhotos();
  };

  const handleDelete = async (photo: PersonPhoto) => {
    const response = await apiClient.delete(
      `/api/v1/persons/${personId}/photos?photoId=${photo.id}`,
    );

    if (response.error) {
      setError(t("deleteFailed", { error: readableError(response.error, tCommon("tryAgain")) }));
      return;
    }

    setPhotos((prev) => prev.filter((p) => p.id !== photo.id));
    if (lightboxIndex !== null && lightboxIndex >= photos.length - 1) {
      setLightboxIndex(photos.length > 1 ? photos.length - 2 : null);
    }
  };

  return (
    <div>
      {/* Error toast */}
      {error && (
        <div className="mb-4 flex items-center justify-between gap-3 bg-rose-50 border border-rose-200 text-rose-700 text-sm px-4 py-3 rounded-xl dark:bg-rose-900/30 dark:border-rose-800 dark:text-rose-300">
          <span>{error}</span>
          <button onClick={() => setError(null)} className="shrink-0 text-rose-400 hover:text-rose-600 dark:hover:text-rose-400">
            <X className="size-4" />
          </button>
        </div>
      )}

      {/* Upload button */}
      {canEdit && (
        <div className="mb-4">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            aria-label="Tải ảnh thành viên"
            className="hidden"
            onChange={(e) => handleUpload(e.target.files)}
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="inline-flex items-center gap-2 px-4 py-2 bg-teal-600 hover:bg-teal-700 disabled:bg-teal-300 text-white text-sm font-semibold rounded-xl transition-colors"
          >
            {uploading ? (
              <CircleNotch className="size-4 animate-spin" />
            ) : (
              <Plus className="size-4" />
            )}
            {uploading ? "Đang tải lên..." : "Thêm ảnh"}
          </button>
        </div>
      )}

      {/* Gallery grid */}
      {loading ? (
        <div className="flex items-center justify-center py-12 text-stone-500 dark:text-stone-400">
          <CircleNotch className="size-6 animate-spin" />
        </div>
      ) : photos.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-10 text-stone-500 dark:text-stone-400 gap-2">
          <Images weight="duotone" className="size-8 opacity-40" />
          <p className="text-sm italic">{t("empty")}</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {photos.map((photo, index) => (
            <div
              key={photo.id}
              className="relative group aspect-square rounded-xl overflow-hidden border border-stone-200/60 dark:border-stone-700/60 shadow-sm bg-stone-100 cursor-pointer dark:bg-stone-700"
              onClick={() => setLightboxIndex(index)}
            >
              <Image
                src={photo.publicUrl}
                alt={photo.caption ?? t("photoNumber", { number: index + 1 })}
                fill
                className="object-cover transition-transform duration-300 group-hover:scale-105"
                sizes="(max-width: 640px) 50vw, 33vw"
                unoptimized
              />
              {/* Caption overlay */}
              {photo.caption && (
                <div className="absolute bottom-0 left-0 right-0 bg-linear-to-t from-black/60 to-transparent px-2 py-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                  <p className="text-white text-xs truncate">{photo.caption}</p>
                </div>
              )}
              {/* Delete button */}
              {canEdit && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDelete(photo);
                  }}
                  className="absolute top-1.5 right-1.5 size-6 flex items-center justify-center bg-black/50 hover:bg-rose-600 text-white rounded-full opacity-0 group-hover:opacity-100 transition-all"
                  title={t("delete")}
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Lightbox */}
      {lightboxIndex !== null && photos[lightboxIndex] && (
        <div
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4"
          onClick={() => setLightboxIndex(null)}
        >
          {/* Prev */}
          {lightboxIndex > 0 && (
            <button
              onClick={(e) => { e.stopPropagation(); setLightboxIndex((i) => (i !== null ? i - 1 : i)); }}
              className="absolute left-4 top-1/2 -translate-y-1/2 size-10 flex items-center justify-center bg-white/10 hover:bg-white/25 text-white rounded-full transition-colors z-10"
            >
              <CaretLeft weight="bold" className="size-6" />
            </button>
          )}

          {/* Image */}
          <div
            className="relative max-w-4xl max-h-[85vh] w-full flex items-center justify-center"
            onClick={(e) => e.stopPropagation()}
          >
            <Image
              src={photos[lightboxIndex].publicUrl}
              alt={photos[lightboxIndex].caption ?? t("photoNumber", { number: lightboxIndex + 1 })}
              width={1200}
              height={900}
              className="max-w-full max-h-[80vh] rounded-xl object-contain shadow-2xl"
              unoptimized
            />
            {photos[lightboxIndex].caption && (
              <p className="absolute bottom-0 left-0 right-0 text-center text-white text-sm py-2 px-4 bg-black/40 rounded-b-xl">
                {photos[lightboxIndex].caption}
              </p>
            )}
          </div>

          {/* Next */}
          {lightboxIndex < photos.length - 1 && (
            <button
              onClick={(e) => { e.stopPropagation(); setLightboxIndex((i) => (i !== null ? i + 1 : i)); }}
              className="absolute right-4 top-1/2 -translate-y-1/2 size-10 flex items-center justify-center bg-white/10 hover:bg-white/25 text-white rounded-full transition-colors z-10"
            >
              <CaretRight weight="bold" className="size-6" />
            </button>
          )}

          {/* Close */}
          <button
            onClick={() => setLightboxIndex(null)}
            className="absolute top-4 right-4 size-9 flex items-center justify-center bg-white/10 hover:bg-white/25 text-white rounded-full transition-colors"
          >
            <X className="size-5" />
          </button>

          {/* Counter */}
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 text-white/70 text-sm">
            {lightboxIndex + 1} / {photos.length}
          </div>
        </div>
      )}
    </div>
  );
}
