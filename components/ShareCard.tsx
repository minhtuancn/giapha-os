"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import QRCode from "qrcode";
import { Download, Copy, Check, LinkSimple, LockSimple, X } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";

interface ShareCardProps {
  /** Absolute or relative URL the QR points to. */
  url: string;
  /** Display label, e.g. "Cây gia phả họ Đoàn". */
  name: string;
  /** When true, the card warns that the link is private (auth required). */
  privateLink?: boolean;
  /** Show a compact "Share" button that reveals the QR on click. */
  collapsible?: boolean;
}

const neverChanges = () => () => {};

/**
 * ShareCard — canonical share URL with QR code + copy button.
 * Privacy: if privateLink is true, the QR encodes a private URL that still
 * requires the viewer to be logged in with access — QR never bypasses auth.
 */
export default function ShareCard({ url, name, privateLink = false, collapsible = false }: ShareCardProps) {
  const t = useTranslations("share");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [revealed, setRevealed] = useState(!collapsible);

  const origin = useSyncExternalStore(neverChanges, () => window.location.origin, () => "");
  const absoluteUrl = url.startsWith("http") ? url : `${origin}${url}`;

  useEffect(() => {
    if (!canvasRef.current) return;
    QRCode.toCanvas(canvasRef.current, absoluteUrl, {
      width: 180,
      margin: 2,
      color: { dark: "#292524", light: "#ffffff" },
    }, (err) => {
      if (err) return;
      setDataUrl(canvasRef.current?.toDataURL("image/png") ?? null);
    });
  }, [absoluteUrl]);

  const handleDownload = () => {
    if (!dataUrl) return;
    const link = document.createElement("a");
    link.href = dataUrl;
    link.download = `qr-${name.replace(/\s+/g, "-").toLowerCase().slice(0, 40)}.png`;
    link.click();
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(absoluteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable — non-fatal.
    }
  };

  if (collapsible && !revealed) {
    return (
      <button
        type="button"
        onClick={() => setRevealed(true)}
        className="w-full rounded-2xl border border-stone-200/60 dark:border-stone-700/60 bg-white/80 dark:bg-stone-800/80 p-3 shadow-sm flex items-center justify-center gap-2 text-sm font-semibold text-teal-700 hover:bg-teal-50 dark:text-teal-300 dark:hover:bg-teal-900/30 transition-colors"
      >
        <LinkSimple weight="duotone" className="size-4" /> {t("title")} — {name}
      </button>
    );
  }

  return (
    <div className="rounded-2xl border border-stone-200/60 dark:border-stone-700/60 bg-white/80 dark:bg-stone-800/80 p-4 shadow-sm">
      <div className="flex items-center justify-between mb-3">
        <p className="text-xs font-bold uppercase tracking-widest text-stone-500 dark:text-stone-400 flex items-center gap-2">
          <LinkSimple weight="duotone" className="size-4 text-teal-500" /> {t("title")}
        </p>
        {collapsible && (
          <button type="button" onClick={() => setRevealed(false)} className="text-xs font-medium text-stone-500 dark:text-stone-400 hover:text-stone-600 dark:hover:text-stone-300">
            <X weight="bold" className="size-3.5" />
          </button>
        )}
      </div>
      <div className="flex flex-col items-center gap-4 sm:flex-row">
        <canvas ref={canvasRef} className="rounded-xl shadow-sm border border-stone-100 dark:border-stone-700 shrink-0" />
        <div className="w-full min-w-0 flex-1 space-y-2">
          <p className="text-sm font-semibold text-stone-800 dark:text-stone-100 truncate">{name}</p>
          <p className="text-xs text-stone-500 dark:text-stone-400 break-all line-clamp-2">{absoluteUrl}</p>
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-teal-700 hover:bg-teal-50 dark:text-teal-300 dark:hover:bg-teal-900/30 transition-colors border border-teal-200/60 dark:border-teal-800/60"
            >
              {copied ? <Check weight="bold" className="size-3.5" /> : <Copy weight="duotone" className="size-3.5" />}
              {copied ? t("copied") : t("copyLink")}
            </button>
            <button
              type="button"
              onClick={handleDownload}
              disabled={!dataUrl}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 disabled:opacity-40 transition-colors"
            >
              <Download weight="duotone" className="size-3.5" /> {t("downloadQr")}
            </button>
          </div>
        </div>
      </div>
      {privateLink && (
        <p className="mt-3 text-xs text-stone-500 dark:text-stone-400 flex items-start gap-1.5">
          <LockSimple weight="duotone" className="size-3.5 shrink-0 mt-0.5" /> {t("privateHint")}
        </p>
      )}
    </div>
  );
}
