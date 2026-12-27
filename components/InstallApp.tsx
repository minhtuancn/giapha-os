"use client";

import { DeviceMobile, X } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useSyncExternalStore } from "react";

declare global {
  interface Window {
    /** Chrome's `beforeinstallprompt` event, kept by the script in app/layout.tsx. */
    installPrompt?: { prompt: () => Promise<unknown> };
  }
}

const DISMISSED = "install-app-dismissed";
/** Fired by app/layout.tsx when the offer to install arrives, and here when it is used up. */
const CHANGED = "installpromptchange";

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGED, onChange);
  return () => window.removeEventListener(CHANGED, onChange);
}

function installWay(dismissible: boolean): "dialog" | "ios" | null {
  if (window.matchMedia("(display-mode: standalone)").matches) return null;
  try {
    if (dismissible && localStorage.getItem(DISMISSED)) return null;
  } catch {
    // Storage unavailable: keep offering.
  }
  if (window.installPrompt) return "dialog";
  return /iPhone|iPad/.test(navigator.userAgent) ? "ios" : null;
}

/** Offers to put the web app on the home screen, where the browser allows it. */
export default function InstallApp({ dismissible = false }: { dismissible?: boolean }) {
  const t = useTranslations("installApp");
  const way = useSyncExternalStore(
    subscribe,
    () => installWay(dismissible),
    () => null,
  );
  if (!way) return null;

  const install = async () => {
    const offer = window.installPrompt;
    window.installPrompt = undefined;
    await offer?.prompt();
    window.dispatchEvent(new Event(CHANGED));
  };
  const dismiss = () => {
    try {
      localStorage.setItem(DISMISSED, "1");
    } catch {
      // Storage unavailable: it comes back on the next visit.
    }
    window.dispatchEvent(new Event(CHANGED));
  };

  return (
    <section className="flex items-start gap-3 rounded-2xl border border-teal-200 bg-teal-50 p-4 dark:border-teal-800 dark:bg-teal-950">
      <DeviceMobile weight="duotone" className="size-7 shrink-0 text-teal-700 dark:text-teal-300" />
      <div className="min-w-0 flex-1">
        <h2 className="font-semibold text-stone-900 dark:text-stone-100">{t("title")}</h2>
        <p className="mt-0.5 text-sm text-stone-600 dark:text-stone-300">
          {t(way === "ios" ? "iosSteps" : "description")}
        </p>
        {way === "dialog" && (
          <button
            type="button"
            onClick={install}
            className="mt-3 min-h-11 rounded-xl bg-teal-600 px-5 text-sm font-semibold text-white hover:bg-teal-700"
          >
            {t("action")}
          </button>
        )}
      </div>
      {dismissible && (
        <button
          type="button"
          onClick={dismiss}
          aria-label={t("dismiss")}
          className="-m-1 flex size-11 shrink-0 items-center justify-center rounded-lg text-stone-500 hover:bg-teal-100 dark:text-stone-400 dark:hover:bg-teal-900"
        >
          <X className="size-5" />
        </button>
      )}
    </section>
  );
}
