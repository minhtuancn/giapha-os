"use client";

import { useCallback, useEffect, useState } from "react";

interface WebkitDocument extends Document {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => void;
}
interface WebkitElement extends HTMLElement {
  webkitRequestFullscreen?: () => void;
}

const fullElement = () => document.fullscreenElement ?? (document as WebkitDocument).webkitFullscreenElement ?? null;

function hideBrowser() {
  const page = document.documentElement as WebkitElement;
  try {
    // The whole page, not only the scene: dialogs live elsewhere on the page.
    if (page.requestFullscreen) void page.requestFullscreen({ navigationUI: "hide" }).catch(() => {});
    else page.webkitRequestFullscreen?.();
  } catch {
    // The scene still fills the window.
  }
}

function showBrowser() {
  if (!fullElement()) return;
  if (document.exitFullscreen) void document.exitFullscreen().catch(() => {});
  else (document as WebkitDocument).webkitExitFullscreen?.();
}

/**
 * Lets one part of the page fill the screen. Give that part `fullClass`: it
 * covers the window by itself, because Safari on an iPhone cannot hide the
 * browser for anything but a video.
 */
export function useFullView() {
  const [full, setFull] = useState(false);

  const toggle = useCallback(() => {
    if (full) showBrowser();
    else hideBrowser();
    setFull(!full);
  }, [full]);

  useEffect(() => {
    if (!full) return;
    const changed = () => {
      if (!fullElement()) setFull(false);
    };
    const key = (event: KeyboardEvent) => {
      // Escape first closes what lies on top of the scene.
      if (event.key === "Escape" && !event.defaultPrevented && !document.querySelector('[role="dialog"], [aria-modal="true"]')) setFull(false);
    };
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    document.addEventListener("fullscreenchange", changed);
    document.addEventListener("webkitfullscreenchange", changed);
    window.addEventListener("keydown", key);
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener("fullscreenchange", changed);
      document.removeEventListener("webkitfullscreenchange", changed);
      window.removeEventListener("keydown", key);
      showBrowser();
    };
  }, [full]);

  return { full, toggle, fullClass: full ? "full-view" : "" };
}
