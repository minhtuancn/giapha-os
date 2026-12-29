"use client";

import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";

function PanoramaLoading() {
  const t = useTranslations("featureUi");

  return (
    <div className="flex items-center justify-center bg-stone-100 dark:bg-stone-700 rounded-xl" style={{ height: 400 }}>
      <span className="text-stone-500 dark:text-stone-400 text-sm">{t("panoramaLoading")}</span>
    </div>
  );
}

const PanoramaViewerInner = dynamic(
  () => import("@/components/graves/PanoramaViewerInner"),
  { ssr: false, loading: PanoramaLoading }
);

interface PanoramaViewerProps {
  imageUrl: string;
  height?: number | string;
}

export default function PanoramaViewer({ imageUrl, height }: PanoramaViewerProps) {
  return <PanoramaViewerInner imageUrl={imageUrl} height={height} />;
}
